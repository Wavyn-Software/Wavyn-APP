export interface AlertView {
    id: string;

    type: string;

    title: string;

    message: string;

    duration: number;

    sound: string | null;

    image: string | null;

    payload: unknown;
}
