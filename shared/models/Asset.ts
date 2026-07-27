import type AssetType from "./AssetType";

export interface Asset {
    id: string;

    name: string;

    type: AssetType;

    mime: string;

    path: string;

    size: number;

    created_at: number;

    url?: string;
}
