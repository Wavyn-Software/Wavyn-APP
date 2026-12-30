// src/components/Settings/ProgramIcon.tsx

import { AppWindow } from "lucide-react";
import { useState } from "react";

/** El icono de un programa o, si no se puede leer, uno genérico. */
export default function ProgramIcon({ id }: Readonly<{ id: string }>) {
    const [failed, setFailed] = useState(false);

    if (failed) return <AppWindow className="settings-programs-icon settings-programs-icon--generic" />;

    return (
        <img
            className="settings-programs-icon"
            src={`/api/programs/${id}/icon`}
            alt=""
            onError={() => setFailed(true)}
        />
    );
}
