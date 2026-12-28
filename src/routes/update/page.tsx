// src/routes/update/page.tsx

import { useState } from "react";

import UpdatePage from "@wavyn/core/components/Update/UpdatePage";
import useEvent from "@/core/events/useEvent";
import { MessageType } from "@/shared/socket/MessageType";
import { handleUpdateReloadInPage } from "@/utils/updateReload";
import packageJson from "../../../package.json";

export default function Page() {
    const [announcedVersion, setAnnouncedVersion] = useState<string | null>(null);

    useEvent(MessageType.AplicationUpdateAvailable, ({ version }: { version: string }) => setAnnouncedVersion(version));

    return (
        <UpdatePage
            app="Wavyn - APP"
            currentVersion={packageJson.version}
            announcedVersion={announcedVersion}
            // SocketProvider no recarga esta página al cerrarse la app: pasa a la de la instalación
            onInstall={handleUpdateReloadInPage}
        />
    );
}
