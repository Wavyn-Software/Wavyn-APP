// shared/code/widgetModerationCode.ts

export type WidgetModerationPlatform = "twitch" | "kick";
// | "youtube";

export const WidgetModerationCode: Record<WidgetModerationPlatform, string> = {
    twitch: `const MODERATION_CHANNEL = "streamelements:moderation";

let broadcast = null;
let platform = "twitch";

const ws = new WebSocket(
    "wss://redis.xtomanuel.dev/?mode=pub"
);

ws.addEventListener("open", () => {
    console.log("[Redis] Conectado al proxy");
});

ws.addEventListener("close", event => {
    console.log(
        "[Redis] Desconectado",
        event.code,
        event.reason
    );
});

ws.addEventListener("error", error => {
    console.error("[Redis] Error", error);
});

// ─────────────────────────────────────────────
// Datos del canal de StreamElements
// ─────────────────────────────────────────────

window.addEventListener("onWidgetLoad", function (obj) {

    const channel = obj.detail.channel;

    broadcast = channel.username;
});

// ─────────────────────────────────────────────
// Moderación
// ─────────────────────────────────────────────

window.addEventListener("onEventReceived", function (obj) {

    const listener = obj.detail.listener;
    const event = obj.detail.event;

    if (
        listener !== "delete-message" &&
        listener !== "delete-messages"
    ) {
        return;
    }

    console.log("[StreamElements Moderation]", {
        listener,
        event
    });

    if (!broadcast || !platform) {
        console.warn(
            "[StreamElements Moderation] Datos del canal todavía no disponibles"
        );
        return;
    }

    let message;

    if (listener === "delete-message") {

        message = {
            type: "delete-message",
            messageId: event.msgId,
            broadcast,
            platform
        };

    }

    if (listener === "delete-messages") {

        message = {
            type: "delete-messages",
            userId: event.userId,
            broadcast,
            platform
        };

    }

    if (!message) {
        return;
    }

    const send = () => {

        ws.send(
            JSON.stringify({
                channel: MODERATION_CHANNEL,
                message: JSON.stringify(message)
            })
        );

        console.log(
            "[Redis] Moderation enviada:",
            message
        );
    };

    if (ws.readyState === WebSocket.OPEN) {
        send();
    } else {
        console.warn(
            "[Redis] WS todavía no está conectado"
        );
    }
});`,

    kick: `const MODERATION_CHANNEL = "streamelements:moderation";

let broadcast = null;
let platform = "kick";

const ws = new WebSocket(
    "wss://redis.xtomanuel.dev/?mode=pub"
);

ws.addEventListener("open", () => {
    console.log("[Redis] Conectado al proxy");
});

ws.addEventListener("close", event => {
    console.log(
        "[Redis] Desconectado",
        event.code,
        event.reason
    );
});

ws.addEventListener("error", error => {
    console.error("[Redis] Error", error);
});

// ─────────────────────────────────────────────
// Datos del canal de StreamElements
// ─────────────────────────────────────────────

window.addEventListener("onWidgetLoad", function (obj) {

    const channel = obj.detail.channel;

    broadcast = channel.username;
});

// ─────────────────────────────────────────────
// Moderación
// ─────────────────────────────────────────────

window.addEventListener("onEventReceived", function (obj) {

    const listener = obj.detail.listener;
    const event = obj.detail.event;

    if (
        listener !== "delete-message" &&
        listener !== "delete-messages"
    ) {
        return;
    }

    console.log("[StreamElements Moderation]", {
        listener,
        event
    });

    if (!broadcast || !platform) {
        console.warn(
            "[StreamElements Moderation] Datos del canal todavía no disponibles"
        );
        return;
    }

    let message;

    if (listener === "delete-message") {

        message = {
            type: "delete-message",
            messageId: event.msgId,
            broadcast,
            platform
        };

    }

    if (listener === "delete-messages") {

        message = {
            type: "delete-messages",
            userId: event.userId,
            broadcast,
            platform
        };

    }

    if (!message) {
        return;
    }

    const send = () => {

        ws.send(
            JSON.stringify({
                channel: MODERATION_CHANNEL,
                message: JSON.stringify(message)
            })
        );

        console.log(
            "[Redis] Moderation enviada:",
            message
        );
    };

    if (ws.readyState === WebSocket.OPEN) {
        send();
    } else {
        console.warn(
            "[Redis] WS todavía no está conectado"
        );
    }
});`

    //     youtube: `const MODERATION_CHANNEL = "streamelements:moderation";

    // let broadcast = null;
    // let platform = "youtube";

    // const ws = new WebSocket(
    //     "wss://redis.xtomanuel.dev/?mode=pub"
    // );

    // ws.addEventListener("open", () => {
    //     console.log("[Redis] Conectado al proxy");
    // });

    // ws.addEventListener("close", event => {
    //     console.log(
    //         "[Redis] Desconectado",
    //         event.code,
    //         event.reason
    //     );
    // });

    // ws.addEventListener("error", error => {
    //     console.error("[Redis] Error", error);
    // });

    // // ─────────────────────────────────────────────
    // // Datos del canal de StreamElements
    // // ─────────────────────────────────────────────

    // window.addEventListener("onWidgetLoad", function (obj) {

    //     const channel = obj.detail.channel;

    //     broadcast = channel.username;
    // });

    // // ─────────────────────────────────────────────
    // // Moderación
    // // ─────────────────────────────────────────────

    // window.addEventListener("onEventReceived", function (obj) {

    //     const listener = obj.detail.listener;
    //     const event = obj.detail.event;

    //     if (
    //         listener !== "delete-message" &&
    //         listener !== "delete-messages"
    //     ) {
    //         return;
    //     }

    //     console.log("[StreamElements Moderation]", {
    //         listener,
    //         event
    //     });

    //     if (!broadcast || !platform) {
    //         console.warn(
    //             "[StreamElements Moderation] Datos del canal todavía no disponibles"
    //         );
    //         return;
    //     }

    //     let message;

    //     if (listener === "delete-message") {

    //         message = {
    //             type: "delete-message",
    //             messageId: event.msgId,
    //             broadcast,
    //             platform
    //         };

    //     }

    //     if (listener === "delete-messages") {

    //         message = {
    //             type: "delete-messages",
    //             userId: event.userId,
    //             broadcast,
    //             platform
    //         };

    //     }

    //     if (!message) {
    //         return;
    //     }

    //     const send = () => {

    //         ws.send(
    //             JSON.stringify({
    //                 channel: MODERATION_CHANNEL,
    //                 message: JSON.stringify(message)
    //             })
    //         );

    //         console.log(
    //             "[Redis] Moderation enviada:",
    //             message
    //         );
    //     };

    //     if (ws.readyState === WebSocket.OPEN) {
    //         send();
    //     } else {
    //         console.warn(
    //             "[Redis] WS todavía no está conectado"
    //         );
    //     }
    // });`
};
