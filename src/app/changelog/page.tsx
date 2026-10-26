"use client";

import PageHeader from "@/components/Layout/PageHeader";
import ChangelogComponent from "@/components/Update/ChangelogComponent";

export default function changelogPage() {
    return (
        <main className="changelog-page">
            <PageHeader
                title="Changelog"
                subtitle="Actualización de la aplicación"
            />

            <div className="changelog-page-workspace">
                <ChangelogComponent />
            </div>
        </main>
    );
}
