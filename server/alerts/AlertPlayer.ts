export default class AlertPlayer {
    static wait(ms: number) {
        return new Promise<void>(resolve => {
            setTimeout(resolve, ms);
        });
    }
}
