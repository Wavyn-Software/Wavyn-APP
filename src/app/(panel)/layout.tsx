// src/app/(panel)/layout.tsx

import ExternalLinkHandler from "@/components/Layout/ExternalLinkHandler";

export default function PanelLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <div className="panel-root">
            <ExternalLinkHandler />
            {children}
        </div>
    );
}
