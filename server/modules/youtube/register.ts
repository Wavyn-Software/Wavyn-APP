// server/modules/youtube/register.ts

import ModuleManager from "@/server/core/ModuleManager";

import YouTubeModule from "./YouTubeModule";

export function registerYouTubeModule() {
    ModuleManager.register(YouTubeModule);
}
