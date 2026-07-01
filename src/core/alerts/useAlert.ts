"use client";

import { useEffect, useState } from "react";

import AlertStore from "./AlertStore";

import { Alert } from "./Alert";

export default function useAlert() {
    const [alert, setAlert] = useState<Alert | null>(AlertStore.get());

    useEffect(() => {
        return AlertStore.subscribe(setAlert);
    }, []);

    return alert;
}
