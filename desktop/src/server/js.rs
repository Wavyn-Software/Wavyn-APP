//! JavaScript conversions the ported code relies on (Number(), String(), ...), so values stored by the old server and
//! sent by the pages give the same results.

use serde_json::{Number, Value};

/// `Number(text)`: "" and blanks are 0; invalid is NaN (None).
pub fn number_from_str(text: &str) -> Option<f64> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Some(0.0);
    }
    if let Some(hex) = trimmed
        .strip_prefix("0x")
        .or_else(|| trimmed.strip_prefix("0X"))
    {
        return i64::from_str_radix(hex, 16).ok().map(|n| n as f64);
    }
    match trimmed {
        "Infinity" | "+Infinity" => Some(f64::INFINITY),
        "-Infinity" => Some(f64::NEG_INFINITY),
        // Rust also reads "inf" and "nan", JavaScript doesn't
        _ if trimmed.to_ascii_lowercase().contains("inf")
            || trimmed.to_ascii_lowercase().contains("nan") =>
        {
            None
        }
        _ => trimmed.parse::<f64>().ok(),
    }
}

/// `Number(value)`.
pub fn number(value: &Value) -> Option<f64> {
    match value {
        Value::Null => Some(0.0),
        Value::Bool(b) => Some(if *b { 1.0 } else { 0.0 }),
        Value::Number(n) => n.as_f64(),
        Value::String(s) => number_from_str(s),
        Value::Array(a) if a.is_empty() => Some(0.0),
        Value::Array(a) if a.len() == 1 => number(&a[0]),
        _ => None,
    }
}

/// `Number(value) || 0`.
pub fn number_or_zero(value: Option<&str>) -> f64 {
    value
        .and_then(number_from_str)
        .filter(|n| !n.is_nan())
        .unwrap_or(0.0)
}

/// A number as JavaScript prints it (integers without decimals).
pub fn format_number(n: f64) -> String {
    if n.is_nan() {
        "NaN".into()
    } else if n.is_infinite() {
        if n > 0.0 { "Infinity" } else { "-Infinity" }.into()
    } else if n.fract() == 0.0 && n.abs() < 1e21 {
        format!("{}", n as i64)
    } else {
        format!("{n}")
    }
}

/// `String(value)`.
pub fn string(value: &Value) -> String {
    match value {
        Value::Null => "null".into(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n
            .as_f64()
            .map(format_number)
            .unwrap_or_else(|| n.to_string()),
        Value::String(s) => s.clone(),
        Value::Array(items) => items
            .iter()
            .map(|v| {
                if v.is_null() {
                    String::new()
                } else {
                    string(v)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".into(),
    }
}

/// A JSON number from an f64 (NaN and infinities are null, as JSON.stringify writes them). Integers stay integers.
pub fn json_number(n: f64) -> Value {
    if n.fract() == 0.0 && n.abs() < 9.0e15 {
        Value::Number(Number::from(n as i64))
    } else {
        Number::from_f64(n)
            .map(Value::Number)
            .unwrap_or(Value::Null)
    }
}

/// `{ ...base, ...over }` of two objects (over wins; a non object over leaves base).
pub fn spread(base: &Value, over: &Value) -> Value {
    let mut result = base.as_object().cloned().unwrap_or_default();
    if let Some(over) = over.as_object() {
        for (key, value) in over {
            result.insert(key.clone(), value.clone());
        }
    }
    Value::Object(result)
}

/// `String(value ?? fallback)`: a missing or null value is the fallback.
pub fn string_or(value: Option<&Value>, fallback: &str) -> String {
    match value {
        None | Some(Value::Null) => fallback.to_string(),
        Some(value) => string(value),
    }
}

/// `Number(value ?? fallback)` as a JSON number (NaN is null).
pub fn number_or(value: Option<&Value>, fallback: f64) -> Value {
    match value {
        None | Some(Value::Null) => json_number(fallback),
        Some(value) => number(value).map(json_number).unwrap_or(Value::Null),
    }
}

/// `Date.parse(text)` of the ISO dates of the APIs, in milliseconds.
pub fn parse_date(text: &str) -> Option<i64> {
    chrono::DateTime::parse_from_rfc3339(text.trim())
        .ok()
        .map(|date| date.timestamp_millis())
}

/// `new Date(ms).toISOString()`.
pub fn iso_date(ms: i64) -> String {
    chrono::DateTime::from_timestamp_millis(ms)
        .unwrap_or_default()
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

/// Removes the null fields of an object, as JSON.stringify leaves out the undefined ones.
pub fn compact(mut value: Value) -> Value {
    if let Some(fields) = value.as_object_mut() {
        fields.retain(|_, field| !field.is_null());
    }
    value
}

/// `n.toLocaleString()` in the language of the user, up to 3 decimals. In Spanish, thousands with a dot from 10.000 (as
/// Intl does for es) and the decimals with a comma; in English, 1,000 and 0.5.
pub fn local_number(n: f64) -> String {
    let whole = n.trunc() as i64;
    let digits = whole.unsigned_abs().to_string();
    let english = crate::i18n::language() == "en";
    let grouped = if digits.len() <= if english { 3 } else { 4 } {
        digits
    } else {
        let mut out = String::new();
        for (i, c) in digits.chars().enumerate() {
            if i > 0 && (digits.len() - i).is_multiple_of(3) {
                out.push(if english { ',' } else { '.' });
            }
            out.push(c);
        }
        out
    };
    let decimals = if n.fract() != 0.0 {
        let fraction = format!("{:.3}", n.fract().abs());
        let fraction = fraction.trim_start_matches('0').trim_end_matches('0');
        fraction.replace('.', if english { "." } else { "," })
    } else {
        String::new()
    };
    format!(
        "{}{grouped}{decimals}",
        if whole < 0 || n < 0.0 { "-" } else { "" }
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spanish_numbers() {
        assert_eq!(local_number(100.0), "100");
        assert_eq!(local_number(1000.0), "1000");
        assert_eq!(local_number(10000.0), "10.000");
        assert_eq!(local_number(1234567.0), "1.234.567");
        assert_eq!(local_number(12.5), "12,5");
    }
    use serde_json::json;

    #[test]
    fn numbers() {
        assert_eq!(number_from_str(""), Some(0.0));
        assert_eq!(number_from_str(" 12 "), Some(12.0));
        assert_eq!(number_from_str("abc"), None);
        assert_eq!(number(&json!("1.5")), Some(1.5));
        assert_eq!(number_or_zero(Some("x")), 0.0);
        assert_eq!(string(&json!(1000.0)), "1000");
        assert_eq!(string(&json!(1.25)), "1.25");
        assert_eq!(json_number(5000.0), json!(5000));
    }
}
