// server/services/StreamElementsConnectionService.ts

class StreamElementsConnectionService {
    login() {
        window.location.href = "/api/streamelements/login";
    }

    async logout() {
        await fetch("/api/streamelements/disconnect", {
            method: "POST"
        });
    }
}

export default new StreamElementsConnectionService();
