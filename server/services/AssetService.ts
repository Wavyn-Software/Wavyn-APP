import { randomUUID } from "node:crypto";

import AssetRepository from "@/server/repositories/AssetRepository";

class AssetService {
    create(
        name: string,

        type: "image" | "audio" | "video",

        mime: string,

        path: string,

        size: number
    ) {
        AssetRepository.create({
            id: randomUUID(),

            name,

            type,

            mime,

            path,

            size,

            created_at: Date.now()
        });
    }

    all() {
        return AssetRepository.all();
    }

    get(id: string) {
        return AssetRepository.get(id);
    }

    remove(id: string) {
        AssetRepository.remove(id);
    }
}

export default new AssetService();
