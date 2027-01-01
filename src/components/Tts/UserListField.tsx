// src/components/Tts/UserListField.tsx

import { Plus, X } from "lucide-react";
import { type FormEvent, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { PanelField } from "@wavyn/core/components/Panel/Fields";

const MAX_USERS = 500;
const MAX_NAME = 60;

interface Props {
    label: string;
    /** Lo que se dice sin nadie en la lista. */
    emptyText: string;
    value: readonly string[];
    onChange: (value: string[]) => void;
}

/** Una lista de usuarios por su nombre, en cualquier plataforma. Se pueden pegar varios, separados por espacios o comas. */
export default function UserListField({ label, emptyText, value, onChange }: Readonly<Props>) {
    const [text, setText] = useState("");

    const names = text
        .split(/[\s,;]+/)
        .map(name => name.replace(/^@+/, "").slice(0, MAX_NAME))
        .filter(Boolean);

    function add(event: FormEvent) {
        event.preventDefault();

        const list = [...value];
        for (const name of names) {
            if (!list.some(known => known.toLowerCase() === name.toLowerCase())) list.push(name);
        }

        onChange(list.slice(0, MAX_USERS));
        setText("");
    }

    return (
        <PanelField label={label}>
            <form
                className="user-list__add"
                onSubmit={add}
            >
                <input
                    className="panel-input panel-text"
                    type="text"
                    value={text}
                    placeholder={t("app.tts.userPlaceholder")}
                    aria-label={label}
                    onChange={event => setText(event.target.value)}
                />
                <button
                    type="submit"
                    className="panel-button"
                    disabled={names.length === 0}
                >
                    <Plus size={13} />
                    {t("app.tts.addUser")}
                </button>
            </form>

            {value.length === 0 ? (
                <small className="panel-field__description">{emptyText}</small>
            ) : (
                <ul className="user-list">
                    {value.map(name => (
                        <li key={name}>
                            <span>{name}</span>
                            <button
                                type="button"
                                aria-label={t("app.tts.removeUser", { name })}
                                title={t("app.tts.removeUser", { name })}
                                onClick={() => onChange(value.filter(known => known !== name))}
                            >
                                <X size={13} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </PanelField>
    );
}
