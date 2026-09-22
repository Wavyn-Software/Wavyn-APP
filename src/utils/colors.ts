export function invertColor(color: string) {
    const hex = color.replace("#", "").trim();

    if (hex.length !== 6) {
        return color;
    }

    const value = Number.parseInt(hex, 16);

    if (Number.isNaN(value)) {
        return color;
    }

    const r = 255 - ((value >> 16) & 255);
    const g = 255 - ((value >> 8) & 255);
    const b = 255 - (value & 255);

    return `rgb(${r}, ${g}, ${b})`;
}

export function getColorSimilarity(color1: string, color2: string) {
    const hex1 = color1.replace("#", "").trim();
    const hex2 = color2.replace("#", "").trim();

    if (hex1.length !== 6 || hex2.length !== 6) {
        return 0;
    }

    const value1 = Number.parseInt(hex1, 16);
    const value2 = Number.parseInt(hex2, 16);

    if (Number.isNaN(value1) || Number.isNaN(value2)) {
        return 0;
    }

    const r1 = (value1 >> 16) & 255;
    const g1 = (value1 >> 8) & 255;
    const b1 = value1 & 255;

    const r2 = (value2 >> 16) & 255;
    const g2 = (value2 >> 8) & 255;
    const b2 = value2 & 255;

    const distance = Math.sqrt(Math.pow(r1 - r2, 2) + Math.pow(g1 - g2, 2) + Math.pow(b1 - b2, 2));

    const maxDistance = Math.sqrt(255 ** 2 * 3);

    return 1 - distance / maxDistance;
}
