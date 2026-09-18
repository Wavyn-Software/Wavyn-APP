// server/modules/assets/repositories/AssetRepository.ts

import Database from "@/server/services/Database";

import type { Asset } from "@/shared/models/Asset";

class AssetRepository {
    create(asset: Asset) {
        Database.prepare(
            `
            INSERT INTO assets(

                id,
                name,
                type,
                mime,
                path,
                size,
                created_at

            )

            VALUES(

                ?,?,?,?,?,?,?

            )
        `
        ).run(
            asset.id,

            asset.name,

            asset.type,

            asset.mime,

            asset.path,

            asset.size,

            asset.created_at
        );
    }

    all(): Asset[] {
        const assets = Database.prepare(
            `
        SELECT *
        FROM assets
        ORDER BY name
    `
        ).all() as Asset[];

        console.log("[AssetRepository] Assets:", Database.prepare("SELECT COUNT(*) AS count FROM assets").get());
        return assets;
    }

    get(id: string): Asset | null {
        const asset = Database.prepare(
            `
            SELECT *

            FROM assets

            WHERE id=?

            LIMIT 1
        `
        ).get(id) as Asset | undefined;

        return asset ?? null;
    }

    rename(
        id: string,

        name: string
    ) {
        Database.prepare(
            `
            UPDATE assets

            SET name=?

            WHERE id=?
        `
        ).run(
            name,

            id
        );
    }

    remove(id: string) {
        Database.prepare(
            `
            DELETE

            FROM assets

            WHERE id=?
        `
        ).run(id);
    }
}

export default new AssetRepository();
