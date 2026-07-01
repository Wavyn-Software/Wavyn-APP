"use client";

async function test() {
    const socket = new WebSocket("ws://localhost:5181");

    socket.onopen = () => {
        socket.send(
            JSON.stringify({
                type: "follow",

                data: {
                    user: "XtoManuel"
                }
            })
        );
    };
}

export default function Dashboard() {
    return <button onClick={test}>Test</button>;
}
