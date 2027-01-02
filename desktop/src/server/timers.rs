//! The timers of the overlay /timers: stopwatches, countdowns, countdowns to a date, clocks and streams that get longer
//! with the events (subscriptions, bits, tips...), and pomodoros, with one countdown after another. Their settings are the ones of any other overlay
//! (shared/models/TimersSettings.ts); here is how each one is going, kept in the settings table: a restart of the app or
//! of OBS doesn't lose it, and a running timer goes on by the clock. The pages draw the time by themselves from it.

use std::collections::{BTreeMap, HashMap};
use std::sync::{LazyLock, Mutex};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::{db, js, msg, settings, user_error, ws};
use crate::i18n::tr;

/// The settings of the overlay (shared/settings/SettingsKey.ts).
const SETTINGS_KEY: &str = "timers.overlay";
const STATE_KEY: &str = "timers.state";
/// The time of an event is the one of its platform, whose clock can differ from the one of this PC.
const CLOCK_MARGIN_MS: i64 = 60_000;
/// Without having started, only the events of now add time (not the ones recovered from days ago).
const IDLE_WINDOW_MS: i64 = 10 * 60_000;
/// The notices of a same gift of subscriptions arrive in less than this.
const GIFT_WINDOW_MS: i64 = 2 * 60_000;
/// 10 years: beyond it a time is a mistake, and the sums can't overflow.
const MAX_MS: i64 = 10 * 365 * 24 * 3_600_000;

// ── The settings ─────────────────────────────────────────────────────────────────────────────────────────────────────

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Kind {
    Stopwatch,
    #[default]
    Countdown,
    /// To a date and a time: it only keeps the time added by hand.
    Until,
    Clock,
    /// A countdown that gets longer with the events.
    Extensible,
    /// Sections that count down one after another, and all of them again in each cycle.
    Pomodoro,
}

impl Kind {
    fn counts_down(self) -> bool {
        matches!(self, Kind::Countdown | Kind::Extensible | Kind::Pomodoro)
    }

    /// Whether it starts and pauses (the others follow the clock).
    fn runs(self) -> bool {
        self.counts_down() || self == Kind::Stopwatch
    }
}

/// What the server needs of the settings of a timer.
#[derive(Clone, Debug, Default, PartialEq)]
struct Timer {
    id: String,
    /// Its name in the URLs, chosen by the user.
    slug: String,
    name: String,
    kind: Kind,
    /// Of a countdown, in milliseconds.
    length: i64,
    /// The most an extensible one lasts in all; 0, without limit.
    limit: i64,
    add_while_paused: bool,
    add_while_idle: bool,
    events: Value,
    /// Of a pomodoro: the name and the length of each one.
    sections: Vec<(String, i64)>,
    /// How many times a pomodoro does all its sections; 0, without end.
    cycles: i64,
}

impl Timer {
    /// What lasts the section of that step (a section done is a step, in all the cycles).
    fn section(&self, step: i64) -> Option<&(String, i64)> {
        let count = self.sections.len() as i64;
        (count > 0).then(|| &self.sections[(step.max(0) % count) as usize])
    }

    /// The steps of all its cycles; 0, without end.
    fn steps(&self) -> i64 {
        self.sections.len() as i64 * self.cycles
    }
}

fn milliseconds(seconds: Option<&Value>) -> i64 {
    let seconds = seconds
        .and_then(js::number)
        .filter(|s| s.is_finite())
        .unwrap_or(0.0);
    ((seconds * 1000.0).round() as i64).clamp(0, MAX_MS)
}

fn read_timer(value: &Value) -> Option<Timer> {
    let on = |key: &str| value.get(key).and_then(Value::as_bool).unwrap_or(false);
    Some(Timer {
        id: value.get("id")?.as_str()?.to_string(),
        slug: js::string_or(value.get("slug"), ""),
        name: js::string_or(value.get("name"), ""),
        kind: serde_json::from_value(value.get("kind")?.clone()).ok()?,
        length: milliseconds(value.get("seconds")),
        limit: milliseconds(value.get("maxSeconds")),
        add_while_paused: on("addWhilePaused"),
        add_while_idle: on("addWhileIdle"),
        events: value.get("events").cloned().unwrap_or(Value::Null),
        sections: value
            .get("sections")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .map(|section| {
                // At least a second: with empty sections, a loop would never move forward
                let length = milliseconds(section.get("seconds")).max(1000);
                (js::string_or(section.get("name"), ""), length)
            })
            .collect(),
        cycles: if on("loop") {
            let cycles = value.get("cycles").and_then(js::number).unwrap_or(0.0);
            cycles.clamp(0.0, 10_000.0) as i64
        } else {
            1
        },
    })
}

