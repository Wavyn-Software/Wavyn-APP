// src/components/Chat/SourceBadge.tsx

import useImageColor from "@wavyn/core/hooks/useImageColor";
import { getPlatformColor } from "@wavyn/core/lib/chat/platforms";

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";

interface Props {
    message: ChatMessage;
    /** La clase y la altura de las demás insignias del overlay. */
    className?: string;
    height: number;
}

/** El logo del canal del que viene el mensaje durante un chat compartido de Twitch, con el borde de su color. */
export default function SourceBadge({ message: { platform, source }, className = "", height }: Readonly<Props>) {
    const url = source?.profileImageUrl;
    const color = useImageColor(url, getPlatformColor(platform));

    if (!url) return null;

    return (
        <img
            src={url}
            alt={source.displayName}
            className={`chat-source-badge ${className}`}
            style={{ height, borderColor: color }}
        />
    );
}
