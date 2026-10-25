// server/cache/AsyncCache.ts

/**
 * Caché de valores asíncronos por clave.
 *
 * Guarda la promesa (no solo el resultado), de modo que varias
 * peticiones simultáneas de la misma clave comparten una única carga.
 * Los resultados que no cumplen `shouldCache` y los errores se
 * descartan para volver a intentarlo en la siguiente petición.
 */
export default class AsyncCache<V> {
    private readonly entries = new Map<string, Promise<V>>();

    constructor(
        private readonly loader: (key: string) => Promise<V>,
        private readonly shouldCache: (value: V) => boolean = () => true
    ) {}

    get(key: string): Promise<V> {
        const cached = this.entries.get(key);

        if (cached) {
            return cached;
        }

        const entry = this.loader(key).then(
            value => {
                if (!this.shouldCache(value)) {
                    this.entries.delete(key);
                }

                return value;
            },
            error => {
                this.entries.delete(key);

                throw error;
            }
        );

        this.entries.set(key, entry);

        return entry;
    }
}
