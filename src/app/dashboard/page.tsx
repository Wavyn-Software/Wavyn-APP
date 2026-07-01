"use client";

import useSocket from "@/core/socket/useSocket";

export default function Dashboard() {
    const socket = useSocket();

    function follow(user: string) {
        socket.send({
            type: "follow",

            data: {
                user
            }
        });
    }

    return (
        <>
            <button onClick={() => follow("Pepito")}>Pepito</button>

            <button onClick={() => follow("Juan")}>Juan</button>

            <button onClick={() => follow("Ana")}>Ana</button>
        </>
    );
}
