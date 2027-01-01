// src/lib/audioDuration.ts

/** Por encima de esto no se decodifica: ocuparía demasiada memoria. */
const MAX_DECODED_BYTES = 10 * 1024 * 1024;

const durations = new Map<string, Promise<number | null>>();

/** La que dice el navegador: en algunos OGG y MP3 es una estimación, y se queda corta. */
function readMetadata(url: string) {
    return new Promise<number | null>(resolve => {
        const audio = new Audio();

        audio.preload = "metadata";
        audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : null);
        audio.onerror = () => resolve(null);
        audio.src = url;
    });
}

async function readDuration(url: string) {
    try {
        const response = await fetch(url);
        const data = response.ok ? await response.arrayBuffer() : null;

        if (data && data.byteLength <= MAX_DECODED_BYTES) {
            return (await new OfflineAudioContext(1, 1, 48_000).decodeAudioData(data)).duration;
        }
    } catch {
        // No se deja leer o decodificar: queda la del navegador
    }

    return readMetadata(url);
}

/** Lo que dura de verdad un sonido, en segundos; `null` si no se puede saber. */
export function getAudioDuration(url: string) {
    let duration = durations.get(url);

    if (!duration) {
        duration = readDuration(url);
        durations.set(url, duration);
    }

    return duration;
}
