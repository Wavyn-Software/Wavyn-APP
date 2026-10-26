// server/modules/assets/services/AssetService.ts

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import AssetRepository from "@/server/modules/assets/repositories/AssetRepository";
import AssetStorage from "@/server/modules/assets/AssetStorage";

import type { Asset } from "@/shared/models/Asset";
import type AssetType from "@/shared/models/AssetType";

class AssetService {
    private toModel(asset: Asset): Asset {
        return {
            ...asset,

            url: `/api/assets/${asset.type}/${asset.path}`
        };
    }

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
        return AssetRepository.all().map(asset => this.toModel(asset));
    }

    get(id: string) {
        const asset = AssetRepository.get(id);

        if (!asset) {
            return null;
        }

        return this.toModel(asset);
    }

    rename(
        id: string,

        name: string
    ) {
        const asset = AssetRepository.get(id);

        if (!asset) {
            return false;
        }

        const trimmed = name.trim();

        if (!trimmed) {
            return false;
        }

        AssetRepository.rename(
            id,

            trimmed
        );

        return true;
    }

    async remove(id: string) {
        const asset = AssetRepository.get(id);

        if (!asset) {
            return false;
        }

        const filepath = path.join(
            AssetStorage.directory(asset.type),

            asset.path
        );

        try {
            await fs.unlink(filepath);
        } catch (error) {
            const nodeError = error as NodeJS.ErrnoException;

            if (nodeError.code !== "ENOENT") {
                throw error;
            }
        }

        AssetRepository.remove(id);

        return true;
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

    async upload(
        file: File,

        type: AssetType
    ) {
        const id = randomUUID();

        const extension = path.extname(file.name);

        const filename = `${id}${extension}`;

        const directory = AssetStorage.directory(type);

        await fs.mkdir(directory, {
            recursive: true
        });

        const filepath = path.join(
            directory,

            filename
        );

        const buffer = Buffer.from(await file.arrayBuffer());

        await fs.writeFile(
            filepath,

            buffer
        );

        AssetRepository.create({
            id,

            name: file.name,

            type,

            mime: file.type,

            path: filename,

            size: file.size,

            created_at: Date.now()
        });

        return id;
    }
}

export default new AssetService();
