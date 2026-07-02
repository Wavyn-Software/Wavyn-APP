"use client";

import { AlertView } from "@/shared/models/AlertView";

interface Props {
    alert: AlertView;
}

export default function Alert({ alert }: Props) {
    return (
        <div className="alert">
            <div className="alert__icon">❤️</div>

            <div className="alert__content">
                <h2>{alert.title}</h2>

                <p>{alert.message}</p>
            </div>
        </div>
    );
}
