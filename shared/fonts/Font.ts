// src/shared/fonts/Font.ts

export interface Font {
    id: string;

    family: string;

    subsets: string[];

    weights: number[];

    styles: string[];

    defSubset: string;

    variable: boolean;

    lastModified: string;

    category: string;

    version: string;

    type: string;
}
