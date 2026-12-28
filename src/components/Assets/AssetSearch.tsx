// src/components/Assets/AssetSearch.tsx

import { t } from "@wavyn/core/i18n";
interface Props {
    value: string;

    onChange(value: string): void;
}

export default function AssetSearch({ value, onChange }: Readonly<Props>) {
    return (
        <div className="asset-search">
            <input
                className="asset-search-input"
                type="search"
                placeholder={t("app.assetSearch.searchFiles")}
                value={value}
                onChange={event => onChange(event.target.value)}
            />
        </div>
    );
}
