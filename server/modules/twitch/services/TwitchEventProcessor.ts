// server/modules/twitch/services/TwitchEventProcessor.ts

import TwitchConfig from "@/config/twitch";
import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";
import RedemptionService from "@/server/modules/redemptions/RedemptionService";
import ChatBadgeService from "@/server/modules/streamelements/services/ChatBadgeService";

import type { ChatEvent, ChatMessage } from "@/shared/models/ChatMessage";
import type { RedemptionStatus } from "@/shared/models/Redemption";
import { Platform } from "@/shared/platform/Platform";

import TwitchModerationService from "./TwitchModerationService";

const REDEMPTION_STATUS: Record<string, RedemptionStatus> = {
    unfulfilled: "pending",
    fulfilled: "fulfilled",
    canceled: "canceled"
};

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;

/** "1000" → "nivel 1"; Prime. */
function tierLabel(tier?: string, isPrime?: boolean) {
    if (isPrime) return "Prime";

    const level = Number(String(tier ?? "1000").slice(0, 1)) || 1;

    return `nivel ${level}`;
}

/** Fragmentos del mensaje de Twitch (EventSub) como los del chat: emotes con su imagen. */
export function mapTwitchFragments(fragments: any[] | undefined): NonNullable<ChatMessage["fragments"]> {
    return (fragments ?? []).map((fragment: any) => {
        if (fragment.type === "emote" && fragment.emote?.id) {
            return {
                type: "emote" as const,
                text: fragment.text,
                imageUrl: `${TwitchConfig.emotesCdn}/${fragment.emote.id}/default/dark/3.0`
            };
        }

        // Cheermotes y menciones se muestran como texto.
        return { type: "text" as const, text: fragment.text };
    });
}

/**
 * Aviso de channel.chat.notification en español, como lo muestra el chat de Twitch. null para los que no se muestran.
 */
function describeNotification(event: any): ChatEvent | null {
    const name: string = event.chatter_is_anonymous ? "Un anónimo" : (event.chatter_user_name ?? event.chatter_user_login ?? "Alguien");

    // En un chat compartido los avisos del otro canal llegan como shared_chat_<tipo>.
    const type = String(event.notice_type ?? "").replace(/^shared_chat_/, "");
    const data = event[event.notice_type] ?? event[type] ?? {};

    switch (type) {
        case "sub": {
            const months = Number(data.duration_months ?? 1);

            return {
                kind: "subscription",
                text: `${name} se ha suscrito con ${tierLabel(data.sub_tier, data.is_prime)}${months > 1 ? ` por ${plural(months, "mes", "meses")}` : ""}.`
            };
        }

        case "resub": {
            const cumulative = Number(data.cumulative_months ?? 0);
            const streak = Number(data.streak_months ?? 0);

            return {
                kind: "resubscription",
                text: `${name} ha renovado su suscripción con ${tierLabel(data.sub_tier, data.is_prime)}.${cumulative > 1 ? ` ¡Lleva ${plural(cumulative, "mes", "meses")}!` : ""}${streak > 1 ? ` Racha de ${plural(streak, "mes", "meses")}.` : ""}`,
                amount: cumulative || undefined
            };
        }

        case "sub_gift": {
            // Los regalos de un regalo a la comunidad llegan uno por uno después de community_sub_gift: no se repiten.
            if (data.community_gift_id) return null;

            const months = Number(data.duration_months ?? 1);

            return {
                kind: "gift",
                text: `${name} ha regalado una suscripción de ${tierLabel(data.sub_tier)}${months > 1 ? ` de ${plural(months, "mes", "meses")}` : ""} a ${data.recipient_user_name ?? data.recipient_user_login ?? "alguien"}.`
            };
        }

        case "community_sub_gift": {
            const total = Number(data.total ?? 1);
            const cumulative = Number(data.cumulative_total ?? 0);

            return {
                kind: "community-gift",
                text: `${name} ha regalado ${plural(total, "suscripción", "suscripciones")} de ${tierLabel(data.sub_tier)} a la comunidad.${cumulative > total ? ` ¡Lleva ${plural(cumulative, "regalada", "regaladas")} en el canal!` : ""}`,
                amount: total
            };
        }

        case "gift_paid_upgrade":
            return {
                kind: "subscription",
                text: `${name} continúa la suscripción que le regaló ${data.gifter_is_anonymous ? "un anónimo" : (data.gifter_user_name ?? "alguien")}.`
            };

        case "prime_paid_upgrade":
            return { kind: "subscription", text: `${name} ha pasado de Prime a una suscripción de ${tierLabel(data.sub_tier)}.` };

        case "pay_it_forward":
            return {
                kind: "gift",
                text: `${name} devuelve el favor del regalo de ${data.gifter_is_anonymous ? "un anónimo" : (data.gifter_user_name ?? "alguien")}.`
            };

        case "raid": {
            const viewers = Number(data.viewer_count ?? 0);

            return {
                kind: "raid",
                text: `${data.user_name ?? name} está haciendo raid con ${plural(viewers, "espectador", "espectadores")}.`,
                amount: viewers
            };
        }

        case "announcement":
            return { kind: "announcement", text: `Anuncio de ${name}` };

        case "bits_badge_tier":
            return {
                kind: "bits",
                text: `${name} ha desbloqueado la insignia de ${Number(data.tier ?? 0).toLocaleString("es-ES")} bits.`,
                amount: Number(data.tier ?? 0) || undefined
            };

        case "charity_donation": {
            const amount = data.amount ? Number(data.amount.value) / 10 ** Number(data.amount.decimal_place ?? 0) : 0;

            return {
                kind: "other",
                text: `${name} ha donado ${amount.toLocaleString("es-ES")} ${data.amount?.currency ?? ""} a ${data.charity_name ?? "una ONG"}.`
            };
        }

        case "unraid":
            return null;

        default:
            return event.system_message ? { kind: "other", text: String(event.system_message) } : null;
    }
}

