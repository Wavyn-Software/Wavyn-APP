// src/components/StreamElements/StreamElementsConnectionModal.tsx

import { t } from "@wavyn/core/i18n";
import { Check, ExternalLink, Eye, EyeOff, Pencil, Save, Trash2, X } from "lucide-react";
import { useState } from "react";

import Modal from "@wavyn/core/components/ui/Modal";
import Loading from "@wavyn/core/components/ui/Loading";
import StableLabel from "@wavyn/core/components/ui/StableLabel";

import { useToast } from "@wavyn/core/toast/ToastContext";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import StreamElementsConnectionService from "@/services/StreamElementsConnectionService";

import type { StreamElementsChannel } from "@/shared/models/StreamElementsUser";
import { PLATFORM_LABELS, type Platform } from "@wavyn/core/shared/Platform";

import { Link } from "react-router";
import StreamElementsConfig from "@/config/streamElements";

interface Props {
    open: boolean;

    platform: Platform;

    onClose(): void;
}

export default function StreamElementsConnectionModal({ open, platform, onClose }: Readonly<Props>) {
    const { status } = useApplicationStatus();

    const { success: showSuccess, error: showError } = useToast();

    const [editing, setEditing] = useState(false);
    const [jwt, setJwt] = useState("");
    const [showJwt, setShowJwt] = useState(false);
    // Mensaje de la acción en curso (comprobar, conectar, desconectar); null = ninguna.
    const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
    const loading = loadingMessage !== null;
    const [channels, setChannels] = useState<StreamElementsChannel[]>([]);
    const [selectedChannelId, setSelectedChannelId] = useState("");

    const platformStatus = status?.streamElements[platform];
    const connected = platformStatus?.connected ?? false;
    const user = platformStatus?.user ?? null;
    const platformName = PLATFORM_LABELS[platform];

    /**
     * Vacía el formulario y muestra la vista de edición o la de cuenta.
     */
    function reset(nextEditing: boolean) {
        setEditing(nextEditing);
        setJwt("");
        setShowJwt(false);
        setChannels([]);
        setSelectedChannelId("");
    }

    // Empieza de cero al abrirse, al cambiar de plataforma y al conectar o desconectar la cuenta.
    const formKey = open ? `${platform}:${connected}` : null;
    const [shownFormKey, setShownFormKey] = useState<string | null>(null);

    if (formKey !== shownFormKey) {
        setShownFormKey(formKey);
        if (open) reset(!connected);
    }

    /**
     * Ejecuta una acción mostrando el estado de carga y los errores.
     */
    async function run(action: () => Promise<void>, message: string, errorTitle: string, fallbackMessage: string) {
        setLoadingMessage(message);

        try {
            await action();
        } catch (error) {
            showError({ title: errorTitle, message: error instanceof Error ? error.message : fallbackMessage });
        } finally {
            setLoadingMessage(null);
        }
    }

    async function connect(channelId: string) {
        await StreamElementsConnectionService.connect(platform, jwt, channelId);

        showSuccess({
            title: t("app.streamElementsConnectionModal.connectedSuccessfully"),
            message: t("app.streamElementsConnectionModal.hasBeenConnectedSuccessfully", { platform: platformName })
        });

        onClose();
    }

    function save() {
        if (!jwt.trim()) {
            return;
        }

        void run(
            async () => {
                const { channels: found } = await StreamElementsConnectionService.test(platform, jwt);

                if (!found.length) {
                    throw new Error(t("app.streamElementsConnectionModal.noChannelWasFound", { platform: platformName }));
                }

                if (found.length === 1) {
                    await connect(found[0]._id);
                    return;
                }

                setChannels(found);
                setSelectedChannelId(found[0]._id);
            },
            t("app.streamElementsConnectionModal.checkingTheJWT"),
            t("app.streamElementsConnectionModal.connectionError"),
            t("app.streamElementsConnectionModal.couldntConnectToStreamElements")
        );
    }

    function confirmChannel() {
        if (selectedChannelId) {
            void run(
                () => connect(selectedChannelId),
                t("app.streamElementsConnectionModal.connectingTheChannel"),
                t("app.streamElementsConnectionModal.connectionError"),
                t("app.streamElementsConnectionModal.couldntConnectToStreamElements")
            );
        }
    }

    function disconnect() {
        void run(
            async () => {
                await StreamElementsConnectionService.disconnect(platform);

                showSuccess({
                    title: t("app.streamElementsConnectionModal.accountDisconnected"),
                    message: t("app.streamElementsConnectionModal.hasBeenDisconnectedSuccessfully", { platform: platformName })
                });

                onClose();
            },
            t("app.streamElementsConnectionModal.disconnecting"),
            t("app.streamElementsConnectionModal.errorDisconnecting"),
            t("app.streamElementsConnectionModal.couldntDisconnectStreamElements")
        );
    }

    function cancelChannelSelection() {
        setChannels([]);
        setSelectedChannelId("");
    }

    if (!open) {
        return null;
    }

    return (
        <Modal
            open={open}
            title={t("app.streamElementsConnectionModal.connectionWith", { platform: platformName })}
            onClose={onClose}
            size="md"
        >
            <div className="streamelements-modal">
                {/* No se sabe qué viene después (lista de canales, conexión o error): Loading, no esqueleto. */}
                {loadingMessage && (
                    <div
                        className="streamelements-modal-loading"
                        role="status"
                    >
                        <Loading message={loadingMessage} />
                    </div>
                )}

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

                            <div className="streamelements-modal-badge streamelements-modal-badge--connected">
                                {t("app.streamElementsConnectionModal.connected")}
                            </div>
                        </div>

                        <p className="streamelements-modal-description">
                            {t("app.streamElements.configured", { platform: platformName })}
                        </p>

                        <div className="streamelements-modal-actions">
                            <button
                                type="button"
                                className="button button-secondary"
                                onClick={() => reset(true)}
                            >
                                <Pencil size={16} />

                                <span>{t("app.streamElementsConnectionModal.updateJWT")}</span>
                            </button>

                            <button
                                type="button"
                                className="button button-danger"
                                disabled={loading}
                                onClick={disconnect}
                            >
                                <Trash2 size={16} />

                                <span>{t("app.streamElementsConnectionModal.disconnect")}</span>
                            </button>
                        </div>
                    </>
                ) : channels.length > 1 ? (
                    <>
                        <div className="streamelements-modal-channel-header">
                            <strong>{t("app.streamElementsConnectionModal.selectAChannel")}</strong>

                            <p>{t("app.streamElements.severalChannels", { platform: platformName })}</p>
                        </div>

                        <div className="streamelements-modal-channels">
                            {channels.map(channel => (
                                <button
                                    key={channel._id}
                                    type="button"
                                    className={`streamelements-modal-channel ${
                                        selectedChannelId === channel._id ? "streamelements-modal-channel--selected" : ""
                                    }`}
                                    onClick={() => setSelectedChannelId(channel._id)}
                                >
                                    <img
                                        src={channel.avatar}
                                        alt={channel.displayName}
                                        className="streamelements-modal-channel-avatar"
                                    />

                                    <span className="streamelements-modal-channel-info">
                                        <strong>{channel.displayName}</strong>

                                        <span>@{channel.username}</span>
                                    </span>

                                    {selectedChannelId === channel._id && (
                                        <span className="streamelements-modal-channel-check">
                                            <Check size={16} />
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>

                        <div className="streamelements-modal-actions">
                            <button
                                type="button"
                                className="button button-secondary"
                                disabled={loading}
                                onClick={cancelChannelSelection}
                            >
                                <X size={16} />

                                <span>{t("app.streamElementsConnectionModal.back")}</span>
                            </button>

                            <button
                                type="button"
                                className="button button-primary"
                                disabled={loading || !selectedChannelId}
                                onClick={confirmChannel}
                            >
                                <Save size={16} />

                                <span>{t("app.streamElementsConnectionModal.connectChannel")}</span>
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="streamelements-modal-description">
                            {t("app.streamElements.enterJwt", { platform: platformName })}
                        </p>

                        <div className="streamelements-modal-field">
                            <label htmlFor="streamelements-jwt">JWT</label>

                            <div className="streamelements-modal-input">
                                <input
                                    id="streamelements-jwt"
                                    type={showJwt ? "text" : "password"}
                                    value={jwt}
                                    autoComplete="off"
                                    placeholder={t("app.streamElementsConnectionModal.pasteYourJWTHere")}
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
                                <strong>{t("app.streamElementsConnectionModal.whereDoIGetTheJWT")}</strong>

                                <Link
                                    className="streamelements-modal-link"
                                    to={StreamElementsConfig.channelsDashboard}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <span>{t("app.streamElementsConnectionModal.goToStreamElements")}</span>

                                    <ExternalLink size={14} />
                                </Link>
                            </div>

                            <p>
                                StreamElements → <code>{t("app.streamElementsConnectionModal.profilePicture")}</code> →{" "}
                                <code>{t("app.streamElementsConnectionModal.selectTheChannel")}</code> →{" "}
                                <code>{t("app.streamElementsConnectionModal.profilePicture")}</code> → <code>My Account</code> →{" "}
                                <code>{t("app.streamElementsConnectionModal.channels")}</code> → <code>JWT Token</code>
                            </p>
                        </div>

                        <div className="streamelements-modal-actions">
                            <button
                                type="button"
                                className="button button-secondary"
                                disabled={loading}
                                onClick={() => (connected ? reset(false) : onClose())}
                            >
                                <X size={16} />

                                <span>{t("common.cancel")}</span>
                            </button>

                            <button
                                type="button"
                                className="button button-primary"
                                disabled={loading || jwt.trim().length === 0}
                                onClick={save}
                            >
                                <StableLabel
                                    icon={<Save size={16} />}
                                    options={[
                                        t("app.streamElementsConnectionModal.checkJWT"),
                                        t("app.streamElementsConnectionModal.updateJWT")
                                    ]}
                                    current={connected ? 1 : 0}
                                />
                            </button>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
}