fn timers() -> Vec<Timer> {
    settings::get_non_empty(SETTINGS_KEY)
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|settings| {
            let list = settings.get("timers")?.as_array()?;
            Some(list.iter().filter_map(read_timer).collect())
        })
        .unwrap_or_default()
}

// ── How a timer is going ─────────────────────────────────────────────────────────────────────────────────────────────

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Status {
    #[default]
    Idle,
    Running,
    Paused,
    Finished,
}

/// The last time added, by hand or by an event.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Added {
    ms: i64,
    at: i64,
    /// The type of the event; empty, by hand.
    event: String,
    user: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Run {
    status: Status,
    /// What it has run until `started_at` (or in all, if it isn't running).
    elapsed: i64,
    added: i64,
    /// Since when it is running this time.
    started_at: i64,
    /// Since when it is running, pauses included: the events before it don't add time.
    begun_at: i64,
    last: Option<Added>,
    /// The sections a pomodoro has done, in all its cycles: `elapsed` and `added` are the ones of the current one.
    step: i64,
}

impl Run {
    fn elapsed_at(&self, now: i64) -> i64 {
        if self.status == Status::Running {
            self.elapsed + (now - self.started_at).max(0)
        } else {
            self.elapsed
        }
    }

    /// What it lasts, or its current section, without the time added.
    fn length(&self, timer: &Timer) -> i64 {
        if timer.kind == Kind::Pomodoro {
            timer.section(self.step).map_or(0, |(_, length)| *length)
        } else {
            timer.length
        }
    }

    fn total(&self, timer: &Timer) -> i64 {
        (self.length(timer) + self.added).max(0)
    }

    /// To the section after the current one, if there is one. Counting, it began when the current one ended.
    /// The page does the same by itself (getSection in src/lib/timers.ts).
    fn next_section(&mut self, timer: &Timer) -> bool {
        if timer.sections.is_empty() || (timer.cycles > 0 && self.step + 1 >= timer.steps()) {
            return false;
        }
        if self.status == Status::Running {
            self.started_at += self.total(timer) - self.elapsed;
        }
        self.elapsed = 0;
        self.added = 0;
        self.step += 1;
        true
    }

    /// The sections that have ended meanwhile (the app can have been closed for days).
    fn settle_sections(&mut self, timer: &Timer, now: i64) {
        while self.status != Status::Idle && self.elapsed_at(now) >= self.total(timer) {
            if !self.next_section(timer) {
                return;
            }
            if self.status == Status::Finished {
                self.status = Status::Paused;
            }
            // The whole cycles, at once
            let cycle: i64 = timer.sections.iter().map(|(_, length)| length).sum();
            let mut whole = (self.elapsed_at(now) / cycle).max(0);
            let count = timer.sections.len() as i64;
            if timer.cycles > 0 {
                whole = whole.min((timer.steps() - self.step - 1) / count);
            }
            self.step += whole * count;
            self.started_at += whole * cycle;
        }
    }

    fn stop(&mut self, status: Status, now: i64) {
        self.elapsed = self.elapsed_at(now);
        self.started_at = 0;
        self.status = status;
    }

    /// Its state now: a countdown ends by itself, and a finished one that has time again (added by hand, or a longer one
    /// in its settings) is left paused.
    fn settle(&mut self, timer: &Timer, now: i64) {
        if !timer.kind.runs() {
            self.stop(Status::Idle, now);
            return;
        }
        if !timer.kind.counts_down() {
            if self.status == Status::Finished {
                self.status = Status::Paused;
            }
            return;
        }
        if timer.kind == Kind::Pomodoro {
            self.settle_sections(timer, now);
        }
        let total = self.total(timer);
        match self.status {
            Status::Idle => {}
            Status::Finished if self.elapsed < total => self.status = Status::Paused,
            _ if self.elapsed_at(now) >= total => {
                self.stop(Status::Finished, now);
                self.elapsed = total;
            }
            _ => {}
        }
    }

    fn start(&mut self, now: i64) {
        match self.status {
            Status::Running => return,
            // Again from the beginning
            Status::Finished => *self = Run::default(),
            _ => {}
        }
        if self.begun_at == 0 {
            self.begun_at = now;
        }
        self.status = Status::Running;
        self.started_at = now;
    }

    /// Adds time (or takes it away, without going below zero).
    fn add(&mut self, timer: &Timer, ms: i64, now: i64) {
        let lowest = match timer.kind {
            Kind::Stopwatch => -self.elapsed_at(now),
            Kind::Until => -MAX_MS,
            _ => self.elapsed_at(now) - self.length(timer),
        };
        self.added = (self.added + ms).clamp(lowest.min(self.added), MAX_MS);
    }
}

type Runs = BTreeMap<String, Run>;

/// One change at a time: the state is read, changed and saved.
static LOCK: Mutex<()> = Mutex::new(());

