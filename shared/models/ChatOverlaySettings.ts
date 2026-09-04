// shared/models/ChatOverlaySettings.ts

import type { EventAlignment } from "./EventOverlaySettings";

export interface AuthorChatTextStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    align: EventAlignment;
}

export interface ChatTextStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
    align: EventAlignment;
}

export interface ChatOverlaySettings {
    visible: boolean;
    messageDuration: number;
    messageGap: number;
    authorStyle: AuthorChatTextStyle;
    messageStyle: ChatTextStyle;
}

export const DEFAULT_CHAT_OVERLAY_SETTINGS: ChatOverlaySettings = {
    visible: true,

    messageDuration: 10,

    messageGap: 10,

    authorStyle: {
        fontId: "",
        fontFamily: "Arial",
        fontSize: 24,
        fontWeight: 700,
        align: "left"
    },

    messageStyle: {
        fontId: "",
        fontFamily: "Arial",
        fontSize: 24,
        fontWeight: 400,
        color: "#ffffff",
        align: "left"
    }
};
