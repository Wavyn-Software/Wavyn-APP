// config/kick.ts

const KickConfig = {
    /** API pública de Kick: moderación y envío de mensajes. */
    api: "https://api.kick.com/public/v1",

    /** API web de Kick: canales e identidad (badges) de los usuarios. */
    webApi: "https://kick.com/api/v2",

    /** Imágenes de los emotes: `${emotesCdn}/${id}/fullsize`. */
    emotesCdn: "https://files.kick.com/emotes",

    /**
     * Bases de datos con los SVG de los badges globales (`${url}/${id}.svg`).
     * Se usa la primera; la segunda queda como alternativa.
     */
    badgeDatabases: ["https://cpwemotes.co.uk/kick/kickBadges", "https://www.kickdatabase.com/kickBadges"]
};

export default KickConfig;
