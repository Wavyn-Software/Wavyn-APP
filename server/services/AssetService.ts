import { randomUUID } from "node:crypto";

import AssetRepository from "@/server/repositories/AssetRepository";
import AssetType from "@/shared/models/AssetType";
import AssetStorage from "@/server/storage/AssetStorage";
import path from "node:path";

class AssetService {
    create(
        name: string,

        type: AssetType,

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

    createFromUpload(
        name: string,

        type: AssetType,

        mime: string,

        filename: string,

        size: number
    ) {
        this.create(
            name,

            type,

            mime,

            path.join(
                AssetStorage.directory(type),

                filename
            ),

            size
        );
    }
}

export default new AssetService();