fn read_runs() -> Runs {
    settings::get_non_empty(STATE_KEY)
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

fn save_runs(runs: &Runs) {
    match serde_json::to_string(runs) {
        Ok(text) => settings::set_logged(STATE_KEY, &text),
        Err(e) => tracing::error!("[Timers] {e}"),
    }
}

/// The timers of the settings with their state now (the ones deleted are forgotten).
fn load(now: i64) -> Vec<(Timer, Run)> {
    let mut runs = read_runs();
    timers()
        .into_iter()
        .map(|timer| {
            let mut run = runs.remove(&timer.id).unwrap_or_default();
            run.settle(&timer, now);
            (timer, run)
        })
        .collect()
}

fn to_json(list: &[(Timer, Run)], now: i64) -> Value {
    let timers: Vec<Value> = list
        .iter()
        .map(|(timer, run)| {
            let mut value = json!(run);
            value["id"] = json!(timer.id);
            value["slug"] = json!(timer.slug);
            value["name"] = json!(timer.name);
            value["kind"] = json!(timer.kind);
            if timer.kind.runs() {
                value["down"] = json!(timer.kind.counts_down());
                // For other programs: the page draws it from the rest
                value["time"] = json!(if timer.kind.counts_down() {
                    run.total(timer) - run.elapsed_at(now)
                } else {
                    run.elapsed_at(now) + run.added
                });
            }
            if let (Kind::Pomodoro, Some((name, _))) = (timer.kind, timer.section(run.step)) {
                value["section"] = json!(name);
                value["cycle"] = json!(run.step / timer.sections.len() as i64 + 1);
            }
            value
        })
        .collect();
    json!({ "now": now, "timers": timers })
}

/// Saves them and tells the pages.
fn store(list: Vec<(Timer, Run)>, now: i64) -> Value {
    let state = to_json(&list, now);
    save_runs(
        &list
            .into_iter()
            .map(|(timer, run)| (timer.id, run))
            .collect(),
    );
    ws::publish(msg::TIMERS_STATE, state.clone());
    state
}

/// How every timer is going.
pub fn state() -> Value {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let now = db::now_ms();
    to_json(&load(now), now)
}

/// The settings have changed.
/// The names the app gives to the timers and to the sections of a pomodoro (createTimer, TimersSettings.ts) in the language
/// `to`, if nobody has changed them. True if something changes.
fn localize(settings: &mut Value, to: &str) -> bool {
    let mut changed = false;
    let mut rename = |item: &mut Value, keys: &[&str]| {
        let name = js::string_or(item.get("name"), "");
        // The second one of a kind is "Stopwatch 2"
        let (base, number) = match name.rsplit_once(' ') {
            Some((base, number)) if number.parse::<u32>().is_ok() => (base, Some(number)),
            _ => (name.as_str(), None),
        };
        let new = keys
            .iter()
            .find_map(|key| crate::i18n::untouched(key, base, to));
        if let Some(new) = new {
            item["name"] = match number {
                Some(number) => json!(format!("{new} {number}")),
                None => json!(new),
            };
            changed = true;
        }
    };
    let list = settings.get_mut("timers").and_then(Value::as_array_mut);
    for timer in list.into_iter().flatten() {
        let kind = js::string_or(timer.get("kind"), "");
        rename(timer, &[&format!("app.timers.{kind}")]);
        let sections = timer.get_mut("sections").and_then(Value::as_array_mut);
        for section in sections.into_iter().flatten() {
            rename(
                section,
                &["app.timers.sectionWork", "app.timers.sectionRest"],
            );
        }
    }
    changed
}

/// Their names are stored, so they don't change with the language by themselves (settings::localize_defaults).
pub fn localize_names() {
    let Some(mut settings) = settings::get_non_empty(SETTINGS_KEY)
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
    else {
        return;
    };
    if localize(&mut settings, crate::i18n::language()) {
        settings::set_logged(SETTINGS_KEY, &settings.to_string());
        settings_changed();
        // The panel, if it is open, keeps its own copy
        ws::publish(
            msg::OVERLAY_CHANGED,
            json!({ "overlay": "timers", "changes": { "timers": settings["timers"] } }),
        );
    }
}

pub fn settings_changed() {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let now = db::now_ms();
    store(load(now), now);
}

// ── The buttons of the panel, the Stream Deck... ─────────────────────────────────────────────────────────────────────

/// A time as `90`, `5m`, `1h30m` or `-30s`, in milliseconds.
fn parse_time(text: &str) -> Option<i64> {
    let text = text.trim().to_ascii_lowercase();
    // In the query of a URL, the + is a space
    let (sign, text) = match text.strip_prefix('-') {
        Some(rest) => (-1, rest),
        None => (1, text.trim_start_matches('+')),
    };
    if text.is_empty() {
        return None;
    }
    let mut total = 0_i64;
    let mut digits = String::new();
    for character in text.chars() {
        if character.is_ascii_digit() {
            digits.push(character);
            continue;
        }
        let unit = match character {
            'd' => 86_400_000,
            'h' => 3_600_000,
            'm' => 60_000,
            's' => 1000,
            _ => return None,
        };
        total = total.checked_add(digits.parse::<i64>().ok()?.checked_mul(unit)?)?;
        digits.clear();
    }
    if !digits.is_empty() {
        total = total.checked_add(digits.parse::<i64>().ok()?.checked_mul(1000)?)?;
    }
    (total <= MAX_MS).then_some(sign * total)
}

/// start, pause, toggle, reset, next (of a pomodoro), add and subtract (these two, with the time), of the timer with that slug or id.
pub fn action(id: &str, action: &str, time: Option<&str>) -> anyhow::Result<Value> {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let now = db::now_ms();
    let mut list = load(now);
    let found = list
        .iter()
        .position(|(timer, _)| timer.slug == id)
        .or_else(|| list.iter().position(|(timer, _)| timer.id == id));
    let Some((timer, run)) = found.map(|index| &mut list[index]) else {
        return Err(user_error(404, tr!("app.desktop.timers.notFound")));
    };
    apply(timer, run, action, time, now)?;
    run.settle(timer, now);
    Ok(store(list, now))
}

fn apply(
    timer: &Timer,
    run: &mut Run,
    action: &str,
    time: Option<&str>,
    now: i64,
) -> anyhow::Result<()> {
    let adds = matches!(action, "add" | "subtract");
    if timer.kind == Kind::Clock || (!timer.kind.runs() && !adds && action != "reset") {
        return Err(user_error(400, tr!("app.desktop.timers.followsTheClock")));
    }
    match action {
        "start" => run.start(now),
        "pause" if run.status == Status::Running => run.stop(Status::Paused, now),
        "pause" => {}
        "toggle" if run.status == Status::Running => run.stop(Status::Paused, now),
        "toggle" => run.start(now),
        "reset" => *run = Run::default(),
        // After the last one, it ends
        "next" if timer.kind == Kind::Pomodoro => {
            if run.status == Status::Running {
                run.stop(Status::Running, now);
                run.started_at = now;
            }
            if run.status != Status::Finished {
                let length = run.total(timer);
                run.elapsed = length;
                if run.status == Status::Idle && !run.next_section(timer) {
                    run.status = Status::Finished;
                } else if run.status == Status::Idle {
                    run.status = Status::Paused;
                    run.begun_at = now;
                }
            }
        }
        _ if adds => {
            let Some(ms) = time.and_then(parse_time) else {
                return Err(user_error(400, tr!("app.desktop.timers.invalidTime")));
            };
            let mut ms = if action == "subtract" { -ms } else { ms };
            if timer.kind == Kind::Extensible && timer.limit > 0 && ms > 0 {
                ms = ms.min(timer.limit - run.total(timer));
                if ms <= 0 {
                    return Err(user_error(400, tr!("app.desktop.timers.atLimit")));
                }
            }
            run.add(timer, ms, now);
            run.last = Some(Added {
                ms,
                at: now,
                ..Added::default()
            });
        }
        _ => return Err(user_error(400, tr!("app.desktop.timers.invalidAction"))),
    }
    Ok(())
}

// ── The events ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// The gifts of subscriptions of each user: StreamElements tells the gift (with how many) and also each subscription
/// given, in any order, and they have to count once.
#[derive(Default)]
struct Gifts {
    /// (told together, told one by one, already counted, the last one).
    users: HashMap<String, (i64, i64, i64, i64)>,
}

impl Gifts {
    /// How many subscriptions are new.
    fn count(&mut self, user: String, count: i64, one_by_one: bool, now: i64) -> i64 {
        self.users.retain(|_, gift| now - gift.3 <= GIFT_WINDOW_MS);
        let gift = self.users.entry(user).or_default();
        if one_by_one {
            gift.1 += count;
        } else {
            gift.0 += count;
        }
        let new = gift.0.max(gift.1) - gift.2;
        gift.2 += new;
        gift.3 = now;
        new
    }
}

static GIFTS: LazyLock<Mutex<Gifts>> = LazyLock::new(Default::default);

/// An activity of StreamElements already read (its alert: type and payload).
pub fn on_activity(platform: &str, kind: &str, payload: &Value, activity: &Value, created_at: i64) {
    let data = activity.get("data");
    let given = kind.starts_with("subscribe")
        && kind != "subscribe-gifted"
        && data.and_then(|d| d.get("gifted")).and_then(Value::as_bool) == Some(true);
    if !given && kind != "subscribe-gifted" {
        on_event(platform, kind, payload, created_at);
        return;
    }
    let sender = if given {
        js::string_or(data.and_then(|d| d.get("sender")), "")
    } else {
        js::string_or(payload.pointer("/user/username"), "")
    };
    let count = if given {
        1
    } else {
        payload
            .get("count")
            .and_then(js::number)
            .map_or(0, |count| count.clamp(0.0, 10_000.0) as i64)
    };
    let new = GIFTS.lock().unwrap_or_else(|e| e.into_inner()).count(
        format!("{platform}:{}", sender.to_lowercase()),
        count,
        given,
        db::now_ms(),
    );
    if new > 0 {
        let mut payload = payload.clone();
        payload["count"] = json!(new);
        if given && !sender.is_empty() {
            payload["user"] = json!({ "username": sender, "displayName": sender });
        }
        on_event(platform, "subscribe-gifted", &payload, created_at);
    }
}

/// An event of the stream: the extensible timers get longer.
pub fn on_event(platform: &str, kind: &str, payload: &Value, created_at: i64) {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let now = db::now_ms();
    let mut list = load(now);
    let mut changed = false;
    for (timer, run) in &mut list {
        changed |= extend(timer, run, platform, kind, payload, created_at, now);
    }
    if changed {
        store(list, now);
    }
}

/// To the second: with decimals, the seconds of the overlay would change at odd times.
fn times(ms: i64, times: f64) -> i64 {
    ((ms as f64 * times / 1000.0).round() as i64).clamp(0, MAX_MS) * 1000
}

/// The time some bits or KICKs add (TimerAmount): the one of the highest rule they reach, for each so many of them or
/// fixed (`range`). Until 1.14.0 it was only the seconds of every 100.
fn amount_time(setting: Option<&Value>, amount: f64) -> i64 {
    let Some(Value::Object(setting)) = setting else {
        return times(milliseconds(setting), amount / 100.0);
    };
    let range = setting.get("mode").and_then(Value::as_str) == Some("range");
    let number =
        |rule: &Value, key: &str| rule.get(key).and_then(js::number).unwrap_or(1.0).max(1.0);
    setting
        .get(if range { "range" } else { "each" })
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|rule| (number(rule, "from"), rule))
        .filter(|(from, _)| *from <= amount)
        .max_by(|(a, _), (b, _)| a.total_cmp(b))
        .map_or(0, |(_, rule)| {
            let ms = milliseconds(rule.get("seconds"));
            if range {
                ms
            } else {
                times(ms, amount / number(rule, "each"))
            }
        })
}

