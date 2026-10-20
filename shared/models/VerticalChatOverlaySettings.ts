export interface VerticalChatOverlaySettings {
    authorContrastColor: string;
    badgeHeight: number;
    authorStyle: {
        fontSize: number;
        fontFamily: string;
        fontId: string;
        fontWeight: number;
    };
    messageStyle: {
        fontSize: number;
        fontFamily: string;
        fontId: string;
        fontWeight: number;
        fontColor: string;
    };
}

export const DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS: VerticalChatOverlaySettings = {
    authorContrastColor: "#000000",
    badgeHeight: 20,
    authorStyle: { fontSize: 16, fontFamily: "Inter", fontId: "inter", fontWeight: 700 },
    messageStyle: { fontSize: 15, fontFamily: "Inter", fontId: "inter", fontWeight: 400, fontColor: "#FFFFFF" }
};
