export interface Alert {
    id: string;

    type: string;

    title: string;

    subtitle: string;

    message?: string;

    duration: number;
}
