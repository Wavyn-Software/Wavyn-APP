export interface AlertView {
    id: string;

    type: string;

    title: string;

    message: string;

    duration: number;

    priority: number;

    enabled: boolean;

    sound: string | null;

    image: string | null;

    payload: unknown;
}
