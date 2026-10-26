// src/lib/sleep.ts

export const sleep = (ms = 1000) => new Promise<void>(resolve => setTimeout(resolve, ms));
