"use client";

interface Props {
    title: string;

    message: string;
}

export default function Alert({
    title,

    message
}: Readonly<Props>) {
    return (
        <div className="alert">
            <h1>{title}</h1>

            <p>{message}</p>
        </div>
    );
}
