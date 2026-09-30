// shared/models/StreamElementsUser.ts

export interface StreamElementsChannel {
    _id: string;

    provider: string;

    username: string;

    displayName: string;

    avatar: string;

    role: string;

    authorized: boolean;

    broadcasterType: string;
}

export interface StreamElementsUser {
    _id: string;

    username: string;

    avatar: string;

    primaryChannel: string;

    channels: StreamElementsChannel[];
}
