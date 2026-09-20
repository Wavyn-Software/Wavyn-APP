// scripts/next-dev.mjs

import { spawn } from "node:child_process";

const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--port", "5180"], {
    stdio: "inherit",
    windowsHide: false
});

let shuttingDown = false;

function shutdown() {
    if (shuttingDown) {
        return;
    }

    shuttingDown = true;

    if (!next.pid) {
        process.exit(0);
        return;
    }

    try {
        process.kill(next.pid, "SIGINT");
    } catch {
        process.exit(0);
    }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

next.on("exit", (code, signal) => {
    if (shuttingDown) {
        process.exit(0);
    }

    process.exit(code ?? (signal ? 1 : 0));
});

next.on("error", () => {
    process.exit(1);
});
