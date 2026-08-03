// shared/models/TwitchUser.ts

export interface TwitchUser {
    id: string;

    login: string;

    display_name: string;

    broadcaster_type: string;

    description: string;

    profile_image_url: string;

    offline_image_url: string;

    view_count: number;

    email?: string;

    created_at: string;
}
