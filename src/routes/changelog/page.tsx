import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import ChangelogComponent from "@wavyn/core/components/Update/ChangelogComponent";

import { t } from "@wavyn/core/i18n";

export default function changelogPage() {
    return (
        <main className="changelog-page">
            <PageHeader
                title="Changelog"
                subtitle={t("app.changelog.applicationUpdates")}
            />

            <div className="changelog-page-workspace">
                <ChangelogComponent />
            </div>
        </main>
    );
}
