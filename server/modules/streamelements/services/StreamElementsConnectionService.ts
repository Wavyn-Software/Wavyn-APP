// server/modules/streamelements/services/StreamElementsConnectionService.ts

class StreamElementsConnectionService {
    async test(jwt: string) {
        const response = await fetch("/api/streamelements/test", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                jwt
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error ?? "JWT no válido.");
        }

        return result as {
            success: true;

            user: {
                id: string;

                login: string;

                displayName: string;

                profileImageUrl: string;
            };
        };
    }

    async connect(jwt: string) {
        const response = await fetch("/api/streamelements/connect", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                jwt
            })
        });

        if (!response.ok) {
            const error = (await response.json()) as {
                error?: string;
            };

            throw new Error(error.error ?? "No se pudo conectar con StreamElements.");
        }
    }

    async disconnect() {
        const response = await fetch("/api/streamelements/disconnect", {
            method: "DELETE"
        });

        if (!response.ok) {
            const error = (await response.json()) as {
                error?: string;
            };

            throw new Error(error.error ?? "No se pudo desconectar StreamElements.");
        }
    }
}

export default new StreamElementsConnectionService();