/**
 * Eventos de EventSub de la cuenta de Twitch conectada (además de AutoMod, en TwitchModerationService):
 * canjes de recompensas y avisos del chat (suscripciones, regalos, raids...) para el feed y el Multi Chat.
 */
class TwitchEventProcessor {
    async process(type: string | undefined, event: any, broadcasterId: string) {
        if (!event) return;

        switch (type) {
            case "channel.channel_points_custom_reward_redemption.add":
                await this.redemption(event);
                break;

            case "channel.channel_points_custom_reward_redemption.update":
                RedemptionService.updateStatus(Platform.Twitch, String(event.id), REDEMPTION_STATUS[event.status] ?? "pending");
                break;

            case "channel.chat.notification":
                await this.notification(event, broadcasterId);
                break;
        }
    }

    private async redemption(event: any) {
        const rewardId = String(event.reward?.id ?? "");
        const status = REDEMPTION_STATUS[event.status] ?? "pending";

        RedemptionService.record(Platform.Twitch, {
            redemption: {
                id: String(event.id),
                rewardId,
                rewardTitle: String(event.reward?.title ?? "Recompensa"),
                cost: Number(event.reward?.cost ?? 0),
                status,
                // Las que saltan la cola ya llegan completadas: no hay nada que gestionar.
                manageable: status === "pending" && (await TwitchModerationService.isManageableReward(rewardId))
            },
            user: {
                id: String(event.user_id),
                username: String(event.user_login ?? ""),
                displayName: String(event.user_name ?? event.user_login ?? "")
            },
            message: String(event.user_input ?? ""),
            redeemedAt: event.redeemed_at ? new Date(event.redeemed_at).getTime() : Date.now()
        });
    }

    private async notification(event: any, broadcasterId: string) {
        const description = describeNotification(event);

        if (!description || !event.message_id) return;

        const badges = await ChatBadgeService.resolveAll(Platform.Twitch, broadcasterId, event.badges ?? []).catch(() => []);

        const message: ChatMessage = {
            id: `notification:twitch:${event.message_id}`,
            platform: Platform.Twitch,
            system: true,
            user: {
                id: String(event.chatter_user_id ?? ""),
                username: String(event.chatter_user_login ?? ""),
                displayName: event.chatter_is_anonymous ? "Anónimo" : String(event.chatter_user_name ?? event.chatter_user_login ?? ""),
                color: event.color || undefined
            },
            timestamp: Date.now(),
            badges,
            event: description,
            // Mensaje que acompaña al aviso (al renovar la suscripción, un anuncio...).
            fragments: mapTwitchFragments(event.message?.fragments).filter(fragment => fragment.text?.trim() || fragment.type === "emote")
        };

        ChatHandler.message(message);
    }
}

export default new TwitchEventProcessor();
