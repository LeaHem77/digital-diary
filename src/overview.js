import { supabase } from "./supabase.js";
import { QUESTIONS } from "./questions.js";
import { getIsoWeek } from "./week.js";

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text; // nie innerHTML für Nutzerinhalte
    return e;
}

function moodMeter(value) {
    const v = Math.max(1, Math.min(10, Math.round(Number(value) || 0)));
    const wrap = el("div", "mood");
    wrap.setAttribute("role", "img");
    wrap.setAttribute("aria-label", `Stimmung ${v} von 10`);
    for (let i = 1; i <= 10; i++) wrap.append(el("span", i <= v ? "dot on" : "dot"));
    wrap.append(el("span", "mood-num", `${v}/10`));
    return wrap;
}

export async function renderOverview(container) {
    const week = getIsoWeek();
    container.replaceChildren(el("p", "msg", "Lade Antworten …"));

    const [profilesRes, responsesRes] = await Promise.all([
        supabase.from("profiles").select("id, name, emoji").order("name"),
        supabase.from("responses").select("user_id, answers, photo_path").eq("week", week),
    ]);
    if (profilesRes.error || responsesRes.error) {
        console.error(profilesRes.error, responsesRes.error);
        container.replaceChildren(el("p", "msg", "Antworten konnten nicht geladen werden (siehe Konsole)."));
        return;
    }

    const profiles = profilesRes.data;
    const byUser = new Map(responsesRes.data.map((r) => [r.user_id, r]));

    // Alle Foto-URLs in einem Rutsch holen
    const paths = responsesRes.data.map((r) => r.photo_path).filter(Boolean);
    const urls = new Map();
    if (paths.length) {
        const { data } = await supabase.storage.from("photos").createSignedUrls(paths, 3600);
        for (const item of data ?? []) if (item.signedUrl) urls.set(item.path, item.signedUrl);
    }

    const done = profiles.filter((p) => byUser.has(p.id));
    container.replaceChildren();

    // Status-Streifen
    const status = el("div", "status");
    status.append(el("p", "status-title", `Woche ${week} · ${done.length} von ${profiles.length} dabei`));
    const chips = el("div", "chips");
    for (const p of profiles) {
        chips.append(el("span", `chip ${byUser.has(p.id) ? "is-done" : "is-open"}`, `${p.emoji} ${p.name}`));
    }
    status.append(chips);
    container.append(status);

    if (!done.length) {
        container.append(el("p", "empty", "Noch hat niemand etwas eingetragen. Mach den Anfang unter „Mein Eintrag“!"));
        return;
    }

    // Personenkarten
    for (const p of done) {
        const r = byUser.get(p.id);
        const card = el("article", "person");

        const head = el("header", "person-head");
        head.append(el("span", "avatar", p.emoji), el("h3", "", p.name));
        card.append(head);

        const url = r.photo_path && urls.get(r.photo_path);
        if (url) {
            const fig = el("figure", "polaroid");
            const img = el("img");
            img.src = url;
            img.alt = `Foto der Woche von ${p.name}`;
            img.loading = "lazy";
            fig.append(img);
            card.append(fig);
        }

        for (const q of QUESTIONS) {
            const v = r.answers?.[q.key];
            if (v == null || v === "") continue;
            const row = el("div", "answer");
            row.append(el("h4", "", q.type === "range" ? "Stimmung" : q.label));
            row.append(q.type === "range" ? moodMeter(v) : el("p", "", String(v)));
            card.append(row);
        }
        container.append(card);
    }
}