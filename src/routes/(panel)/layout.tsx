// src/routes/(panel)/layout.tsx

import { Outlet } from "react-router";

import ExternalLinkHandler from "@/components/Layout/ExternalLinkHandler";

export default function PanelLayout() {
    return (
        <div className="panel-root">
            <ExternalLinkHandler />
            <Outlet />
        </div>
    );
}
