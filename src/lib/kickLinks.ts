// src/lib/kickLinks.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

/** El slug del canal de Kick (el de sus URL): el nombre de la cuenta en minúsculas y con guiones en vez de `_`. */
export function kickSlug(status: ApplicationStatus | null | undefined): string | null {
    const kick = status?.streamElements.kick;
    const login = kick?.connected ? kick.user?.login : null;

    return login ? login.toLowerCase().replaceAll("_", "-") : null;
}

/** El chat emergente de Kick: lo que su API no deja hacer desde otra app se hace allí. */
export function kickPopoutChat(slug: string | null): string | null {
    return slug ? `https://kick.com/popout/${encodeURIComponent(slug)}/chat` : null;
}
