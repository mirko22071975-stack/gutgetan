// PostPilot One – Browser-Demo. Nutzt die echte Logik der App (logic.js):
// Textvorlagen (buildVariant), Content-Check (runContentCheck) und Plattformregeln (PLATFORMS).
// Es wird nichts veröffentlicht; Daten bleiben im localStorage dieses Browsers.
{
const L = window.PPLogic;
const KEY = "pp-demo-v1";
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const fmtDate = (iso) => new Date(iso).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });
const fmtBytes = (b) => (b > 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.round(b / 1e3) + " KB");
const pf = (id) => L.platform(id);
const API = ["youtube", "pinterest"];
const LEVEL = { green: "Grün", yellow: "Gelb", red: "Rot", grey: "Grau – nicht geprüft" };
const STATUS = {
  draft: "Entwurf", scheduled: "Geplant", manual: "Manuelle Aktion erforderlich",
  published: "Veröffentlicht", notconnected: "Nicht verbunden",
};
const mediaUrls = {}; // Vorschau-Adressen nur bis zum Neuladen

// ---------- Daten ----------
function seed() {
  const now = new Date();
  const d = (days, h) => { const x = new Date(now); x.setDate(x.getDate() + days); x.setHours(h, 0, 0, 0); return x.toISOString(); };
  const pid = "p1";
  const project = {
    id: pid, name: "Alltagsgesundheit", description: "Tipps für mehr Energie und Gesundheit im Alltag",
    audience: "Erwachsene mit wenig Energie im Alltag", signature: "Ihr Gesundheitscoach",
    hashtags: ["Gesundheit", "Alltag", "Energiemanagement", "Pacing"], links: ["https://example.org"],
    platforms: ["instagram", "facebook", "whatsapp"],
    memory: [
      { id: uid(), kind: "Stil", content: "Du-Form vermeiden, wertschätzend und ohne Druck formulieren.", source: "Eigene Eingabe" },
      { id: uid(), kind: "Begriffe", content: "„Pausen planen“ statt „sich schonen“.", source: "Eigene Eingabe" },
    ],
  };
  const c1 = makeContent({
    projectId: pid, title: "Pausen planen", style: "personal", sources: [], coop: false,
    body: "Drei kleine Schritte für mehr Energie im Alltag:\n1. Pausen einplanen, bevor die Erschöpfung kommt.\n2. Aufgaben in kleinere Teile aufteilen.\n3. Am Abend kurz notieren, was gutgetan hat.",
    media: { name: "pausen.jpg", kind: "image", mime: "image/jpeg", size: 820000, width: 1080, height: 1350, duration: null },
  }, project);
  c1.variants.forEach((v) => {
    if (v.platform === "instagram") { v.status = "published"; v.url = "https://www.instagram.com/p/beispiel"; v.at = d(-3, 18); }
    if (v.platform === "facebook") { v.status = "scheduled"; v.at = d(1, 18); }
  });
  c1.createdAt = d(-4, 10);
  const c2 = makeContent({
    projectId: pid, title: "Wasser trinken", style: "informative", sources: [], coop: false,
    body: "Erinnerung für heute: Ein Glas Wasser griffbereit stellen.", media: null,
  }, project, ["instagram", "whatsapp"]);
  return { projects: [project], contents: [c2, c1], openId: null, quick: null };
}

let state;
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.projects) return s; } catch {}
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

function profile(p) {
  return {
    name: p.name, description: p.description, audience: p.audience, writing_style: "", preferred_terms: [], avoided_terms: [],
    hashtags: p.hashtags, signature: p.signature, website_links: p.links, recurring_topics: [],
  };
}
function mainKind(m) { return m ? m.kind : "none"; }

function makeContent(input, project, platforms) {
  const c = { id: uid(), createdAt: new Date().toISOString(), ...input, variants: [] };
  const targets = (platforms || project.platforms).map((p) => ({ platform: p, format: L.defaultFormat(p, mainKind(c.media)) }));
  c.variants = targets.map((t) => newVariant(c, project, t.platform, t.format));
  return c;
}
function newVariant(c, project, platform, format) {
  const g = L.buildVariant({
    project: profile(project), memory: [], recentPublished: [], title: c.title, body: c.body, notes: "", style: c.style,
    sourceLinks: c.sources, targets: [], hasVideo: c.media?.kind === "video",
  }, platform, format);
  return { id: uid(), platform, format, title: g.title, caption: g.caption, hashtags: g.hashtags, needs: g.needs_input, ack: [], status: "draft", at: null, url: "" };
}

function checks(c, v) {
  const published = state.contents.flatMap((o) => o.variants.filter((x) => x !== v && x.platform === v.platform && x.status === "published").map((x) => L.normalizeForCompare(x.caption)));
  const m = c.media;
  return L.runContentCheck({
    platform: v.platform, format: v.format, title: v.title, caption: v.caption, hashtags: v.hashtags,
    media: m ? [{ kind: m.kind, mime_type: m.mime, size_bytes: m.size, width: m.width, height: m.height, duration_sec: m.duration }] : [],
    sourceLinks: c.sources, affiliateLinks: [], hasCooperation: c.coop, publishedCaptions: published, publishedMediaHashes: [],
  });
}
const findContent = (id) => state.contents.find((c) => c.id === id);
const projectOf = (c) => state.projects.find((p) => p.id === c.projectId) || state.projects[0];

