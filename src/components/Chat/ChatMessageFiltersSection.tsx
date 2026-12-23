// src/components/Chat/ChatMessageFiltersSection.tsx

import { Plus, X } from "lucide-react";
import { useState } from "react";

import { CHAT_PLATFORMS, platformColorStyle } from "@wavyn/core/lib/chat/platforms";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import { PanelField, SwitchField } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";

import type { ChatPlatformKey } from "@wavyn/core/lib/chat/fragments";

type PlatformRecord<T> = Record<ChatPlatformKey, T>;

interface Props {
    ignoreCommands: PlatformRecord<boolean>;
    ignoreUsers: PlatformRecord<string[]>;
    defaultIgnoreCommands: PlatformRecord<boolean>;
    showSharedChat: boolean;
    defaultShowSharedChat: boolean;
    onIgnoreCommandsChange: (value: PlatformRecord<boolean>) => void;
    onIgnoreUsersChange: (value: PlatformRecord<string[]>) => void;
    onShowSharedChatChange: (value: boolean) => void;
}

function IgnoredUsersEditor({ users, onChange }: Readonly<{ users: string[]; onChange: (users: string[]) => void }>) {
    const [input, setInput] = useState("");

    function add() {
        const username = input.trim();

        setInput("");

        if (!username || users.some(user => user.toLowerCase() === username.toLowerCase())) {
            return;
        }

        onChange([...users, username]);
    }

    return (
        <PanelField
            label="Usuarios ignorados"
            reset={{ value: users, defaultValue: [], onReset: () => onChange([]), label: "Vaciar usuarios ignorados" }}
        >
            <div className="panel-tags">
                <div className="panel-tags__add">
                    <input
                        className="panel-input panel-text"
                        type="text"
                        value={input}
                        placeholder="Nombre de usuario"
                        onChange={event => setInput(event.target.value)}
                        onKeyDown={event => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                add();
                            }
                        }}
                    />

                    <button
                        type="button"
                        className="panel-button panel-button--icon"
                        aria-label="Añadir usuario"
                        title="Añadir usuario"
                        onClick={add}
                    >
                        <Plus size={15} />
                    </button>
                </div>

                {users.length > 0 && (
                    <ul className="panel-tags__list">
                        {users.map(username => (
                            <li
                                key={username}
                                className="panel-tag"
                            >
                                <span>{username}</span>

                                <button
                                    type="button"
                                    aria-label={`Eliminar ${username}`}
                                    onClick={() => onChange(users.filter(user => user !== username))}
                                >
                                    <X size={12} />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </PanelField>
    );
}

export default function ChatMessageFiltersSection({
    ignoreCommands,
    ignoreUsers,
    defaultIgnoreCommands,
    showSharedChat,
    defaultShowSharedChat,
    onIgnoreCommandsChange,
    onIgnoreUsersChange,
    onShowSharedChatChange
}: Readonly<Props>) {
    return (
        <PanelSection
            title="Mensajes"
            description="Configura qué mensajes se muestran en cada plataforma. En un chat compartido, los mensajes llevan el logo de su canal."
        >
            <SwitchField
                label="Mostrar mensajes de otros canales en el chat compartido de Twitch"
                value={showSharedChat}
                defaultValue={defaultShowSharedChat}
                onChange={onShowSharedChatChange}
            />

            <div className="panel-grid panel-grid--3">
                {CHAT_PLATFORMS.map(({ key, icon, color }) => (
                    <div
                        key={key}
                        className="panel-group panel-group--platform"
                        style={platformColorStyle(color)}
                    >
                        <h3>
                            <SimpleIconComponent
                                icon={icon}
                                size={16}
                                color="currentColor"
                            />
                            {key}
                        </h3>

                        <SwitchField
                            label="Ignorar comandos"
                            value={ignoreCommands[key]}
                            defaultValue={defaultIgnoreCommands[key]}
                            onChange={value => onIgnoreCommandsChange({ ...ignoreCommands, [key]: value })}
                        />

                        <IgnoredUsersEditor
                            users={ignoreUsers[key]}
                            onChange={users => onIgnoreUsersChange({ ...ignoreUsers, [key]: users })}
                        />
                    </div>
                ))}
            </div>
        </PanelSection>
    );
}
