// src/core/alerts/useCurrentAlert.ts
"use client";

import { useContext } from "react";

import { AlertContext } from "./AlertContext";

export default function useCurrentAlert() {
    return useContext(AlertContext);
}
