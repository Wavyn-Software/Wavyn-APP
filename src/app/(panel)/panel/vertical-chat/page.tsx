"use client";

import { MessageSquareMore } from "lucide-react";
import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import ChatField, { ChatColorOption, ChatFontOptions, ChatNumberOption } from "@/components/Chat/ChatField";
import Loading from "@/components/Panel/Loading";
import ResetButton from "@/components/Panel/ResetButton";
import useSocket from "@/core/socket/useSocket";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useVerticalChatSettings from "@/hooks/useVerticalChatSettings";
import { DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS } from "@/shared/models/VerticalChatOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

export default function VerticalChatPanel() {
    const { send } = useSocket();
    const { settings, setSettings, loading, saving } = useVerticalChatSettings({
        onSaved: data => send({ type: MessageType.VerticalChatSettingsUpdated, data })
    });
    const status = useAutosaveStatus(saving);

    function setAuthor(values: Partial<typeof settings.authorStyle>) {
        setSettings(current => ({ ...current, authorStyle: { ...current.authorStyle, ...values } }));
    }
    function setMessage(values: Partial<typeof settings.messageStyle>) {
        setSettings(current => ({ ...current, messageStyle: { ...current.messageStyle, ...values } }));
    }
    function changeFont(type: "author" | "message", fontId: string, fontFamily: string, weights: number[]) {
        const currentStyle = type === "author" ? settings.authorStyle : settings.messageStyle;
        const values = { fontId, fontFamily, fontWeight: weights.includes(currentStyle.fontWeight) ? currentStyle.fontWeight : weights[0] ?? 400 };
        type === "author" ? setAuthor(values) : setMessage(values);
    }

    if (loading) return <main className="vertical-chat-panel"><Loading message="Cargando configuración..." /></main>;

    return (
        <main className="vertical-chat-panel">
            <header className="vertical-chat-panel__header">
                <div><MessageSquareMore size={17} /><span>Vertical Chat</span></div>
                <AutosaveStatus status={status} />
            </header>
            <div className="vertical-chat-panel__fields">
                <ChatField title="Color de referencia">
                    <p className="vertical-chat-panel__description">Este color solo sirve para detectar nombres de autor parecidos y mostrar su color invertido. No se aplica al fondo del overlay.</p>
                    <div className="vertical-chat-panel__setting-row">
                        <ChatColorOption color={settings.authorContrastColor} onChange={authorContrastColor => setSettings(current => ({ ...current, authorContrastColor }))} />
                        <ResetButton value={settings.authorContrastColor} defaultValue={DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.authorContrastColor} onReset={() => setSettings(current => ({ ...current, authorContrastColor: DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.authorContrastColor }))} />
                    </div>
                </ChatField>
                <ChatField title="Badges">
                    <div className="vertical-chat-panel__setting-row">
                        <ChatNumberOption label="Altura de las badges" value={settings.badgeHeight} min={8} max={120} onChange={badgeHeight => setSettings(current => ({ ...current, badgeHeight }))} />
                        <ResetButton value={settings.badgeHeight} defaultValue={DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.badgeHeight} onReset={() => setSettings(current => ({ ...current, badgeHeight: DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.badgeHeight }))} />
                    </div>
                </ChatField>
                <ChatField title="Nombre del autor" headerAction={<ResetButton value={settings.authorStyle} defaultValue={DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.authorStyle} onReset={() => setSettings(current => ({ ...current, authorStyle: DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.authorStyle }))} />}>
                    <ChatFontOptions fontId={settings.authorStyle.fontId} fontFamily={settings.authorStyle.fontFamily} fontSize={settings.authorStyle.fontSize} fontWeight={settings.authorStyle.fontWeight} onFontChange={(...args) => changeFont("author", ...args)} onFontSizeChange={fontSize => setAuthor({ fontSize })} onFontWeightChange={fontWeight => setAuthor({ fontWeight })} />
                </ChatField>
                <ChatField title="Contenido del mensaje" headerAction={<ResetButton value={settings.messageStyle} defaultValue={DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.messageStyle} onReset={() => setSettings(current => ({ ...current, messageStyle: DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS.messageStyle }))} />}>
                    <ChatFontOptions fontId={settings.messageStyle.fontId} fontFamily={settings.messageStyle.fontFamily} fontSize={settings.messageStyle.fontSize} fontWeight={settings.messageStyle.fontWeight} onFontChange={(...args) => changeFont("message", ...args)} onFontSizeChange={fontSize => setMessage({ fontSize })} onFontWeightChange={fontWeight => setMessage({ fontWeight })} />
                    <ChatColorOption color={settings.messageStyle.fontColor} onChange={fontColor => setMessage({ fontColor })} />
                </ChatField>
            </div>
        </main>
    );
}
