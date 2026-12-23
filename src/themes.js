// Neues Theme: Eintrag hier + CSS-Block in style.css mit :root[data-theme="id"]
export const THEMES = [
    { id: "legit", label: "Legit", emoji: "📔" },
    { id: "brainrot", label: "Brainrot", emoji: "🤪" },
];

export function getTheme() {
    return document.documentElement.dataset.theme;
}

export function applyTheme(id) {
    if (!THEMES.some((t) => t.id === id)) id = THEMES[0].id;
    document.documentElement.dataset.theme = id;
    try { localStorage.setItem("theme", id); } catch { }
}

export function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem("theme"); } catch { }
    applyTheme(saved ?? THEMES[0].id);
}

// Wechselt zum nächsten Theme in der Liste und gibt es zurück
export function nextTheme() {
    const i = THEMES.findIndex((t) => t.id === getTheme());
    const next = THEMES[(i + 1) % THEMES.length];
    applyTheme(next.id);
    return next;
}