/// The time an event adds.
fn event_time(events: &Value, platform: &str, kind: &str, payload: &Value) -> i64 {
    let seconds = |key: &str| milliseconds(events.get(key));
    let amount = |key: &str| {
        payload
            .get(key)
            .and_then(js::number)
            .filter(|n| n.is_finite() && *n > 0.0)
            .unwrap_or(0.0)
    };
    match kind {
        "follow" => seconds("follow"),
        "subscribe" => match payload.get("tier").and_then(Value::as_str) {
            Some("2") => seconds("subscribeTier2"),
            Some("3") => seconds("subscribeTier3"),
            _ => seconds("subscribe"),
        },
        "subscribe-prime" => seconds("subscribePrime"),
        "subscribe-gifted" => times(seconds("subscribeGifted"), amount("count")),
        "cheer" => amount_time(events.get("bits"), amount("bits")),
        "kicks" => amount_time(events.get("kicks"), amount("kicks")),
        "tip" => times(seconds("tip"), amount("amount")),
        "raid" => seconds("raid"),
        "redemption" => events
            .get("rewards")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter(|reward| {
                reward.get("platform").and_then(Value::as_str) == Some(platform)
                    && reward.get("id").is_some()
                    && reward.get("id") == payload.get("rewardId")
            })
            .map(|reward| milliseconds(reward.get("seconds")))
            .sum(),
        _ => 0,
    }
}

