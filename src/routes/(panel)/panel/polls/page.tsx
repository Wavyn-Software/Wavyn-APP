// src/routes/(panel)/panel/polls/page.tsx

import { Vote } from "lucide-react";

import PollsOverlayPanel from "@/components/Polls/PollsOverlayPanel";

export default function PollsPanel() {
    return (
        <PollsOverlayPanel
            overlay="polls"
            icon={Vote}
        />
    );
}
