// src/routes/(overlay)/layout.tsx

import { Outlet } from "react-router";

export default function OverlayLayout() {
    return (
        <div className="overlay-root">
            <Outlet />
        </div>
    );
}