fn extend(
    timer: &Timer,
    run: &mut Run,
    platform: &str,
    kind: &str,
    payload: &Value,
    created_at: i64,
    now: i64,
) -> bool {
    if timer.kind != Kind::Extensible {
        return false;
    }
    let (accepts, since) = match run.status {
        Status::Running => (true, run.begun_at - CLOCK_MARGIN_MS),
        Status::Paused => (timer.add_while_paused, run.begun_at - CLOCK_MARGIN_MS),
        Status::Idle => (timer.add_while_idle, now - IDLE_WINDOW_MS),
        Status::Finished => (false, 0),
    };
    if !accepts || created_at < since {
        return false;
    }
    let mut ms = event_time(&timer.events, platform, kind, payload);
    if timer.limit > 0 {
        ms = ms.min(timer.limit - run.total(timer));
    }
    if ms <= 0 {
        return false;
    }
    run.add(timer, ms, now);
    run.last = Some(Added {
        ms,
        at: now,
        event: kind.to_string(),
        user: js::string_or(payload.pointer("/user/displayName"), ""),
    });
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    const T0: i64 = 1_800_000_000_000;

    fn timer(kind: Kind, seconds: i64) -> Timer {
        Timer {
            id: "a".into(),
            kind,
            length: seconds * 1000,
            events: json!({
                "follow": 5, "subscribe": 300, "subscribeTier3": 900, "subscribeGifted": 300, "bits": 60, "tip": 30,
                "rewards": [{ "platform": "twitch", "id": "r1", "seconds": 120 }]
            }),
            ..Timer::default()
        }
    }

    fn act(timer: &Timer, run: &mut Run, action: &str, time: Option<&str>, now: i64) {
        run.settle(timer, now);
        apply(timer, run, action, time, now).unwrap();
        run.settle(timer, now);
    }

    #[test]
    fn the_names_follow_the_language() {
        let mut settings = json!({ "timers": [
            { "kind": "stopwatch", "name": "Cronómetro 2" },
            { "kind": "extensible", "name": "Directo extensible" },
            { "kind": "stopwatch", "name": "Mi cronómetro" },
            { "kind": "pomodoro", "name": "Pomodoro", "sections": [{ "name": "Trabajo" }, { "name": "Leer" }] }
        ] });
        let original = settings.clone();
        assert!(localize(&mut settings, "en"));
        let names: Vec<_> = settings["timers"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| &t["name"])
            .collect();
        assert_eq!(
            names,
            [
                "Stopwatch 2",
                "Extensible stream",
                "Mi cronómetro",
                "Pomodoro"
            ]
        );
        assert_eq!(settings["timers"][3]["sections"][0]["name"], "Work");
        assert_eq!(settings["timers"][3]["sections"][1]["name"], "Leer");
        assert!(!localize(&mut settings, "en"));
        assert!(localize(&mut settings, "es"));
        assert_eq!(settings, original);
    }

    #[test]
    fn times_are_read() {
        assert_eq!(parse_time("90"), Some(90_000));
        assert_eq!(parse_time(" 5m"), Some(300_000));
        assert_eq!(parse_time("+1h30m"), Some(5_400_000));
        assert_eq!(parse_time("-30s"), Some(-30_000));
        for invalid in ["", "-", "m", "5x", "1.5m", "99999999999999999999"] {
            assert_eq!(parse_time(invalid), None, "{invalid}");
        }
    }

    #[test]
    fn a_stopwatch_keeps_its_time_between_pauses() {
        let (timer, mut run) = (timer(Kind::Stopwatch, 0), Run::default());
        act(&timer, &mut run, "start", None, T0);
        act(&timer, &mut run, "toggle", None, T0 + 10_000);
        assert_eq!((run.status, run.elapsed), (Status::Paused, 10_000));
        act(&timer, &mut run, "toggle", None, T0 + 60_000);
        assert_eq!(run.elapsed_at(T0 + 65_000), 15_000);
        // It doesn't go below zero
        act(&timer, &mut run, "subtract", Some("1h"), T0 + 65_000);
        assert_eq!(run.elapsed_at(T0 + 65_000) + run.added, 0);
        act(&timer, &mut run, "reset", None, T0 + 65_000);
        assert_eq!(run, Run::default());
    }

    #[test]
    fn a_countdown_ends_by_itself() {
        let (timer, mut run) = (timer(Kind::Countdown, 60), Run::default());
        act(&timer, &mut run, "start", None, T0);
        run.settle(&timer, T0 + 59_999);
        assert_eq!(run.status, Status::Running);
        // The app was closed meanwhile
        run.settle(&timer, T0 + 500_000);
        assert_eq!((run.status, run.elapsed), (Status::Finished, 60_000));
        // With time again, it waits; started once it has finished, from the beginning
        let mut more = run.clone();
        act(&timer, &mut more, "add", Some("1m"), T0 + 500_000);
        assert_eq!(more.status, Status::Paused);
        act(&timer, &mut run, "start", None, T0 + 500_000);
        assert_eq!(run.elapsed_at(T0 + 510_000), 10_000);
        act(&timer, &mut run, "subtract", Some("1h"), T0 + 510_000);
        assert_eq!(run.status, Status::Finished);
    }

    fn pomodoro(cycles: i64) -> Timer {
        Timer {
            sections: vec![("Work".into(), 60_000), ("Rest".into(), 10_000)],
            cycles,
            ..timer(Kind::Pomodoro, 0)
        }
    }

    #[test]
    fn a_pomodoro_goes_through_its_sections() {
        let (timer, mut run) = (pomodoro(2), Run::default());
        let place = |run: &Run, now: i64| (run.status, run.step, run.elapsed_at(now));
        act(&timer, &mut run, "start", None, T0);
        run.settle(&timer, T0 + 59_999);
        assert_eq!(place(&run, T0 + 59_999), (Status::Running, 0, 59_999));
        run.settle(&timer, T0 + 61_000);
        assert_eq!(place(&run, T0 + 61_000), (Status::Running, 1, 1000));
        // The time added is of its section
        act(&timer, &mut run, "add", Some("5s"), T0 + 61_000);
        run.settle(&timer, T0 + 76_000);
        assert_eq!(place(&run, T0 + 76_000), (Status::Running, 2, 1000));
        assert_eq!(run.added, 0);
        act(&timer, &mut run, "pause", None, T0 + 80_000);
        run.settle(&timer, T0 + 900_000);
        assert_eq!(place(&run, T0 + 900_000), (Status::Paused, 2, 5000));
        // To the end of its last cycle
        act(&timer, &mut run, "start", None, T0 + 900_000);
        run.settle(&timer, T0 + 9_000_000);
        assert_eq!(place(&run, T0 + 9_000_000), (Status::Finished, 3, 10_000));
        act(&timer, &mut run, "start", None, T0 + 9_000_000);
        assert_eq!(place(&run, T0 + 9_001_000), (Status::Running, 0, 1000));
    }

    #[test]
    fn a_pomodoro_without_end() {
        let (timer, mut run) = (pomodoro(0), Run::default());
        act(&timer, &mut run, "start", None, T0);
        // The app was closed for a year
        let later = T0 + 70_000 * 450_000 + 62_000;
        run.settle(&timer, later);
        assert_eq!(
            (run.status, run.step, run.elapsed_at(later)),
            (Status::Running, 900_001, 2000)
        );
    }

    #[test]
    fn a_pomodoro_skips_a_section() {
        let (timer, mut run) = (pomodoro(1), Run::default());
        act(&timer, &mut run, "start", None, T0);
        act(&timer, &mut run, "next", None, T0 + 7000);
        assert_eq!((run.step, run.elapsed_at(T0 + 8000)), (1, 1000));
        act(&timer, &mut run, "next", None, T0 + 8000);
        assert_eq!(run.status, Status::Finished);
        // Without having started, it waits in the next one
        let mut idle = Run::default();
        act(&timer, &mut idle, "next", None, T0);
        assert_eq!((idle.status, idle.step), (Status::Paused, 1));
        // And without sections it ends
        let empty = Timer {
            sections: vec![],
            ..pomodoro(0)
        };
        let mut run = Run::default();
        act(&empty, &mut run, "start", None, T0);
        assert_eq!(run.status, Status::Finished);
        assert!(
            apply(
                &super::tests::timer(Kind::Countdown, 5),
                &mut run,
                "next",
                None,
                T0
            )
            .is_err()
        );
    }

    #[test]
    fn the_sections_are_read() {
        let value = |on: bool, cycles: i64| {
            json!({ "id": "a", "kind": "pomodoro", "loop": on, "cycles": cycles,
                "sections": [{ "name": "Work", "seconds": 1500 }, { "seconds": 0 }] })
        };
        let timer = read_timer(&value(true, 2)).unwrap();
        assert_eq!(
            timer.sections,
            [("Work".to_string(), 1_500_000), (String::new(), 1000)]
        );
        assert_eq!(timer.cycles, 2);
        assert_eq!(read_timer(&value(true, 0)).unwrap().cycles, 0);
        assert_eq!(read_timer(&value(false, 5)).unwrap().cycles, 1);
    }

    #[test]
    fn the_clock_has_no_buttons() {
        let mut run = Run::default();
        assert!(apply(&timer(Kind::Clock, 0), &mut run, "add", Some("1m"), T0).is_err());
        let until = timer(Kind::Until, 0);
        assert!(apply(&until, &mut run, "start", None, T0).is_err());
        act(&until, &mut run, "subtract", Some("5m"), T0);
        assert_eq!(run.added, -300_000);
        act(&until, &mut run, "add", Some("10m"), T0);
        assert_eq!(run.added, 300_000);
    }

    #[test]
    fn the_events_add_their_time() {
        let events = timer(Kind::Extensible, 0).events;
        let time = |kind: &str, payload: Value| event_time(&events, "twitch", kind, &payload);
        assert_eq!(time("follow", json!({})), 5000);
        assert_eq!(time("subscribe", json!({ "tier": "1" })), 300_000);
        assert_eq!(time("subscribe", json!({ "tier": "3" })), 900_000);
        assert_eq!(time("subscribe-gifted", json!({ "count": 5 })), 1_500_000);
        assert_eq!(time("cheer", json!({ "bits": 250 })), 150_000);
        assert_eq!(time("tip", json!({ "amount": 2.5 })), 75_000);
        assert_eq!(time("redemption", json!({ "rewardId": "r1" })), 120_000);
        assert_eq!(time("redemption", json!({ "rewardId": "r2" })), 0);
        assert_eq!(time("raid", json!({ "viewers": 10 })), 0);
        assert_eq!(
            event_time(&events, "kick", "redemption", &json!({ "rewardId": "r1" })),
            0
        );
    }

    #[test]
    fn bits_and_kicks_by_their_highest_rule() {
        let rules = json!([
            { "from": 1, "each": 100, "seconds": 60 },
            { "from": 500, "each": 50, "seconds": 60 }
        ]);
        let each = json!({ "mode": "each", "each": rules, "range": [] });
        let time = |setting: &Value, amount: f64| amount_time(Some(setting), amount);
        assert_eq!(time(&each, 50.0), 30_000);
        assert_eq!(time(&each, 499.0), 299_000);
        assert_eq!(time(&each, 500.0), 600_000);
        // In any order, and only once
        let range = json!({ "mode": "range", "each": rules, "range": [
            { "from": 50, "seconds": 300 },
            { "from": 10, "seconds": 60 }
        ] });
        assert_eq!(time(&range, 9.0), 0);
        assert_eq!(time(&range, 10.0), 60_000);
        assert_eq!(time(&range, 5000.0), 300_000);
        // The one of 1.14.0, and none
        assert_eq!(time(&json!(60), 250.0), 150_000);
        assert_eq!(amount_time(None, 100.0), 0);
        // While it is being written
        let empty = json!({ "mode": "each", "each": [{ "from": 0, "each": 0, "seconds": 1 }] });
        assert_eq!(time(&empty, 3.0), 3000);
        let events = json!({ "kicks": range });
        assert_eq!(
            event_time(&events, "kick", "kicks", &json!({ "kicks": 60 })),
            300_000
        );
    }

    #[test]
    fn only_a_started_extensible_gets_longer() {
        let mut timer = timer(Kind::Extensible, 3600);
        let mut run = Run::default();
        let sub = json!({ "tier": "1", "user": { "displayName": "Ana" } });
        let event = |timer: &Timer, run: &mut Run, at: i64, now: i64| {
            run.settle(timer, now);
            extend(timer, run, "twitch", "subscribe", &sub, at, now)
        };
        assert!(!event(&timer, &mut run, T0, T0));
        act(&timer, &mut run, "start", None, T0);
        assert!(event(&timer, &mut run, T0 + 1000, T0 + 1000));
        assert_eq!(run.total(&timer), 3_900_000);
        assert_eq!(run.last.as_ref().unwrap().user, "Ana");
        // Recovered from before it started
        assert!(!event(&timer, &mut run, T0 - 3_600_000, T0 + 2000));
        act(&timer, &mut run, "pause", None, T0 + 3000);
        assert!(!event(&timer, &mut run, T0 + 4000, T0 + 4000));
        timer.add_while_paused = true;
        timer.limit = 4_000_000;
        assert!(event(&timer, &mut run, T0 + 4000, T0 + 4000));
        assert_eq!(run.total(&timer), 4_000_000);
        assert!(!event(&timer, &mut run, T0 + 5000, T0 + 5000));
        // By hand neither, but it can be taken away
        assert!(apply(&timer, &mut run, "add", Some("1m"), T0 + 5000).is_err());
        act(&timer, &mut run, "subtract", Some("30s"), T0 + 5000);
        act(&timer, &mut run, "add", Some("1m"), T0 + 5000);
        assert_eq!(run.total(&timer), 4_000_000);
        timer.limit = 0;
        act(&timer, &mut run, "start", None, T0 + 5000);
        assert!(!event(&timer, &mut run, T0 + 9_000_000, T0 + 9_000_000));
        assert_eq!(run.status, Status::Finished);
    }

    #[test]
    fn a_gift_counts_once() {
        let mut gifts = Gifts::default();
        let mut count = |n, one, now| gifts.count("twitch:ana".into(), n, one, now);
        // The gift before its subscriptions
        assert_eq!(count(5, false, T0), 5);
        assert_eq!((0..5).map(|_| count(1, true, T0 + 1)).sum::<i64>(), 0);
        // And after them
        assert_eq!((0..3).map(|_| count(1, true, T0 + 2)).sum::<i64>(), 3);
        assert_eq!(count(5, false, T0 + 3), 2);
        // One given to a user, later
        assert_eq!(count(1, true, T0 + 10 * 60_000), 1);
    }
}
