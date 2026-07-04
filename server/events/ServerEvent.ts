export default interface ServerEvent<T = unknown> {
    type: string;

    payload: T;
}
