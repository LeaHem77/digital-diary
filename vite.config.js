import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
    // Online liegt die Seite unter /digital-diary/, lokal weiter unter /
    base: command === "build" ? "/digital-diary/" : "/",
}));