import { supabase } from "./supabase.js";
import { QUESTIONS } from "./questions.js";
import { getIsoWeek } from "./week.js";
import { resizeImage } from "./photo.js";

export async function renderForm(container, user) {
    const week = getIsoWeek();

    container.innerHTML = `
    <h2>Woche ${week}</h2>
    <div id="fields">
      ${QUESTIONS.map((q) =>
        q.type === "range"
            ? `<label>${q.label}: <output id="mood-out">–</output>
               <input type="range" id="f-${q.key}" min="1" max="10" value="5" /></label>`
            : `<label>${q.label}
               <textarea id="f-${q.key}" rows="2" maxlength="${q.max}"></textarea></label>`
    ).join("")}
      <label>Foto der Woche
        <input type="file" id="f-photo" accept="image/*" />
      </label>
      <img id="preview" class="preview" alt="" hidden />
    </div>
    <button id="save">Speichern</button>
    <p id="save-msg" class="msg"></p>`;

    const $ = (id) => container.querySelector(id);
    let moodTouched = false;
    $("#f-mood").addEventListener("input", () => {
        moodTouched = true;
        $("#mood-out").textContent = $("#f-mood").value;
    });

    // Bestehende Antwort dieser Woche laden
    const { data: existing, error: loadError } = await supabase
        .from("responses")
        .select("answers, photo_path")
        .eq("user_id", user.id)
        .eq("week", week)
        .maybeSingle();
    if (loadError) console.error(loadError);

    let oldPhotoPath = existing?.photo_path ?? null;
    if (existing) {
        for (const q of QUESTIONS) {
            const v = existing.answers?.[q.key];
            if (v == null) continue;
            $(`#f-${q.key}`).value = v;
            if (q.type === "range") { moodTouched = true; $("#mood-out").textContent = v; }
        }
        if (oldPhotoPath) {
            const { data } = await supabase.storage.from("photos").createSignedUrl(oldPhotoPath, 3600);
            if (data) { $("#preview").src = data.signedUrl; $("#preview").hidden = false; }
        }
    }

    // Neues Foto direkt als Vorschau zeigen
    $("#f-photo").addEventListener("change", () => {
        const file = $("#f-photo").files[0];
        if (file) { $("#preview").src = URL.createObjectURL(file); $("#preview").hidden = false; }
    });

    $("#save").addEventListener("click", async () => {
        const btn = $("#save"), msg = $("#save-msg");
        btn.disabled = true;
        msg.textContent = "Speichere …";
        try {
            // Antworten einsammeln (leere Felder weglassen)
            const answers = {};
            for (const q of QUESTIONS) {
                if (q.type === "range") {
                    if (moodTouched) answers.mood = Number($("#f-mood").value);
                } else {
                    const v = $(`#f-${q.key}`).value.trim();
                    if (v) answers[q.key] = v;
                }
            }

            // Foto hochladen (falls neu gewählt)
            let photoPath = oldPhotoPath;
            const file = $("#f-photo").files[0];
            if (file) {
                msg.textContent = "Lade Foto hoch …";
                const blob = await resizeImage(file);
                photoPath = `${user.id}/${week}-${Date.now()}.jpg`;
                const { error: upErr } = await supabase.storage
                    .from("photos")
                    .upload(photoPath, blob, { contentType: "image/jpeg" });
                if (upErr) throw upErr;
            }

            const { error } = await supabase
                .from("responses")
                .upsert({ user_id: user.id, week, answers, photo_path: photoPath }, { onConflict: "user_id,week" });
            if (error) throw error;

            // Altes Foto aufräumen, erst nachdem alles geklappt hat
            if (file && oldPhotoPath && oldPhotoPath !== photoPath) {
                await supabase.storage.from("photos").remove([oldPhotoPath]);
            }
            oldPhotoPath = photoPath;
            $("#f-photo").value = "";
            msg.textContent = "Gespeichert ✅ (du kannst bis Sonntag jederzeit nachbessern)";
        } catch (e) {
            console.error(e);
            msg.textContent = "Das hat nicht geklappt, siehe Konsole (F12).";
        } finally {
            btn.disabled = false;
        }
    });
}