// server/modules/twitch/services/TwitchConnectionService.ts

class TwitchConnectionService {
    login() {
        window.location.href = "/api/twitch/login";
    }

    async logout() {
        await fetch("/api/twitch/logout", {
            method: "POST"
        });
    }
}

export default new TwitchConnectionService();
