// instrumentation.ts

import ApplicationNotifier from "@/shared/services/ApplicationNotifier";

export async function register() {
    await ApplicationNotifier.initialize();
}
