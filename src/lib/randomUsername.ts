// src/lib/randomUsername.ts

const usernamePrefixes = [
    "Shadow",
    "Dark",
    "Neo",
    "Pixel",
    "Ghost",
    "Nova",
    "Frost",
    "Fire",
    "Cyber",
    "Royal",
    "Epic",
    "Night",
    "Wolf",
    "Storm",
    "Dragon",
    "Raven",
    "Toxic",
    "Turbo",
    "Lucky",
    "Crazy"
];

const usernameNames = [
    "Gamer",
    "Player",
    "Hunter",
    "Knight",
    "Ninja",
    "Wizard",
    "Panda",
    "Fox",
    "Wolf",
    "Dragon",
    "Phoenix",
    "Viking",
    "Samurai",
    "Guardian",
    "Legend",
    "Master",
    "Rider",
    "Sniper",
    "Warrior",
    "Streamer"
];

export function randomItem<T>(items: T[]): T {
    return items[Math.floor(Math.random() * items.length)];
}

/** Un nombre como los del chat (`Shadow_Fox123`), para las pruebas de las alertas y del texto a voz. */
export function randomUsername() {
    const prefix = randomItem(usernamePrefixes);
    const name = randomItem(usernameNames);
    const number = Math.floor(Math.random() * 9999);
    const separators = ["", "_"];
    const separator = randomItem(separators);

    return `${prefix}${separator}${name}${number}`;
}
