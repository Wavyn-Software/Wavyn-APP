// src/components/Alerts/QueuePanel.tsx

import type { Alert } from "@/shared/models/Alert";
import type { QueueState } from "@/shared/models/QueueState";

interface Props {
    queue: QueueState;
    pending: Alert[];
    playing: Alert | null;
    onToggleQueue: () => void;
    onEnqueueDemo: () => void;
}

export default function QueuePanel({ queue, pending, playing, onToggleQueue, onEnqueueDemo }: Readonly<Props>) {
    return (
        <section style={{ marginTop: 24, padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
            <h2>Cola de alertas</h2>

            <p>
                Estado: <strong>{queue.paused ? "Pausada" : "Activa"}</strong>
            </p>

            <p>
                Reproduciendo ahora: <strong>{playing ? playing.type : "Ninguna"}</strong>
            </p>

            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                    type="button"
                    onClick={onToggleQueue}
                >
                    {queue.paused ? "Reanudar cola" : "Pausar cola"}
                </button>

                <button
                    type="button"
                    onClick={onEnqueueDemo}
                >
                    Encolar demo
                </button>
            </div>

            <div style={{ marginTop: 12 }}>
                <strong>Siguientes</strong>

                {pending.length === 0 ? (
                    <p>No hay alertas pendientes.</p>
                ) : (
                    <ul>
                        {pending.slice(0, 5).map(alert => (
                            <li key={alert.id}>
                                {alert.type} · {alert.provider}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
