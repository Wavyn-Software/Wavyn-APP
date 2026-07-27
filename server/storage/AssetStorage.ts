import path from "node:path";

import type AssetType from "@/shared/models/AssetType";

class AssetStorage {
    directory(type: AssetType) {
        return path.join(
            process.cwd(),

            "storage",

            "assets",

            type
        );
    }
}

export default new AssetStorage();
