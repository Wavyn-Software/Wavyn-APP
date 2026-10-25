// src/components/MultiChat/ModerationModals.tsx

"use client";

import { X } from "lucide-react";
import { useState } from "react";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { PLATFORM_LABELS } from "@/shared/platform/Platform";

const TIMEOUT_OPTIONS = [
    { label: "1s", seconds: 1 },
    { label: "30s", seconds: 30 },
    { label: "1m", seconds: 60 },
    { label: "10m", seconds: 600 },
    { label: "30m", seconds: 1800 },
    { label: "1h", seconds: 3600 },
    { label: "4h", seconds: 14400 },
    { label: "12h", seconds: 43200 },
    { label: "1d", seconds: 86400 },
    { label: "7d", seconds: 604800 },
    { label: "14d", seconds: 1209600 }
];

interface ModalShellProps {
    variant: "ban-modal" | "warn-modal" | "timeout-modal";
    title: string;
    message: ChatMessage;
    loading: boolean;
    onClose: () => void;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

function ModalShell({ variant, title, message, loading, onClose, children, footer }: Readonly<ModalShellProps>) {
    const titleId = `${variant}-title`;

    return (
        <div
            className={variant}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onMouseDown={event => {
                if (event.target === event.currentTarget && !loading) {
                    onClose();
                }
            }}
        >
            <div className={`${variant}__content`}>
                <header className={`${variant}__header`}>
                    <div>
                        <span>Moderación de {PLATFORM_LABELS[message.platform] ?? message.platform}</span>
                        <h2 id={titleId}>{title}</h2>
                    </div>

                    <button
                        type="button"
                        aria-label="Cerrar"
                        onClick={onClose}
                        disabled={loading}
                    >
                        <X size={18} />
                    </button>
                </header>

                <div className={`${variant}__body`}>{children}</div>

                <footer className={`${variant}__footer`}>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                    >
                        Cancelar
                    </button>

                    {footer}
                </footer>
            </div>
        </div>
    );
}

interface ReasonModalProps {
    kind: "ban" | "warn";
    message: ChatMessage;
    loading: boolean;
    onClose: () => void;
    onConfirm: (reason: string) => void;
}

const REASON_TEXTS = {
    ban: {
        variant: "ban-modal",
        title: "Banear usuario",
        intro: "Vas a banear permanentemente a",
        label: "Razón del baneo",
        placeholder: "Explica por qué se banea al usuario...",
        hint: "El usuario permanecerá baneado hasta que sea desbaneado.",
        confirm: "Confirmar baneo",
        loading: "Baneando...",
        required: false
    },
    warn: {
        variant: "warn-modal",
        title: "Advertir usuario",
        intro: "Vas a advertir a",
        label: "Razón de la advertencia",
        placeholder: "Explica por qué se advierte al usuario...",
        hint: "El usuario permanecerá advertido hasta que sea desadvertido.",
        confirm: "Confirmar advertencia",
        loading: "Advirtiendo...",
        required: true
    }
} as const;

/**
 * Modal con motivo para banear o advertir a un usuario.
 */
export function ReasonModal({ kind, message, loading, onClose, onConfirm }: Readonly<ReasonModalProps>) {
    const [reason, setReason] = useState("");

    const texts = REASON_TEXTS[kind];
    const inputId = `${kind}-reason`;

    return (
        <ModalShell
            variant={texts.variant}
            title={texts.title}
            message={message}
            loading={loading}
            onClose={onClose}
            footer={
                <button
                    type="button"
                    className={`${texts.variant}__confirm`}
                    onClick={() => onConfirm(reason.trim())}
                    disabled={loading || (texts.required && !reason.trim())}
                >
                    {loading ? texts.loading : texts.confirm}
                </button>
            }
        >
            <p>
                {texts.intro} <strong>{message.user.displayName}</strong>.
            </p>

            <label htmlFor={inputId}>{texts.label}</label>

            <textarea
                id={inputId}
                value={reason}
                onChange={event => setReason(event.target.value)}
                placeholder={texts.placeholder}
                maxLength={500}
                rows={4}
                disabled={loading}
                autoFocus
            />

            <span className={`${texts.variant}__hint`}>{texts.hint}</span>
        </ModalShell>
    );
}

interface TimeoutModalProps {
    message: ChatMessage;
    loading: boolean;
    onClose: () => void;
    onConfirm: (seconds: number) => void;
}

export function TimeoutModal({ message, loading, onClose, onConfirm }: Readonly<TimeoutModalProps>) {
    return (
        <ModalShell
            variant="timeout-modal"
            title="Timeout"
            message={message}
            loading={loading}
            onClose={onClose}
        >
            <div
                className={`timeout-modal__options ${loading ? "timeout-modal__options--loading" : ""}`}
                aria-hidden={loading}
            >
                {TIMEOUT_OPTIONS.map(option => (
                    <button
                        key={option.seconds}
                        type="button"
                        className="timeout-modal__option"
                        disabled={loading}
                        onClick={() => onConfirm(option.seconds)}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            {loading && (
                <div
                    className="timeout-modal__loading-overlay"
                    role="status"
                    aria-live="polite"
                    aria-label="Aplicando timeout"
                >
                    <span className="timeout-modal__spinner" />
                </div>
            )}
        </ModalShell>
    );
}
