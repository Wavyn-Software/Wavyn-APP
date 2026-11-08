// server/modules/oauth/register.ts

import ModuleManager from "@/server/core/ModuleManager";

import OAuthTokenRefreshModule from "./OAuthTokenRefreshModule";

export function registerOAuthModule() {
    ModuleManager.register(OAuthTokenRefreshModule);
}