// ---------- Oberfläche ----------
const ICONS = {
  uebersicht: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  erstellen: "M12 5v14M5 12h14",
  kalender: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4",
  projekte: "M3 7h7l2 2h9v10H3z",
  medien: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4",
  beitraege: "M5 4h14v16H5zM8 9h8M8 13h8M8 17h5",
  statistik: "M5 20V10M12 20V4M19 20v-7",
  einstellungen: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2M17 7l1.5-1.5M5.5 18.5 7 17M17 17l1.5 1.5M5.5 5.5 7 7",
  mehr: "M5 12h.01M12 12h.01M19 12h.01",
};
const NAV = [
  ["uebersicht", "Übersicht"], ["erstellen", "Content erstellen"], ["kalender", "Redaktionskalender"], ["projekte", "Projekte"],
  ["beitraege", "Beiträge"], ["medien", "Medienbibliothek"], ["kooperationen", "Kooperationen"], ["statistik", "Statistiken"], ["einstellungen", "Einstellungen"],
];
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.beitraege}"/></svg>`;

function nav(view) {
  const cur = view === "beitrag" ? "beitraege" : view;
  $("#side").innerHTML = NAV.map(([id, l]) => `<a href="#${id}" ${cur === id ? 'aria-current="page"' : ""}>${icon(id)}${l}</a>`).join("");
  const mob = [["uebersicht", "Übersicht"], ["erstellen", "Erstellen"], ["kalender", "Kalender"], ["beitraege", "Beiträge"]];
  $("#bottom").innerHTML = mob.map(([id, l]) => `<a href="#${id}" ${cur === id ? 'aria-current="page"' : ""}>${icon(id)}${l}</a>`).join("")
    + `<a href="#" id="moreBtn" ${["projekte", "medien", "kooperationen", "statistik", "einstellungen"].includes(cur) ? 'aria-current="page"' : ""}>${icon("mehr")}Mehr</a>`;
}

function platformBadge(id) {
  const p = pf(id);
  return `<span class="pf" style="background:${p.color}" aria-hidden="true">${esc(p.name[0])}</span>`;
}
function levelBadge(level) { return `<span class="badge"><span class="dot ${level}"></span>${LEVEL[level]}</span>`; }
function statusBadge(v) {
  const color = { draft: "grey", scheduled: "yellow", manual: "yellow", published: "green", notconnected: "grey" }[v.status];
  return `<span class="badge"><span class="dot ${color}"></span>${STATUS[v.status]}</span>`;
}
function thumb(c) {
  const url = c.media && mediaUrls[c.id];
  if (url && c.media.kind === "image") return `<img class="thumb" src="${url}" alt="">`;
  return `<span class="thumb">${c.media ? (c.media.kind === "video" ? "Video" : "Bild") : "Text"}</span>`;
}
function contentStatus(c) {
  const s = c.variants.map((v) => v.status);
  if (s.length && s.every((x) => x === "published")) return "Veröffentlicht";
  if (s.includes("published")) return "Teilweise veröffentlicht";
  if (s.includes("scheduled")) return "Geplant";
  return "Entwurf";
}
function itemRow(c) {
  return `<button class="item" data-open="${c.id}">${thumb(c)}<span style="flex:1"><b>${esc(c.title || c.body.slice(0, 40))}</b><br>
    <span class="small muted">${contentStatus(c)} · ${c.variants.map((v) => pf(v.platform).name).join(", ")}</span></span></button>`;
}

