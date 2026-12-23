import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import "@fontsource/bungee";
import "@fontsource/comic-neue/700.css";
import "./style.css";
import { supabase } from "./supabase.js";
import { renderForm } from "./form.js";
import { renderOverview } from "./overview.js";
import { THEMES, initTheme, nextTheme, getTheme } from "./themes.js";

if (import.meta.env.DEV) window.supabase = supabase;

initTheme();

const app = document.querySelector("#app");
let currentUserId = null;

// ---------- Login-Maske ----------
function showLogin() {
  app.innerHTML = `
    <main class="card login">
      <h1>Digital Diary</h1>
      <p>Gib deine E-Mail-Adresse ein, wir schicken dir einen Login-Link.</p>
      <input id="email" type="email" placeholder="deine@mail.de" autocomplete="email" />
      <button id="send" class="primary">Login-Link senden</button>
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
        shouldCreateUser: false,
        emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
      },
    });
    if (error) console.error("Login-Fehler:", error);
    msg.textContent = "Falls die Adresse eingeladen ist, kommt gleich eine Mail mit dem Link.";
    setTimeout(() => (button.disabled = false), 30000);
  });
}

// ---------- Eingeloggte Ansicht ----------
async function showApp(user) {
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand"><span class="brand-mark">📔</span><span>Digital Diary</span></div>
        <div class="topbar-actions">
          <button id="theme-btn" class="chip-btn" type="button"></button>
          <button id="logout" class="chip-btn" type="button">Logout</button>
        </div>
      </header>
      <p id="who" class="who"></p>

      <nav class="tabs">
        <button class="tab is-active" data-tab="week" type="button">Diese Woche</button>
        <button class="tab" data-tab="mine" type="button">Mein Eintrag</button>
      </nav>

      <section class="panel" data-panel="week"><div id="overview"></div></section>
      <section class="panel" data-panel="mine" hidden><div id="form"></div></section>
    </div>`;

  // Theme-Umschalter
  const themeBtn = document.querySelector("#theme-btn");
  const showThemeLabel = () => {
    const t = THEMES.find((x) => x.id === getTheme()) ?? THEMES[0];
    themeBtn.textContent = `${t.emoji} ${t.label}`;
  };
  showThemeLabel();
  themeBtn.addEventListener("click", () => { nextTheme(); showThemeLabel(); });

  document.querySelector("#logout").addEventListener("click", () => supabase.auth.signOut());

  // Tabs
  const tabs = document.querySelectorAll(".tab");
  const panels = document.querySelectorAll(".panel");
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.toggle("is-active", t === tab));
      panels.forEach((p) => (p.hidden = p.dataset.panel !== tab.dataset.tab));
    })
  );

  // Begrüßung
  const { data, error } = await supabase
    .from("profiles").select("name, emoji").eq("id", user.id).single();
  const who = document.querySelector("#who");
  if (error) { console.error(error); who.textContent = user.email; }
  else who.textContent = `Hallo ${data.name} ${data.emoji}`;

  const overview = document.querySelector("#overview");
  await Promise.all([
    renderForm(document.querySelector("#form"), user, () => renderOverview(overview)),
    renderOverview(overview),
  ]);
}

// ---------- Session-Steuerung ----------
supabase.auth.onAuthStateChange((_event, session) => {
  const userId = session?.user?.id ?? null;
  if (userId === currentUserId && app.innerHTML) return;
  currentUserId = userId;
  if (session) showApp(session.user);
  else showLogin();
});