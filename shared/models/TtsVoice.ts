import { t } from "@wavyn/core/i18n";
export interface TtsVoice {
    id: string;

    name: string;

    language: string;
}

export const TIKTOK_VOICES = [
    {
        id: "en_male_jomboy",
        name: "Game On",
        language: "en"
    },

    {
        id: "en_us_002",
        name: "Jessie",
        language: "en"
    },

    {
        id: "en_mx_002",
        name: "Warm",
        language: "en-MX"
    },

    {
        id: "en_male_funny",
        name: "Wacky",
        language: "en"
    },

    {
        id: "en_us_ghostface",
        name: "Scream",
        language: "en"
    },

    {
        id: "en_female_samc",
        name: "Empathetic",
        language: "en"
    },

    {
        id: "en_male_cody",
        name: "Serious",
        language: "en"
    },

    {
        id: "en_female_makeup",
        name: "Beauty Guru",
        language: "en"
    },

    {
        id: "en_female_richgirl",
        name: "Bestie",
        language: "en"
    },

    {
        id: "en_male_grinch",
        name: "Trickster",
        language: "en"
    },

    {
        id: "en_us_006",
        name: "Joey",
        language: "en"
    },

    {
        id: "en_male_narration",
        name: "Story Teller",
        language: "en"
    },

    {
        id: "en_male_deadpool",
        name: "Mr. GoodGuy",
        language: "en"
    },

    {
        id: "en_uk_001",
        name: "Narrator",
        language: "en-GB"
    },

    {
        id: "en_uk_003",
        name: "Male English UK",
        language: "en-GB"
    },

    {
        id: "en_au_001",
        name: "Metro",
        language: "en-AU"
    },

    {
        id: "en_male_jarvis",
        name: "Alfred",
        language: "en"
    },

    {
        id: "en_male_ashmagic",
        name: "ashmagic",
        language: "en"
    },

    {
        id: "en_male_olantekkers",
        name: "olantekkers",
        language: "en"
    },

    {
        id: "en_male_ukneighbor",
        name: "Lord Cringe",
        language: "en"
    },

    {
        id: "en_male_ukbutler",
        name: "Mr. Meticulous",
        language: "en"
    },

    {
        id: "en_female_shenna",
        name: "Debutante",
        language: "en"
    },

    {
        id: "en_female_pansino",
        name: "Varsity",
        language: "en"
    },

    {
        id: "en_male_trevor",
        name: "Marty",
        language: "en"
    },

    {
        id: "es_002",
        get name() {
            return t("app.ttsVoice.spanishSpainMale");
        },
        language: "es-ES"
    },

    {
        id: "es_mx_002",
        get name() {
            return t("app.ttsVoice.spanishMexicoMale");
        },
        language: "es-MX"
    },

    {
        id: "fr_001",
        get name() {
            return t("app.ttsVoice.frenchMale1");
        },
        language: "fr"
    },

    {
        id: "fr_002",
        get name() {
            return t("app.ttsVoice.frenchMale2");
        },
        language: "fr"
    },

    {
        id: "de_001",
        get name() {
            return t("app.ttsVoice.germanFemale");
        },
        language: "de"
    },

    {
        id: "de_002",
        get name() {
            return t("app.ttsVoice.germanMale");
        },
        language: "de"
    },

    {
        id: "jp_001",
        get name() {
            return t("app.ttsVoice.japaneseFemale1");
        },
        language: "ja"
    },

    {
        id: "jp_003",
        get name() {
            return t("app.ttsVoice.japaneseFemale2");
        },
        language: "ja"
    },

    {
        id: "jp_005",
        get name() {
            return t("app.ttsVoice.japaneseFemale3");
        },
        language: "ja"
    },

    {
        id: "jp_006",
        get name() {
            return t("app.ttsVoice.japaneseMale");
        },
        language: "ja"
    },

    {
        id: "kr_002",
        name: "Coreano - Masculino 1",
        language: "ko"
    },

    {
        id: "kr_003",
        name: "Coreano - Femenino",
        language: "ko"
    },

    {
        id: "kr_004",
        name: "Coreano - Masculino 2",
        language: "ko"
    },

    {
        id: "br_001",
        get name() {
            return t("app.ttsVoice.portugueseBRFemale1");
        },
        language: "pt-BR"
    },

    {
        id: "br_003",
        get name() {
            return t("app.ttsVoice.portugueseBRFemale2");
        },
        language: "pt-BR"
    },

    {
        id: "br_004",
        get name() {
            return t("app.ttsVoice.portugueseBRFemale3");
        },
        language: "pt-BR"
    },

    {
        id: "br_005",
        get name() {
            return t("app.ttsVoice.portugueseBRMale");
        },
        language: "pt-BR"
    },

    {
        id: "id_001",
        name: "Indonesio - Femenino",
        language: "id"
    },

    {
        id: "BV074_streaming",
        name: "Vietnamita - Femenino",
        language: "vi"
    },

    {
        id: "BV075_streaming",
        name: "Vietnamita - Masculino",
        language: "vi"
    }
] as const satisfies readonly TtsVoice[];

export type TikTokVoice = TtsVoice["id"];
