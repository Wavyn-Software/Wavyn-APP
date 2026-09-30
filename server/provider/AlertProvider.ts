export interface AlertProvider<T = unknown> {
    readonly provider: string;

    readonly type: string;

    priority(payload: T): number;

    build(payload: T): {
        title: string;

        message: string;
    };
}
