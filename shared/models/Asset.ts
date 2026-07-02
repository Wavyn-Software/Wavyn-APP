export interface Asset {
    id: string;

    name: string;

    type: "image" | "audio" | "video";

    mime: string;

    path: string;

    size: number;

    created_at: number;
}