// ---------- Ansichten ----------
const views = {
  uebersicht() {
    const all = state.contents.flatMap((c) => c.variants.map((v) => ({ c, v })));
    const count = (s) => all.filter((x) => x.v.status === s).length;
    const next = all.filter((x) => x.v.status === "scheduled").sort((a, b) => a.v.at.localeCompare(b.v.at))[0];
    return `<section class="hero"><div><h1>Einmal erstellen.<br>Überall veröffentlichen.</h1>
      <p>Foto oder Video wählen, Plattformen antippen, Texte prüfen – in unter einer Minute vorbereitet.</p>
      <a class="btn primary" href="#erstellen">Schnellmodus starten</a></div>
      <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
        ${[["Entwürfe", count("draft")], ["Geplant", count("scheduled")], ["Offen (manuell)", count("manual")], ["Veröffentlicht", count("published")]]
          .map(([l, n]) => `<div><div class="stat">${n}</div><div style="color:#cfe7ec">${l}</div></div>`).join("")}
      </div></section>
      <div class="grid" style="margin-top:18px">
        <section class="card"><h2>Als Nächstes geplant</h2>${next ? `<div class="row">${platformBadge(next.v.platform)}<span><b>${esc(next.c.title)}</b><br><span class="muted small">${fmtDate(next.v.at)}</span></span></div>` : `<p class="muted">Nichts geplant.</p>`}</section>
        <section class="card"><h2>Plattformen</h2><div class="list small">${L.PLATFORMS.map((p) => `<div class="row">${platformBadge(p.id)}<span style="flex:1">${p.name}</span><span class="muted">${API.includes(p.id) ? "Nicht verbunden" : "Manuelle Übergabe"}</span></div>`).join("")}</div></section>
      </div>
      <section style="margin-top:18px"><h2>Zuletzt bearbeitet</h2><div class="list">${state.contents.slice(0, 5).map(itemRow).join("") || `<p class="muted">Noch keine Beiträge.</p>`}</div></section>
      <p class="small muted" style="margin-top:12px">Beispieldaten zum Ausprobieren. Zurücksetzen unter „Einstellungen“.</p>`;
  },

  erstellen() {
    const q = state.quick || (state.quick = { step: 1, projectId: state.projects[0].id, media: null, platforms: [...state.projects[0].platforms], body: "", title: "", style: "project", sources: "", coop: false });
    const steps = `<div class="steps" aria-label="Schritt ${q.step} von 3">${[1, 2, 3].map((i) => `<span class="${i <= q.step ? "on" : ""}"></span>`).join("")}</div>`;
    let body = "";
    if (q.step === 1) {
      const url = q.media && mediaUrls.quick;
      body = `<h2>1. Foto oder Video wählen</h2>
        <div class="drop">${url ? (q.media.kind === "video" ? `<video class="preview" src="${url}" controls playsinline></video>` : `<img class="preview" src="${url}" alt="Ausgewähltes Bild">`) : `<p class="muted">Am Handy öffnet sich hier die Galerie oder Kamera.</p>`}
          <label for="file" class="btn" style="margin-top:12px">${q.media ? "Andere Datei wählen" : "Datei auswählen"}</label>
          <input id="file" type="file" accept="image/*,video/*" style="display:none"></div>
        ${q.media ? `<p class="small muted" style="margin-top:10px">${esc(q.media.name)} · ${fmtBytes(q.media.size)} · ${q.media.width && q.media.height ? q.media.width + "×" + q.media.height : "Größe unbekannt"}${q.media.duration ? " · " + Math.round(q.media.duration) + " s" : ""}. Das Original bleibt unverändert.</p>` : ""}
        <div class="row" style="margin-top:16px"><button class="primary" data-step="2">${q.media ? "Weiter" : "Ohne Medium weiter"}</button></div>`;
    } else if (q.step === 2) {
      body = `<h2>2. Projekt und Plattformen</h2>
        <label for="proj">Projekt</label><select id="proj">${state.projects.map((p) => `<option value="${p.id}" ${p.id === q.projectId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>
        <label>Plattformen</label><div class="row">${L.PLATFORMS.map((p) => `<button class="chip" data-pf="${p.id}" aria-pressed="${q.platforms.includes(p.id)}">${p.name}</button>`).join("")}</div>
        <p class="small muted" style="margin-top:8px">Vorauswahl aus dem Projekt. YouTube und Pinterest können später direkt veröffentlicht werden, die übrigen per Übergabe.</p>
        <div class="row" style="margin-top:16px"><button data-step="1">Zurück</button><button class="primary" data-step="3" ${q.platforms.length ? "" : "disabled"}>Weiter</button></div>`;
    } else {
      body = `<h2>3. Worum geht es?</h2>
        <label for="qtitle">Titel (optional)</label><input id="qtitle" value="${esc(q.title)}" placeholder="z. B. Pausen planen">
        <label for="qbody">Text</label><textarea id="qbody" placeholder="Ein paar Sätze reichen. Die App erfindet nichts dazu.">${esc(q.body)}</textarea>
        <label for="qstyle">Stil</label><select id="qstyle">${L.STYLES.map((s) => `<option value="${s.id}" ${s.id === q.style ? "selected" : ""}>${s.label}</option>`).join("")}</select>
        <p class="small muted" style="margin-top:6px">Der Stil wirkt erst mit KI-Unterstützung. Ohne KI setzt die Vorlage Ihre Angaben plattformgerecht zusammen.</p>
        <label for="qsrc">Quellen (ein Link pro Zeile, optional)</label><textarea id="qsrc" style="min-height:70px" placeholder="https://…">${esc(q.sources)}</textarea>
        <label style="display:flex;gap:10px;align-items:center;font-weight:500"><input type="checkbox" id="qcoop" style="width:22px;height:22px" ${q.coop ? "checked" : ""}> Bezahlte Kooperation / Werbung</label>
        <div class="row" style="margin-top:16px"><button data-step="2">Zurück</button><button class="primary" id="gen">Texte erstellen</button></div>`;
    }
    return `<h1>Schnellmodus</h1><p class="muted">In drei Schritten zum fertigen Entwurf.</p>${steps}<section class="card">${body}</section>`;
  },

  beitrag() {
    const c = findContent(state.openId);
    if (!c) return views.beitraege();
    const p = projectOf(c);
    const url = c.media && mediaUrls[c.id];
    const missing = L.PLATFORMS.filter((x) => !c.variants.some((v) => v.platform === x.id));
    return `<p><a href="#beitraege">← Alle Beiträge</a></p><h1>${esc(c.title || "Ohne Titel")}</h1>
      <p class="muted">${esc(p.name)} · erstellt ${fmtDate(c.createdAt)} · ${contentStatus(c)}</p>
      <div class="grid" style="align-items:start">
        <section class="card"><h2>Inhalt</h2>
          ${url ? (c.media.kind === "video" ? `<video class="preview" src="${url}" controls playsinline></video>` : `<img class="preview" src="${url}" alt="">`) : c.media ? `<p class="small muted">Medium: ${esc(c.media.name)} (${c.media.width}×${c.media.height}) – Vorschau in der Demo nur bis zum Neuladen.</p>` : `<p class="small muted">Kein Medium.</p>`}
          <label for="cbody">Grundtext</label><textarea id="cbody">${esc(c.body)}</textarea>
          <div class="row" style="margin-top:10px"><button id="regen">Varianten neu erstellen</button></div>
          <p class="small muted" style="margin-top:6px">Überschreibt nur Varianten, die noch nicht geplant oder veröffentlicht sind.</p>
          ${missing.length ? `<label>Plattform hinzufügen</label><div class="row">${missing.map((x) => `<button class="chip" data-add="${x.id}">+ ${x.name}</button>`).join("")}</div>` : ""}
          <div class="row" style="margin-top:16px"><button class="danger ghost" id="delc">Beitrag löschen</button></div>
        </section>
        <div class="stack">${c.variants.map((v) => variantCard(c, v)).join("")}</div>
      </div>`;
  },

  beitraege() {
    return `<h1>Beiträge</h1><div class="row" style="margin-bottom:14px"><a class="btn primary" href="#erstellen">Neuer Beitrag</a></div>
      <div class="list">${state.contents.map(itemRow).join("") || `<p class="muted">Noch keine Beiträge.</p>`}</div>`;
  },

  kalender() {
    const now = new Date(); const y = now.getFullYear(), m = now.getMonth();
    const first = new Date(y, m, 1); const offset = (first.getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
    const evs = state.contents.flatMap((c) => c.variants.filter((v) => v.at).map((v) => ({ c, v, d: new Date(v.at) })));
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push(`<div style="visibility:hidden"></div>`);
    for (let d = 1; d <= days; d++) {
      const e = evs.filter((x) => x.d.getFullYear() === y && x.d.getMonth() === m && x.d.getDate() === d);
      cells.push(`<div class="${d === now.getDate() ? "today" : ""}"><b>${d}</b>${e.map((x) => `<span class="ev" style="background:${pf(x.v.platform).color}" title="${esc(x.c.title)}">${esc(pf(x.v.platform).name)}</span>`).join("")}</div>`);
    }
    const upcoming = evs.sort((a, b) => a.d - b.d);
    return `<h1>Redaktionskalender</h1><p class="muted">${now.toLocaleString("de-DE", { month: "long", year: "numeric" })}</p>
      <div class="cal">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => `<div class="hd">${d}</div>`).join("")}${cells.join("")}</div>
      <h2 style="margin-top:22px">Termine</h2><div class="list">${upcoming.map((x) => `<button class="item" data-open="${x.c.id}">${platformBadge(x.v.platform)}<span style="flex:1"><b>${esc(x.c.title)}</b><br><span class="small muted">${fmtDate(x.v.at)}</span></span>${statusBadge(x.v)}</button>`).join("") || `<p class="muted">Keine Termine.</p>`}</div>`;
  },

  projekte() {
    return `<h1>Projekte</h1><p class="muted">Jedes Projekt hat eigene Hashtags, Signatur, Standard-Plattformen und ein Content-Gedächtnis.</p>
      ${state.projects.map((p) => `<section class="card" style="margin-top:14px"><form data-proj="${p.id}">
        <label for="pn-${p.id}">Name</label><input id="pn-${p.id}" name="name" value="${esc(p.name)}">
        <label for="pd-${p.id}">Beschreibung</label><input id="pd-${p.id}" name="description" value="${esc(p.description)}">
        <label for="ps-${p.id}">Signatur (unter jedem Beitrag)</label><input id="ps-${p.id}" name="signature" value="${esc(p.signature)}">
        <label for="ph-${p.id}">Hashtags (durch Komma getrennt)</label><input id="ph-${p.id}" name="hashtags" value="${esc(p.hashtags.join(", "))}">
        <label for="pl-${p.id}">Website-Link</label><input id="pl-${p.id}" name="links" value="${esc(p.links.join(", "))}">
        <label>Standard-Plattformen</label><div class="row">${L.PLATFORMS.map((x) => `<button type="button" class="chip" data-ppf="${x.id}" aria-pressed="${p.platforms.includes(x.id)}">${x.name}</button>`).join("")}</div>
        <div class="row" style="margin-top:14px"><button class="primary">Speichern</button></div></form>
        <h2 style="margin-top:22px">Content-Gedächtnis</h2><p class="small muted">Nur was Sie selbst eintragen oder bestätigen. Jede Angabe zeigt ihre Herkunft und ist löschbar.</p>
        <div class="list">${p.memory.map((m) => `<div class="item"><span style="flex:1"><b>${esc(m.kind)}</b>: ${esc(m.content)}<br><span class="small muted">Herkunft: ${esc(m.source)}</span></span><button class="ghost danger" data-delmem="${p.id}:${m.id}" aria-label="Eintrag löschen">Löschen</button></div>`).join("") || `<p class="muted">Leer.</p>`}</div>
        <form data-mem="${p.id}" class="row" style="margin-top:10px"><select name="kind" style="width:auto" aria-label="Art"><option>Stil</option><option>Begriffe</option><option>Thema</option><option>Zielgruppe</option></select><input name="content" placeholder="Neuer Eintrag" aria-label="Neuer Gedächtnis-Eintrag" style="flex:1;width:auto"><button>Hinzufügen</button></form>
      </section>`).join("")}
      <div class="row" style="margin-top:14px"><button id="newproj">Neues Projekt</button></div>`;
  },

  medien() {
    const items = state.contents.filter((c) => c.media);
    return `<h1>Medienbibliothek</h1><p class="muted">Originale werden unverändert gespeichert. In der Demo sind Vorschaubilder nur bis zum Neuladen sichtbar.</p>
      <div class="grid">${items.map((c) => `<button class="item" data-open="${c.id}">${thumb(c)}<span style="flex:1"><b>${esc(c.media.name)}</b><br><span class="small muted">${c.media.kind === "video" ? "Video" : "Bild"} · ${fmtBytes(c.media.size)} · ${c.media.width}×${c.media.height}</span></span></button>`).join("") || `<p class="muted">Noch keine Medien.</p>`}</div>`;
  },

  kooperationen() {
    return `<h1>Kooperationen</h1><section class="card"><p>Geplant für Phase 2: Partner, Absprachen, Fristen, Vergütung und Werbekennzeichnung an einem Ort.</p>
      <p class="muted">Schon jetzt: Wer im Schnellmodus „Bezahlte Kooperation / Werbung“ ankreuzt, bekommt im Content-Check einen Hinweis auf die Kennzeichnung.</p></section>`;
  },

  statistik() {
    const all = state.contents.flatMap((c) => c.variants);
    return `<h1>Statistiken</h1><p class="muted">Nur echte Zahlen. Reichweite und Aufrufe der Plattformen sind noch nicht angebunden.</p>
      <section class="card"><h2>Veröffentlicht je Plattform</h2><div class="list">${L.PLATFORMS.map((p) => {
        const n = all.filter((v) => v.platform === p.id && v.status === "published").length;
        const max = Math.max(1, ...L.PLATFORMS.map((q) => all.filter((v) => v.platform === q.id && v.status === "published").length));
        return `<div class="row">${platformBadge(p.id)}<span style="width:90px">${p.name}</span><span style="flex:1;height:12px;border-radius:6px;background:var(--surface2)"><span style="display:block;height:12px;border-radius:6px;width:${(n / max) * 100}%;background:${p.color}"></span></span><b>${n}</b></div>`;
      }).join("")}</div></section>
      <section class="card" style="margin-top:14px"><h2>Reichweite, Aufrufe, Interaktionen</h2><p class="muted">Nicht verfügbar – wird erst nach Anbindung der Plattform-Schnittstellen angezeigt. Es werden keine Schätzwerte angezeigt.</p></section>`;
  },

  einstellungen() {
    return `<h1>Einstellungen</h1>
      <section class="card"><h2>Demo</h2><p>Alle Eingaben liegen nur in diesem Browser. In der echten App liegen sie geschützt auf Ihrem Server.</p>
        <button class="danger" id="reset">Demo auf Beispieldaten zurücksetzen</button></section>
      <section class="card" style="margin-top:14px"><h2>In der echten App zusätzlich</h2>
        <ul><li>Anmeldung mit eigenem Konto</li><li>Plattformkonten verbinden (YouTube, Pinterest)</li><li>Einwilligungen für KI und Gedächtnis</li><li>Hell/Dunkel, Sprache</li><li>Datenexport und Kontolöschung</li></ul></section>`;
  },
};

function variantCard(c, v) {
  const p = pf(v.platform); const f = L.formatDef(v.platform, v.format);
  const items = checks(c, v); const lvl = L.overallLevel(items, v.ack); const pub = L.canPublish(items, v.ack);
  const locked = v.status === "published" || v.status === "scheduled";
  const max = f.text.captionMax; const len = L.countChars(v.caption);
  const fmtOpts = p.formats.map((x) => `<option value="${x.id}" ${x.id === v.format ? "selected" : ""}>${x.label}</option>`).join("");
  const issues = items.filter((i) => i.level !== "green");
  const okCount = items.length - issues.length;
  return `<section class="card" id="v-${v.id}">
    <div class="row" style="justify-content:space-between"><div class="row">${platformBadge(v.platform)}<h3>${p.name}</h3></div><div class="row">${levelBadge(lvl)}${statusBadge(v)}</div></div>
    <label for="fmt-${v.id}">Format</label><select id="fmt-${v.id}" data-fmt="${v.id}" ${locked ? "disabled" : ""}>${fmtOpts}</select>
    ${f.needsTitle ? `<label for="t-${v.id}">Titel</label><input id="t-${v.id}" data-field="title" data-v="${v.id}" value="${esc(v.title)}" ${locked ? "disabled" : ""}>` : ""}
    ${max > 0 ? `<label for="c-${v.id}">Text</label><textarea id="c-${v.id}" data-field="caption" data-v="${v.id}" ${locked ? "disabled" : ""}>${esc(v.caption)}</textarea>
      <div class="counter ${len > max ? "over" : ""}" id="cnt-${v.id}">${len} / ${max} Zeichen${f.text.verified ? "" : " (Grenze nicht offiziell bestätigt)"}</div>` : `<p class="small muted">Dieses Format hat kein Textfeld.</p>`}
    ${p.id === "pinterest" || p.id === "whatsapp" ? "" : `<label for="h-${v.id}">Hashtags</label><input id="h-${v.id}" data-field="hashtags" data-v="${v.id}" value="${esc(v.hashtags.map((h) => "#" + h).join(" "))}" ${locked ? "disabled" : ""}>`}
    ${v.needs.length ? `<p class="small" style="color:var(--warn);margin-top:8px">${v.needs.map(esc).join("<br>")}</p>` : ""}
    <h3 style="margin-top:16px">Content-Check</h3>
    <div class="checks">${issues.map((i) => checkRow(v, i, locked)).join("")}</div>
    <details><summary>${okCount} Prüfung(en) in Ordnung</summary><div class="checks">${items.filter((i) => i.level === "green").map((i) => checkRow(v, i, locked)).join("")}</div></details>
    <p class="small muted">Automatische Hinweise, keine Rechtsberatung.</p>
    <div class="row" style="margin-top:14px">${publishButtons(c, v, pub)}</div>
    ${v.url ? `<p class="small" style="margin-top:8px">Beitrag: <a href="${esc(v.url)}">${esc(v.url)}</a></p>` : ""}
    ${v.at && v.status !== "draft" ? `<p class="small muted">${v.status === "published" ? "Veröffentlicht" : "Geplant für"} ${fmtDate(v.at)}</p>` : ""}
  </section>`;
}

function checkRow(v, i, locked) {
  return `<div class="check"><span class="dot ${i.level}" aria-label="${LEVEL[i.level]}"></span><span><b>${esc(L.CATEGORY_LABELS[i.category])}:</b> ${esc(i.title)}<br><span class="small muted">${esc(i.detail)}</span></span>
    ${i.acknowledgeable && !locked ? `<label><input type="checkbox" data-ack="${v.id}:${i.id}" ${v.ack.includes(i.id) ? "checked" : ""}> Selbst geprüft, passt so</label>` : ""}</div>`;
}

function publishButtons(c, v, pub) {
  if (v.status === "published") return `<button data-undo="${v.id}" class="ghost">Status zurücksetzen (Demo)</button>`;
  if (v.status === "scheduled") return `<button data-unsched="${v.id}">Planung aufheben</button>`;
  if (v.status === "manual") return `<button data-copy="${v.id}">Text kopieren</button><button class="primary" data-done="${v.id}">Als veröffentlicht bestätigen</button>`;
  const blocked = !pub.ok;
  const hint = blocked ? `<span class="small" style="color:var(--bad);flex-basis:100%">Erst ${pub.blocking.length} roten/gelben Hinweis(e) prüfen und bestätigen.</span>` : "";
  return `<button class="primary" data-pub="${v.id}" ${blocked ? "disabled" : ""}>Veröffentlichen</button><button data-sched="${v.id}" ${blocked ? "disabled" : ""}>Planen</button>${hint}`;
}

// ---------- Darstellung & Ereignisse ----------
function view() { const h = location.hash.slice(1); return views[h] ? h : "uebersicht"; }
function render(focus) {
  const v = view(); nav(v);
  $("#main").innerHTML = views[v]();
  if (focus) $("#main").focus({ preventScroll: true });
}
function go(hash) { if (location.hash === "#" + hash) render(true); else location.hash = hash; window.scrollTo(0, 0); }
function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.role = "status"; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2800); }
function dialog(html, onOk) {
  $("#layer").innerHTML = `<div class="dialog" role="dialog" aria-modal="true"><form class="card">${html}<div class="row" style="margin-top:16px;justify-content:flex-end"><button type="button" data-close>Abbrechen</button><button class="primary">OK</button></div></form></div>`;
  const f = $("#layer form"); f.querySelector("input,select,textarea,button")?.focus();
  f.addEventListener("submit", (e) => { e.preventDefault(); if (onOk(new FormData(f)) !== false) $("#layer").innerHTML = ""; });
  f.querySelector("[data-close]").onclick = () => ($("#layer").innerHTML = "");
}
function findVariant(id) { for (const c of state.contents) { const v = c.variants.find((x) => x.id === id); if (v) return { c, v }; } return {}; }
function localInputValue(d) { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }

function readMedia(file) {
  return new Promise((res) => {
    const url = URL.createObjectURL(file); const kind = file.type.startsWith("video") ? "video" : "image";
    const base = { name: file.name, kind, mime: file.type, size: file.size, width: null, height: null, duration: null };
    if (kind === "image") { const i = new Image(); i.onload = () => res({ url, m: { ...base, width: i.naturalWidth, height: i.naturalHeight } }); i.onerror = () => res({ url, m: base }); i.src = url; }
    else { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => res({ url, m: { ...base, width: v.videoWidth, height: v.videoHeight, duration: v.duration } }); v.onerror = () => res({ url, m: base }); v.src = url; }
  });
}

document.addEventListener("click", async (e) => {
  const t = e.target.closest("button,a"); if (!t) return;
  const d = t.dataset;
  if (t.id === "moreBtn") {
    e.preventDefault();
    if ($("#layer .more")) { $("#layer").innerHTML = ""; return; }
    $("#layer").innerHTML = `<div class="more" role="menu">${NAV.filter(([id]) => ["projekte", "medien", "kooperationen", "statistik", "einstellungen"].includes(id)).map(([id, l]) => `<a href="#${id}" role="menuitem">${icon(id)}${l}</a>`).join("")}</div>`;
    return;
  }
  if (t.closest(".more")) $("#layer").innerHTML = "";
  const q = state.quick;
  if (d.open) { state.openId = d.open; save(); go("beitrag"); return; }
  if (d.step) { if (q.step === 3) readQuick(); q.step = +d.step; save(); render(); return; }
  if (d.pf) { q.platforms = q.platforms.includes(d.pf) ? q.platforms.filter((x) => x !== d.pf) : [...q.platforms, d.pf]; save(); render(); return; }
  if (t.id === "gen") {
    readQuick();
    if (!q.body.trim() && !q.media) { toast("Bitte Text eingeben oder ein Medium wählen."); return; }
    const p = state.projects.find((x) => x.id === q.projectId);
    const c = makeContent({ projectId: p.id, title: q.title.trim(), body: q.body.trim(), style: q.style, sources: q.sources.split(/\s+/).filter((s) => /^https?:\/\//.test(s)), coop: q.coop, media: q.media }, p, q.platforms);
    if (mediaUrls.quick) { mediaUrls[c.id] = mediaUrls.quick; delete mediaUrls.quick; }
    state.contents.unshift(c); state.openId = c.id; state.quick = null; save();
    toast(`${c.variants.length} Varianten erstellt`); go("beitrag"); return;
  }
  if (d.add) { const c = findContent(state.openId); c.variants.push(newVariant(c, projectOf(c), d.add, L.defaultFormat(d.add, mainKind(c.media)))); save(); render(); return; }
  if (t.id === "regen") {
    const c = findContent(state.openId); c.body = $("#cbody").value;
    c.variants = c.variants.map((v) => (v.status === "draft" ? newVariant(c, projectOf(c), v.platform, v.format) : v)); save(); render(); toast("Entwurfs-Varianten neu erstellt"); return;
  }
  if (t.id === "delc") { dialog(`<h2>Beitrag löschen?</h2><p>Das lässt sich nicht rückgängig machen.</p>`, () => { state.contents = state.contents.filter((c) => c.id !== state.openId); state.openId = null; save(); go("beitraege"); }); return; }
  if (d.pub) {
    const { v } = findVariant(d.pub); const p = pf(v.platform);
    if (API.includes(v.platform)) {
      dialog(`<h2>${p.name} ist nicht verbunden</h2><p>In der echten App verbinden Sie Ihr ${p.name}-Konto einmalig unter „Einstellungen“. Danach lädt PostPilot One direkt über die offizielle Schnittstelle hoch und speichert den echten Link.</p><p class="muted small">In der Demo wird nichts hochgeladen. Stattdessen: manuelle Übergabe.</p>`, () => { v.status = "manual"; save(); render(); });
    } else {
      dialog(`<h2>Veröffentlichen auf ${p.name}</h2><p>${p.name} erlaubt das automatische Veröffentlichen erst nach einer Prüfung der App. Bis dahin:</p><ol><li>Text kopieren</li><li>${p.name} öffnen, Datei auswählen, Text einfügen, posten</li><li>Hier mit Link bestätigen</li></ol>`, () => { v.status = "manual"; save(); render(); });
    }
    return;
  }
  if (d.copy) {
    const { v } = findVariant(d.copy);
    const text = [v.title, v.caption, v.hashtags.map((h) => "#" + h).join(" ")].filter(Boolean).join("\n\n");
    try { await navigator.clipboard.writeText(text); toast("Text kopiert"); }
    catch { dialog(`<h2>Text zum Kopieren</h2><textarea readonly style="min-height:200px">${esc(text)}</textarea>`, () => {}); }
    return;
  }
  if (d.done) {
    const { v } = findVariant(d.done);
    dialog(`<h2>Veröffentlichung bestätigen</h2><p>Erst bestätigen, wenn der Beitrag auf ${pf(v.platform).name} wirklich online ist.</p><label for="dlurl">Link zum Beitrag (optional)</label><input id="dlurl" name="url" type="url" placeholder="https://…">`,
      (fd) => { v.status = "published"; v.url = String(fd.get("url") || ""); v.at = new Date().toISOString(); save(); render(); toast("Als veröffentlicht markiert"); });
    return;
  }
  if (d.sched) {
    const { v } = findVariant(d.sched); const def = new Date(Date.now() + 864e5); def.setMinutes(0);
    dialog(`<h2>Veröffentlichung planen</h2><label for="dlat">Zeitpunkt</label><input id="dlat" name="at" type="datetime-local" value="${localInputValue(def)}" required>
      <p class="small muted" style="margin-top:8px">${API.includes(v.platform) ? "Wird zur geplanten Zeit automatisch hochgeladen (nach Kontoverbindung)." : "Zur geplanten Zeit erscheint der Beitrag als „Manuelle Aktion erforderlich“."}</p>`,
      (fd) => { const at = new Date(String(fd.get("at"))); if (isNaN(at)) return false; v.status = "scheduled"; v.at = at.toISOString(); save(); render(); toast("Geplant"); });
    return;
  }
  if (d.unsched) { const { v } = findVariant(d.unsched); v.status = "draft"; v.at = null; save(); render(); return; }
  if (d.undo) { const { v } = findVariant(d.undo); v.status = "draft"; v.at = null; v.url = ""; save(); render(); return; }
  if (d.ppf) { t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") === "true" ? "false" : "true"); return; }
  if (d.delmem) { const [pid, mid] = d.delmem.split(":"); const p = state.projects.find((x) => x.id === pid); p.memory = p.memory.filter((m) => m.id !== mid); save(); render(); return; }
  if (t.id === "newproj") { state.projects.push({ id: uid(), name: "Neues Projekt", description: "", audience: "", signature: "", hashtags: [], links: [], platforms: ["instagram"], memory: [] }); save(); render(); return; }
  if (t.id === "reset") { dialog(`<h2>Zurücksetzen?</h2><p>Alle Demo-Eingaben werden gelöscht.</p>`, () => { state = seed(); save(); go("uebersicht"); toast("Zurückgesetzt"); }); return; }
});

function readQuick() {
  const q = state.quick; if (!q) return;
  if ($("#qbody")) { q.title = $("#qtitle").value; q.body = $("#qbody").value; q.style = $("#qstyle").value; q.sources = $("#qsrc").value; q.coop = $("#qcoop").checked; }
}

document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.id === "file" && t.files[0]) { const { url, m } = await readMedia(t.files[0]); mediaUrls.quick = url; state.quick.media = m; save(); render(); return; }
  if (t.id === "proj") { const p = state.projects.find((x) => x.id === t.value); state.quick.projectId = p.id; state.quick.platforms = [...p.platforms]; save(); render(); return; }
  if (t.dataset.fmt) { const { c, v } = findVariant(t.dataset.fmt); v.format = t.value; v.ack = []; save(); render(); return; }
  if (t.dataset.ack) { const [vid, iid] = t.dataset.ack.split(":"); const { v } = findVariant(vid); v.ack = t.checked ? [...v.ack, iid] : v.ack.filter((x) => x !== iid); save(); rerenderVariant(vid); return; }
  if (t.id === "cbody") { findContent(state.openId).body = t.value; save(); }
  if (t.dataset.field) rerenderVariant(t.dataset.v);
});

document.addEventListener("input", (e) => {
  const t = e.target; if (!t.dataset.field) { if (t.id?.startsWith("q")) readQuick(); return; }
  const { v } = findVariant(t.dataset.v);
  if (t.dataset.field === "hashtags") v.hashtags = t.value.split(/[\s,]+/).map((h) => h.replace(/^#+/, "")).filter(Boolean);
  else v[t.dataset.field] = t.value;
  save();
  if (t.dataset.field === "caption") {
    const f = L.formatDef(v.platform, v.format); const len = L.countChars(v.caption); const el = $("#cnt-" + v.id);
    if (el) { el.textContent = `${len} / ${f.text.captionMax} Zeichen${f.text.verified ? "" : " (Grenze nicht offiziell bestätigt)"}`; el.classList.toggle("over", len > f.text.captionMax); }
  }
});

function rerenderVariant(id) {
  const { c, v } = findVariant(id); const el = $("#v-" + id); if (!el) return;
  const active = document.activeElement?.id; const pos = document.activeElement?.selectionStart;
  const wasOpen = el.querySelector("details")?.open;
  el.outerHTML = variantCard(c, v);
  const det = $("#v-" + id + " details"); if (det && wasOpen) det.open = true;
  if (active && $("#" + active)) { const a = $("#" + active); a.focus(); if (pos != null && a.setSelectionRange) try { a.setSelectionRange(pos, pos); } catch {} }
}

document.addEventListener("submit", (e) => {
  const f = e.target;
  if (f.dataset.proj) {
    e.preventDefault(); const p = state.projects.find((x) => x.id === f.dataset.proj); const fd = new FormData(f);
    p.name = String(fd.get("name")).trim() || p.name; p.description = String(fd.get("description")); p.signature = String(fd.get("signature"));
    p.hashtags = String(fd.get("hashtags")).split(/[\s,]+/).map((h) => h.replace(/^#+/, "")).filter(Boolean);
    p.links = String(fd.get("links")).split(/[\s,]+/).filter(Boolean);
    p.platforms = [...f.querySelectorAll("[data-ppf][aria-pressed=true]")].map((b) => b.dataset.ppf);
    save(); render(); toast("Projekt gespeichert");
  }
  if (f.dataset.mem) {
    e.preventDefault(); const p = state.projects.find((x) => x.id === f.dataset.mem); const fd = new FormData(f);
    const content = String(fd.get("content")).trim(); if (!content) return;
    p.memory.push({ id: uid(), kind: String(fd.get("kind")), content, source: "Eigene Eingabe, " + new Date().toLocaleDateString("de-DE") }); save(); render();
  }
});

addEventListener("hashchange", () => { $("#layer").innerHTML = ""; render(true); });
addEventListener("keydown", (e) => { if (e.key === "Escape") $("#layer").innerHTML = ""; });

function start(data) {
  state = data && data.projects ? data : load();
  window.claude?.hot?.snapshot?.(() => state);
  render();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
}
