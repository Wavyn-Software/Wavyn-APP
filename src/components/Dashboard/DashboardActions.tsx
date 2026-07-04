"use client";

interface Props {
    follow(user: string): void;
}

export default function DashboardActions({ follow }: Readonly<Props>) {
    return (
        <>
            <h1>Pruebas</h1>

            <button onClick={() => follow("Pepito")}>Pepito</button>

            <button onClick={() => follow("Juan")}>Juan</button>

            <button onClick={() => follow("Ana")}>Ana</button>
        </>
    );
}
