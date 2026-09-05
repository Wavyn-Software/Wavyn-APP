// server/modules/streamelements/services/StreamElementsChatProcessor.ts

import { Platform } from "@/shared/platform/Platform";

import KickChatProcessor from "./KickChatProcessor";
import TwitchChatProcessor from "./TwitchChatProcessor";
// import YouTubeChatProcessor from "./YouTubeChatProcessor";

class StreamElementsChatProcessor {
    process(platform: Platform, data: unknown) {
        switch (platform) {
            case Platform.Twitch:
                TwitchChatProcessor.process(data);
                break;

            case Platform.Kick:
                KickChatProcessor.process(data);
                break;

            // case Platform.YouTube:
            //     YouTubeChatProcessor.process(data);
            //     break;

            default:
                console.warn(`[StreamElementsChatProcessor] Unsupported platform: ${platform}`);
        }
    }
}

export default new StreamElementsChatProcessor();
