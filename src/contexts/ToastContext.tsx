// src/contexts/ToastContext.tsx

"use client";

import { type ReactNode, createContext, useCallback, useContext, useMemo, useState } from "react";

import ToastContainer from "@/components/Toast/ToastContainer";

import type { ToastData, ToastType } from "@/components/Toast/Toast";

interface ToastOptions {
    title: string;

    message?: string;

    duration?: number;
}

interface ToastContextValue {
    showToast(type: ToastType, options: ToastOptions): void;

    success(options: ToastOptions): void;

    error(options: ToastOptions): void;

    warning(options: ToastOptions): void;

    info(options: ToastOptions): void;

    dismiss(id: string): void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

interface Props {
    children: ReactNode;
}

export function ToastProvider({ children }: Readonly<Props>) {
    const [toasts, setToasts] = useState<ToastData[]>([]);

    const dismiss = useCallback((id: string) => {
        setToasts(current => current.filter(toast => toast.id !== id));
    }, []);

    const showToast = useCallback(
        (type: ToastType, options: ToastOptions) => {
            const id = crypto.randomUUID();

            const duration = options.duration ?? 5000;

            setToasts(current => [
                ...current,
                {
                    id,
                    type,
                    title: options.title,
                    message: options.message,
                    duration
                }
            ]);

            if (duration > 0) {
                window.setTimeout(() => {
                    dismiss(id);
                }, duration);
            }
        },
        [dismiss]
    );

    const success = useCallback(
        (options: ToastOptions) => {
            showToast("success", options);
        },
        [showToast]
    );

    const error = useCallback(
        (options: ToastOptions) => {
            showToast("error", options);
        },
        [showToast]
    );

    const warning = useCallback(
        (options: ToastOptions) => {
            showToast("warning", options);
        },
        [showToast]
    );

    const info = useCallback(
        (options: ToastOptions) => {
            showToast("info", options);
        },
        [showToast]
    );

    const value = useMemo<ToastContextValue>(
        () => ({
            showToast,
            success,
            error,
            warning,
            info,
            dismiss
        }),
        [showToast, success, error, warning, info, dismiss]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}

            <ToastContainer
                toasts={toasts}
                onClose={dismiss}
            />
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error("useToast debe utilizarse dentro de un ToastProvider.");
    }

    return context;
}
