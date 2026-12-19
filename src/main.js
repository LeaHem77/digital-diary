import "./style.css";
import { supabase } from "./supabase.js";
import { renderForm } from "./form.js";
if (import.meta.env.DEV) window.supabase = supabase;

const app = document.querySelector("#app");
let currentUserId = null;

// ---------- Login-Maske ----------
function showLogin() {
  app.innerHTML = `
    <main class="card">
      <h1>Familien-Wochenrückblick</h1>
      <p>Gib deine E-Mail-Adresse ein, wir schicken dir einen Login-Link.</p>
      <input id="email" type="email" placeholder="deine@mail.de" autocomplete="email" />
      <button id="send">Login-Link senden</button>
      <p id="msg" class="msg"></p>
    </main>`;

  const emailInput = document.querySelector("#email");
  const button = document.querySelector("#send");
  const msg = document.querySelector("#msg");

  button.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    if (!email) return;
    button.disabled = true;
    msg.textContent = "Sende …";

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false, // keine neuen Konten über die Login-Maske
        emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
      },
    });

    if (error) console.error("Login-Fehler:", error);
    // Bewusst neutrale Meldung, damit man nicht herausfinden kann, wer eingeladen ist
    msg.textContent = "Falls die Adresse eingeladen ist, kommt gleich eine Mail mit dem Link.";
    setTimeout(() => (button.disabled = false), 30000);
  });
}

// ---------- Eingeloggte Ansicht (vorerst nur Test) ----------
async function showApp(user) {
  app.innerHTML = `
    <main class="card wide">
      <h1>Familien-Wochenrückblick</h1>
      <p id="who">Lade Profil …</p>
      <section id="form"></section>
      <button id="logout" class="secondary">Logout</button>
    </main>`;

  document.querySelector("#logout").addEventListener("click", () => supabase.auth.signOut());

  const { data, error } = await supabase
    .from("profiles").select("name, emoji").eq("id", user.id).single();
  const who = document.querySelector("#who");
  if (error) { console.error(error); who.textContent = user.email; }
  else who.textContent = `${data.emoji} ${data.name}`;

  await renderForm(document.querySelector("#form"), user);
}

// ---------- Session-Steuerung ----------
supabase.auth.onAuthStateChange((_event, session) => {
  const userId = session?.user?.id ?? null;
  if (userId === currentUserId && app.innerHTML) return; // z. B. Token-Refresh: nicht neu zeichnen
  currentUserId = userId;
  if (session) showApp(session.user);
  else showLogin();
});