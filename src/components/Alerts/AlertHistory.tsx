// src/components/Alerts/AlertHistory.tsx

"use client";

import { type ChangeEvent, type KeyboardEvent, useEffect, useState } from "react";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, History } from "lucide-react";

import type { Alert } from "@/shared/models/Alert";

import NumberInput from "@/components/Panel/NumberInput";
import AlertCard from "./AlertCard";

interface Props {
    alerts: Alert[];

    page: number;

    total: number;

    totalPages: number;

    onPageChange(page: number): void;

    onReplay(alert: Alert): void;
}

export default function AlertHistory({ alerts, page, total, totalPages, onPageChange, onReplay }: Readonly<Props>) {
    const [pageInput, setPageInput] = useState(String(page));

    useEffect(() => {
        setPageInput(String(page));
    }, [page]);

    function goToPage(value: number) {
        const target = Math.min(
            Math.max(1, value),

            totalPages
        );

        onPageChange(target);
    }

    function handleInput(event: ChangeEvent<HTMLInputElement>) {
        setPageInput(event.target.value);
    }

    function submitPage() {
        const value = Number(pageInput);

        if (!Number.isFinite(value)) {
            setPageInput(String(page));

            return;
        }

        goToPage(Math.floor(value));
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Enter") {
            submitPage();
        }
    }

    function renderPagination() {
        return (
            <div className="alert-pagination">
                <div className="alert-pagination-navigation">
                    <button
                        type="button"
                        title="Primera página"
                        aria-label="Primera página"
                        disabled={page <= 1}
                        onClick={() => goToPage(1)}
                    >
                        <ChevronsLeft size={15} />
                    </button>

                    <button
                        type="button"
                        title="Página anterior"
                        aria-label="Página anterior"
                        disabled={page <= 1}
                        onClick={() => goToPage(page - 1)}
                    >
                        <ChevronLeft size={15} />
                    </button>
                </div>

                <div className="alert-pagination-page">
                    <NumberInput
                        min={1}
                        max={totalPages}
                        value={pageInput}
                        aria-label="Número de página"
                        onChange={handleInput}
                        onBlur={submitPage}
                        onKeyDown={handleKeyDown}
                    />

                    <span>/ {totalPages}</span>
                </div>

                <div className="alert-pagination-navigation">
                    <button
                        type="button"
                        title="Página siguiente"
                        aria-label="Página siguiente"
                        disabled={page >= totalPages}
                        onClick={() => goToPage(page + 1)}
                    >
                        <ChevronRight size={15} />
                    </button>

                    <button
                        type="button"
                        title="Última página"
                        aria-label="Última página"
                        disabled={page >= totalPages}
                        onClick={() => goToPage(totalPages)}
                    >
                        <ChevronsRight size={15} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="alert-history">
            <div className="alert-list-header">
                <div className="alert-list-title">
                    <History size={17} />

                    <h2>Historial</h2>
                </div>

                <span className="alert-list-count">{total}</span>
            </div>

            {alerts.length > 0 && renderPagination()}

            {alerts.length === 0 ? (
                <div className="alert-list-empty">
                    <History size={24} />

                    <span>Todavía no hay alertas en el historial.</span>
                </div>
            ) : (
                <div className="alert-list">
                    {alerts.map(alert => (
                        <AlertCard
                            key={alert.id}
                            alert={alert}
                            onReplay={onReplay}
                        />
                    ))}
                </div>
            )}

            {alerts.length > 0 && renderPagination()}
        </div>
    );
}
