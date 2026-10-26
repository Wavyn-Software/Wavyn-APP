// server/modules/assets/AssetStorage.ts

import path from "node:path";

import type AssetType from "@/shared/models/AssetType";

import { ASSETS_PATH } from "@/server/infrastructure/path/applicationPath";

class AssetStorage {
    directory(type: AssetType) {
        return path.join(ASSETS_PATH, type);
    }
}

export default new AssetStorage();
