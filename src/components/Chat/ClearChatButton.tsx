// src/components/Chat/ClearChatButton.tsx

import { Broom } from "lucide-react";

import { useToast } from "@wavyn/core/toast/ToastContext";

import { t } from "@wavyn/core/i18n";

export default function ClearChatButton({ onClear }: Readonly<{ onClear: () => void }>) {
    const { success } = useToast();

    function clear() {
        onClear();

        success({
            title: t("app.clearChatButton.chatCleared"),
            message: t("app.clearChatButton.theMessagesHaveBeenRemovedFrom"),
            duration: 3000
        });
    }

    return (
        <button
            type="button"
            className="panel-danger-action"
            onClick={clear}
        >
            <Broom size={16} />

            <span className="panel-danger-action__text">
                <strong>{t("app.clearChatButton.clearChat")}</strong>
                <small>{t("app.clearChatButton.thisDoesntDeleteTheMessagesFrom")}</small>
            </span>
        </button>
    );
}
