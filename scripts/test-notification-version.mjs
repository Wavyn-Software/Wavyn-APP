// scripts/dist-new-version.mjs

import "dotenv/config";
import path from "node:path";
import WebSocket from "ws";

const redisWsUrl = process.env.REDIS_WS_URL;
const redisToken = process.env.REDIS_TOKEN;

const version = process.argv[2];

const installerPath = path.resolve("release", `Wavyn - APP Setup ${version}.exe`);

async function publishUpdate() {
    const fileName = path.basename(installerPath);

    const message = JSON.stringify({
        channel: "wavyn-app:update",
        message: JSON.stringify({
            type: "update.available",
            fileName,
            version: version,
            timestamp: Date.now()
        })
    });

    await new Promise((resolve, reject) => {
        const ws = new WebSocket(`${redisWsUrl}/?mode=pub&token=${encodeURIComponent(redisToken)}`);

        ws.once("open", () => {
            ws.send(message, error => {
                if (error) {
                    reject(error);
                    return;
                }

                console.log("📡 Actualización publicada en Redis.");
                ws.close();
                resolve();
            });
        });

        ws.once("error", reject);
    });
}

async function main() {
    console.log(`🚀 Publicando Wavyn-APP v${version}...`);

    await publishUpdate();

    console.log(`🎉 Wavyn-APP v${version} publicada correctamente.`);
}

await main();
