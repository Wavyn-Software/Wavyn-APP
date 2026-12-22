// src/routes/(panel)/panel/predictions/page.tsx

import { Trophy } from "lucide-react";

import PollsOverlayPanel from "@/components/Polls/PollsOverlayPanel";

export default function PredictionsPanel() {
    return (
        <PollsOverlayPanel
            overlay="predictions"
            icon={Trophy}
        />
    );
}
