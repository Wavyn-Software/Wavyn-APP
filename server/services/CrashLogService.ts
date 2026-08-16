// server/services/CrashLogService.ts

import fs from "node:fs";
import path from "node:path";

import type { Platform } from "@/shared/platform/Platform";

class CrashLogService {
    private readonly directory = path.resolve(process.cwd(), "logs");

    create(provider: string, platform: Platform, type: string, error: string, payload: unknown) {
        try {
            fs.mkdirSync(this.directory, {
                recursive: true
            });

            const now = new Date();

            const fileTimestamp = now.toISOString().replace("T", "_").replace(/:/g, "-").replace("Z", "");

            const filePath = path.join(this.directory, `crash-${fileTimestamp}.txt`);

            const content = [
                `[${now.toISOString()}]`,
                "",
                `Provider: ${provider}`,
                `Platform: ${platform}`,
                `Event type: ${type}`,
                "",
                "Error:",
                error,
                "",
                "StreamElements payload:",
                JSON.stringify(payload, null, 4),
                ""
            ].join("\n");

            fs.writeFileSync(filePath, content, "utf8");

            console.error(`[CrashLog] ${filePath}`);
        } catch (logError) {
            console.error("[CrashLog] No se pudo crear el crash log.", logError);
        }
    }
}

export default new CrashLogService();
