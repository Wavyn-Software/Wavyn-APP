"use client";

import { SkipBack } from "lucide-react";
import { useEffect, useState } from "react";
import CustomOverlayCodePanel from "@/components/CustomOverlay/CustomOverlayCodePanel";
import Loading from "@/components/Panel/Loading";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useBeRightBackSettings from "@/hooks/useBeRightBackSettings";
import useSocket from "@/core/socket/useSocket";
import { MessageType } from "@/shared/socket/MessageType";

type CodeTab = "html" | "css" | "js";

export default function EventPanel() {
    const socket = useSocket();
    const { settings, setSettings, loading, saving } = useBeRightBackSettings({
        onSaved: value => socket.send({ type: MessageType.BeRightBackSettingsUpdated, data: value })
    });
    const [customOverlay, setCustomOverlay] = useState(true);
    const [html, setHtml] = useState("");
    const [css, setCss] = useState("");
    const [js, setJs] = useState("");
    const autosaveStatus = useAutosaveStatus(saving);

    useEffect(() => {
        if (loading) return;
        setCustomOverlay(settings.customOverlay);
        setHtml(settings.html);
        setCss(settings.css);
        setJs(settings.js);
    }, [loading]);

    function saveTab(tab: CodeTab) {
        const value = { html, css, js }[tab];
        setSettings(current => ({ ...current, [tab]: value }));
    }

    if (loading) return <main className="custom-editor"><Loading message="Cargando configuración..." /></main>;

    return <CustomOverlayCodePanel
        title="Be Right Back"
        icon={SkipBack}
        customOverlay={customOverlay}
        autosaveStatus={autosaveStatus}
        html={html}
        css={css}
        js={js}
        onCustomOverlayChange={enabled => {
            setCustomOverlay(enabled);
            setSettings(current => ({ ...current, customOverlay: enabled }));
        }}
        onCodeChange={(tab, value) => ({ html: setHtml, css: setCss, js: setJs })[tab](value)}
        onSave={saveTab}
    />;
}
