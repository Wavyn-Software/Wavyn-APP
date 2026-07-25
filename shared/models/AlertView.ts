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

    visual?: {
        positionX?: number;
        positionY?: number;
        scale?: number;
        fontSize?: number;
        textColor?: string;
        backgroundColor?: string;
        alignment?: "left" | "center" | "right";
        fontFamily?: string;
    };

    payload: unknown;
}
