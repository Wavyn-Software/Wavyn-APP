"use client";

import { House } from "lucide-react";
import Link from "next/link";
import ChangelogComponent from "@/components/Update/ChangelogComponent";

export default function changelogPage() {
    return (
        <main className="changelog-page">
            <header className="changelog-page-header">
                <div className="changelog-page-header-left">
                    <Link
                        href="/"
                        className="changelog-page-header-home"
                    >
                        <House size={16} />
                        Inicio
                    </Link>

                    <div>
                        <h1 className="changelog-page-title">Changelog</h1>

                        <p className="changelog-page-subtitle">Actualización de la aplicación</p>
                    </div>
                </div>
            </header>

            <div className="changelog-page-workspace">
                <ChangelogComponent />
            </div>
        </main>
    );
}
