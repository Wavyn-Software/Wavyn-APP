// src/components/StreamElements/StreamElementsConnectionModal.tsx

"use client";

import { ExternalLink, Eye, EyeOff, Pencil, Save, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

import Modal from "@/components/Modal/Modal";

import { useToast } from "@/contexts/ToastContext";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import StreamElementsConnectionService from "@/services/StreamElementsConnectionService";

import { Platform } from "@/shared/platform/Platform";
import Link from "next/link";

interface Props {
    open: boolean;

    platform: Platform;

    onClose(): void;
}

const platformNames: Record<Platform, string> = {
    [Platform.Twitch]: "Twitch",
    [Platform.Kick]: "Kick",
    [Platform.YouTube]: "YouTube"
};

export default function StreamElementsConnectionModal({ open, platform, onClose }: Readonly<Props>) {
    const { status } = useApplicationStatus();

    const { success: showSuccess, error: showError } = useToast();

    const [editing, setEditing] = useState(false);

    const [jwt, setJwt] = useState("");

    const [showJwt, setShowJwt] = useState(false);

    const [loading, setLoading] = useState(false);

    const platformStatus = status?.streamElements[platform];

    const connected = platformStatus?.connected ?? false;

    const user = platformStatus?.user ?? null;

    const platformName = platformNames[platform];

    useEffect(() => {
        if (!open) {
            return;
        }

        setEditing(!connected);

        setJwt("");

        setShowJwt(false);
    }, [open, connected, platform]);

    async function save() {
        if (!jwt.trim()) {
            return;
        }

        setLoading(true);

        try {
            await StreamElementsConnectionService.connect(platform, jwt);

            showSuccess({
                title: "Conexión exitosa",
                message: `${platformName} se ha conectado correctamente.`
            });

            onClose();
        } catch (error) {
            showError({
                title: "Error de conexión",
                message: error instanceof Error ? error.message : "No se pudo conectar con StreamElements."
            });
        } finally {
            setLoading(false);
        }
    }

    async function disconnect() {
        setLoading(true);

        try {
            await StreamElementsConnectionService.disconnect(platform);

            showSuccess({
                title: "Cuenta desconectada",
                message: `${platformName} se ha desconectado correctamente.`
            });

            onClose();
        } catch (error) {
            showError({
                title: "Error al desconectar",
                message: error instanceof Error ? error.message : "No se pudo desconectar StreamElements."
            });
        } finally {
            setLoading(false);
        }
    }

    if (!open) {
        return null;
    }

    return (
        <Modal
            open={open}
            title={`Conexión con ${platformName}`}
            onClose={onClose}
            size="md"
        >
            <div className="streamelements-modal">
                {!editing && user ? (
                    <>
                        <div className="streamelements-modal-account">
                            <img
                                className="streamelements-modal-avatar"
                                src={user.profileImageUrl}
                                alt={user.displayName}
                            />

                            <div className="streamelements-modal-account-info">
                                <strong>{user.displayName}</strong>

                                <span>@{user.login}</span>
                            </div>

                            <div className="streamelements-modal-badge streamelements-modal-badge--connected">Conectado</div>
                        </div>

                        <p className="streamelements-modal-description">
                            {platformName} está configurado correctamente. Puedes actualizar el JWT o desconectar la cuenta.
                        </p>

                        <div className="streamelements-modal-actions">
                            <button
                                type="button"
                                className="button button-secondary"
                                onClick={() => {
                                    setEditing(true);

                                    setJwt("");

                                    setShowJwt(false);
                                }}
                            >
                                <Pencil size={16} />

                                <span>Actualizar JWT</span>
                            </button>

                            <button
                                type="button"
                                className="button button-danger"
                                disabled={loading}
                                onClick={() => void disconnect()}
                            >
                                <Trash2 size={16} />

                                <span>Desconectar</span>
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="streamelements-modal-description">
                            Introduce el JWT de StreamElements para conectar {platformName}.
                        </p>

                        <div className="streamelements-modal-field">
                            <label htmlFor="streamelements-jwt">JWT</label>

                            <div className="streamelements-modal-input">
                                <input
                                    id="streamelements-jwt"
                                    type={showJwt ? "text" : "password"}
                                    value={jwt}
                                    autoComplete="off"
                                    placeholder="Pega aquí tu JWT..."
                                    onChange={event => setJwt(event.target.value)}
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowJwt(value => !value)}
                                >
                                    {showJwt ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <div className="streamelements-modal-help">
                            <div className="streamelements-modal-help-header">
                                <strong>¿Dónde obtengo el JWT?</strong>

                                <Link
                                    className="streamelements-modal-link"
                                    href="https://streamelements.com/dashboard/account/channels"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <span>Ir a StreamElements</span>

                                    <ExternalLink size={14} />
                                </Link>
                            </div>

                            <p>
                                StreamElements → <code>Imagen de Perfil</code> → <code>Seleccionar el canal</code> →{" "}
                                <code>Imagen de Perfil</code> → <code>My Account</code> → <code>Canales</code> →{" "}
                                <code>JWT Token</code>
                            </p>
                        </div>

                        <div className="streamelements-modal-actions">
                            <button
                                type="button"
                                className="button button-secondary"
                                disabled={loading}
                                onClick={() => {
                                    if (connected) {
                                        setEditing(false);

                                        setJwt("");

                                        setShowJwt(false);
                                    } else {
                                        onClose();
                                    }
                                }}
                            >
                                <X size={16} />

                                <span>Cancelar</span>
                            </button>

                            <button
                                type="button"
                                className="button button-primary"
                                disabled={loading || jwt.trim().length === 0}
                                onClick={() => void save()}
                            >
                                <Save size={16} />

                                <span>{connected ? "Actualizar JWT" : "Conectar"}</span>
                            </button>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
}
