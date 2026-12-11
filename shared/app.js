// Interface commune des simulateurs d'examen (candidat). Aucune correction affichée.
import { normalizeCode, checkCode, makeCode, gradeExam, closingCode, payload, hash32, fmt } from "./core.js";
import qrcode from "./vendor/qrcode.mjs";
import { drawSpectra } from "./chart.js";

const $ = (sel, root = document) => root.querySelector(sel);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v !== undefined && v !== null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};

export function startApp(cfg) {
  const KEY = `gimexam:${cfg.ue}`;
  const root = $("#app");
  let state = null, exam = null, timerId = null, scene = null, armed = null, activeEc = null;

  const load = code => JSON.parse(localStorage.getItem(`${KEY}:${code}`) || "null");
  const save = () => { if (state) localStorage.setItem(`${KEY}:${state.code}`, JSON.stringify(state)); };
  const setCurrent = code => localStorage.setItem(KEY, code || "");
  const log = (k, extra = {}) => { if (!state) return; state.events.push({ k, t: Math.round(state.elapsedMs / 1000), ...extra }); save(); };

  // ---------- Modale interne (pas d'alert/confirm du navigateur) ----------
  function modal(title, body, buttons) {
    return new Promise(resolve => {
      const box = h("div", { class: "modal" }, h("div", { class: "modal-card" },
        h("h3", {}, title), typeof body === "string" ? h("div", { html: body }) : body,
        h("div", { class: "modal-actions" }, buttons.map(([label, val, cls]) =>
          h("button", { class: cls || "", onclick: () => { box.remove(); resolve(val); } }, label)))));
      document.body.append(box);
    });
  }

  // ---------- Écrans ----------
  function header(extra) {
    return h("header", { class: "top" },
      h("div", { class: "brand", onclick: secretTap }, h("b", {}, `GIM${cfg.ue}`), h("span", {}, cfg.short)),
      extra || h("span", { class: "ver" }, cfg.version));
  }

  function home() {
    stopTimer();
    const cur = localStorage.getItem(KEY);
    const resume = cur ? load(cur) : null;
    root.replaceChildren(header(),
      h("main", { class: "home" },
        h("h1", {}, cfg.title),
        h("p", { class: "muted" }, `Examen de TP · DUT GIM 2 · Semestre 3 · ${cfg.version}`),
        h("div", { class: "ready" }, navigator.onLine ? "⚠ Connexion active : passez en mode avion avant l'épreuve." : "✓ Hors ligne : prêt pour l'épreuve."),
        resume && !resume.closed ? h("button", { class: "primary big", onclick: () => open(resume.code) }, `Reprendre l'épreuve ${resume.code}`) : null,
        resume && resume.closed ? h("button", { class: "big", onclick: () => open(resume.code) }, `Revoir la clôture ${resume.code}`) : null,
        h("button", { class: resume ? "big" : "primary big", onclick: enterCode }, "Commencer l'examen (code de ma copie)"),
        h("button", { class: "big ghost", onclick: training }, "Mode entraînement"),
        h("details", {}, h("summary", {}, "Consignes / Instructions"), h("div", { html: cfg.rules }))));
  }

  async function enterCode() {
    const input = h("input", { class: "code", placeholder: `${cfg.ue}-XXXX-XX`, autocapitalize: "characters", autocomplete: "off" });
    const err = h("p", { class: "err" });
    const body = h("div", {}, h("p", {}, "Saisissez le code imprimé sur l'étiquette de votre copie anonyme."), input, err);
    setTimeout(() => input.focus(), 50);
    const go = await modal("Code candidat", body, [["Annuler", false, "ghost"], ["Valider", true, "primary"]]);
    if (!go) return;
    const code = normalizeCode(input.value);
    const e = checkCode(code, cfg.ue);
    if (e) { await modal("Code refusé", e, [["Recommencer", 1, "primary"]]); return enterCode(); }
    const existing = load(code);
    if (existing) return open(code);
    // Clé de créneau
    const k = h("input", { class: "code", placeholder: "Clé annoncée par l'examinateur", autocapitalize: "characters" });
    const body2 = h("div", {}, h("p", { html: `Code <b>${code}</b> accepté.<br>Saisissez la <b>clé de créneau</b> annoncée au début de l'épreuve. Le chronomètre (${cfg.durationMin} min) démarre ensuite.` }), k);
    const ok = await modal("Clé de créneau", body2, [["Annuler", false, "ghost"], ["Démarrer", true, "primary"]]);
    if (!ok) return;
    const kh = hash32("slot|" + k.value.trim().toUpperCase());
    if (!cfg.slotKeys.includes(kh)) { await modal("Clé incorrecte", "Vérifiez la clé écrite au tableau.", [["OK", 1, "primary"]]); return; }
    create(code, false, k.value.trim().toUpperCase());
  }

  function training() {
    const code = makeCode(cfg.ue);
    create(code, true, "ENTRAINEMENT");
  }

  function create(code, isTraining, slot) {
    state = { v: 1, ue: cfg.ue, code, training: isTraining, slot, startedAt: Date.now(), lastTick: Date.now(), elapsedMs: 0, extraMs: 0,
      answers: {}, locked: {}, events: [], closed: false, version: cfg.version };
    save(); setCurrent(code); open(code);
  }

  function open(code) {
    state = load(code);
    if (!state) return home();
    setCurrent(code);
    exam = cfg.build(code);
    if (state.closed) return closing();
    tick();
    if (state.closed) return;
    startTimer();
    activeEc = activeEc && exam.blocks.some(b => b.ec === activeEc) ? activeEc : exam.blocks[0].ec;
    renderExam();
  }

  // ---------- Chronomètre ----------
  const limitMs = () => cfg.durationMin * 60000 + (state.extraMs || 0);
  function startTimer() {
    stopTimer();
    timerId = setInterval(tick, 1000);
  }
  function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
  function tick() {
    if (!state || state.closed) return;
    const now = Date.now();
    let d = now - state.lastTick;
    if (d < 0 || d > 15 * 60000) { log("horloge", { d: Math.round(d / 1000) }); d = Math.max(0, d); }
    state.elapsedMs += d; state.lastTick = now;
    const left = limitMs() - state.elapsedMs;
    const t = $("#timer");
    if (t) { t.textContent = clock(Math.max(0, left)); t.classList.toggle("warn", left < 10 * 60000); }
    if (state.elapsedMs % 10000 < 1000) save();
    if (left <= 0) { log("fin-temps"); finish(true); }
  }
  const clock = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

  document.addEventListener("visibilitychange", () => { if (state && !state.closed && document.hidden) log("sortie"); if (state && !document.hidden) { state.lastTick = state.lastTick || Date.now(); } });
  window.addEventListener("online", () => { if (state && !state.closed) { log("en-ligne"); const b = $("#netwarn"); if (b) b.hidden = false; } });
  window.addEventListener("offline", () => { const b = $("#netwarn"); if (b) b.hidden = true; });

  // ---------- Vue d'examen ----------
  function isLocked(ec) { return !!state.locked[ec]; }
  function isAvailable(block) { return !(block.requires || []).some(ec => !isLocked(ec)); }

  function renderExam() {
    const tabs = h("nav", { class: "tabs" }, exam.blocks.map(b => h("button", {
      class: `tab ${b.ec === activeEc ? "on" : ""} ${isLocked(b.ec) ? "done" : ""} ${isAvailable(b) ? "" : "wait"}`,
      onclick: () => { activeEc = b.ec; armed = null; renderExam(); }
    }, h("b", {}, b.ec), h("small", {}, isLocked(b.ec) ? "remis ✓" : isAvailable(b) ? `${b.minutes} min` : "verrouillé"))));
    const block = exam.blocks.find(b => b.ec === activeEc);
    root.replaceChildren(
      header(h("div", { class: "hdr-right" }, h("span", { class: "cand" }, state.training ? "ENTRAÎNEMENT" : state.code), h("span", { id: "timer", class: "timer", onclick: secretTap }, clock(limitMs() - state.elapsedMs)))),
      h("div", { id: "netwarn", class: "netwarn", hidden: navigator.onLine ? false : true }, "Connexion détectée : activez le mode avion. Cet événement est enregistré."),
      tabs, h("main", { class: "exam" }, blockView(block)),
      h("footer", { class: "foot" }, h("button", { class: "ghost", onclick: () => finish(false) }, "Terminer l'épreuve et clôturer")));
    window.scrollTo(0, 0);
    requestAnimationFrame(() => drawSpectra(root));
  }

  function blockView(b) {
    const wrap = h("section", { class: "block" });
    wrap.append(h("h2", {}, `${b.ec} · ${b.title}`), h("p", { class: "muted" }, `Durée indicative ${b.minutes} min · ${b.items.reduce((s, i) => s + i.points, 0)} points`));
    if (!isAvailable(b)) {
      wrap.append(h("div", { class: "info", html: b.lockedText || `Ce bloc s'ouvre après la remise de ${b.requires.join(" et ")}.` }));
      return wrap;
    }
    if (b.intro) wrap.append(h("div", { class: "intro", html: typeof b.intro === "function" ? b.intro(state) : b.intro }));
    if (b.scene && cfg.scenes?.[b.scene.kind]) {
      const host = h("div", { class: "scene" });
      const readout = h("div", { class: "readout" }, "Touchez un élément de l'installation. Faites glisser pour tourner, pincez pour zoomer.");
      wrap.append(host, readout);
      queueMicrotask(() => {
        scene?.dispose?.();
        scene = cfg.scenes[b.scene.kind](host, b.scene.params, obj => onPick(obj, readout));
      });
    } else { scene?.dispose?.(); scene = null; }
    const locked = isLocked(b.ec);
    b.items.forEach((it, n) => wrap.append(itemView(it, n + 1, locked)));
    if (!locked) wrap.append(h("button", { class: "primary big", onclick: () => submitBlock(b) }, `Remettre l'EC ${b.ec}`));
    else wrap.append(h("div", { class: "info" }, "EC remis : réponses verrouillées."));
    return wrap;
  }

  function setAnswer(id, v) { if (isLockedItem(id)) return; state.answers[id] = v; save(); }
  function isLockedItem(id) {
    const b = exam.blocks.find(b => b.items.some(i => i.id === id));
    return b && isLocked(b.ec);
  }

  function itemView(it, n, locked) {
    const v = state.answers[it.id];
    const box = h("div", { class: "item", id: `it-${it.id}` }, h("div", { class: "q" }, h("span", { class: "num" }, `${n}.`), h("span", { html: it.prompt }), h("span", { class: "pts" }, `${it.points} pt${it.points > 1 ? "s" : ""}`)));
    const dis = locked ? { disabled: true } : {};
    switch (it.type) {
      case "num": {
        const inp = h("input", { type: "text", inputmode: "decimal", value: v ?? "", placeholder: "valeur", ...dis, oninput: e => setAnswer(it.id, e.target.value.trim()) });
        box.append(h("div", { class: "numrow" }, inp, h("span", { class: "unit", html: it.unit || "" })));
        break;
      }
      case "mcq":
        box.append(h("div", { class: "opts" }, it.options.map((o, i) => h("label", { class: "opt" },
          h("input", { type: "radio", name: it.id, checked: v === i, ...dis, onchange: () => setAnswer(it.id, i) }), h("span", { html: o })))));
        break;
      case "multi": {
        const sel = new Set(v || []);
        box.append(h("p", { class: "hint" }, "Plusieurs réponses possibles. Une mauvaise réponse annule une bonne."));
        box.append(h("div", { class: "opts" }, it.options.map((o, i) => h("label", { class: "opt" },
          h("input", { type: "checkbox", checked: sel.has(i), ...dis, onchange: e => { e.target.checked ? sel.add(i) : sel.delete(i); setAnswer(it.id, [...sel].sort((a, b) => a - b)); } }), h("span", { html: o })))));
        break;
      }
      case "order": {
        let cur = v ? [...v] : it.options.map((_, i) => i);
        const list = h("ol", { class: "order" });
        const draw = () => {
          list.replaceChildren(...cur.map((oi, pos) => h("li", {}, h("span", { html: it.options[oi] }),
            locked ? null : h("span", { class: "mv" },
              h("button", { onclick: () => { if (pos > 0) { [cur[pos - 1], cur[pos]] = [cur[pos], cur[pos - 1]]; setAnswer(it.id, [...cur]); draw(); } } }, "▲"),
              h("button", { onclick: () => { if (pos < cur.length - 1) { [cur[pos + 1], cur[pos]] = [cur[pos], cur[pos + 1]]; setAnswer(it.id, [...cur]); draw(); } } }, "▼")))));
        };
        draw();
        box.append(h("p", { class: "hint" }, v ? "Ordre enregistré." : "Classez avec ▲ ▼. Si l'ordre affiché vous convient, validez-le."), list,
          locked ? null : h("button", { class: "small", onclick: e => { setAnswer(it.id, [...cur]); e.target.previousSibling.previousSibling.textContent = "Ordre enregistré."; } }, "Valider cet ordre"));
        break;
      }
      case "pick": {
        const lab = h("span", { class: "picked" }, v ? `Désigné : ${labelOf(v)}` : "Rien de désigné");
        box.append(h("div", { class: "pickrow" }, lab, locked ? null : h("button", { class: "small", onclick: () => { armed = { it, lab, mode: "pick" }; flash("Touchez l'élément dans la vue 3D."); document.querySelector(".scene")?.scrollIntoView({ behavior: "smooth", block: "center" }); } }, "Désigner dans la vue 3D")));
        break;
      }
      case "seq": {
        const list = h("ol", { class: "seq" });
        const draw = () => list.replaceChildren(...(state.answers[it.id] || []).map(a => h("li", {}, it.actionLabel(a))));
        draw();
        box.append(h("p", { class: "hint", html: it.hint || "Touchez les éléments dans la vue 3D et choisissez l'action. Chaque action est enregistrée dans l'ordre." }), list,
          locked ? null : h("div", { class: "pickrow" },
            h("button", { class: "small", onclick: () => { armed = { it, mode: "seq", draw }; flash("Mode intervention actif : touchez un élément."); document.querySelector(".scene")?.scrollIntoView({ behavior: "smooth", block: "center" }); } }, "Agir dans la vue 3D"),
            h("button", { class: "small ghost", onclick: async () => { if (await modal("Effacer la séquence ?", "La séquence enregistrée sera effacée. L'effacement est noté.", [["Non", false, "ghost"], ["Effacer", true, "primary"]])) { state.answers[it.id] = []; log("efface-seq", { id: it.id }); save(); draw(); } } }, "Recommencer")));
        break;
      }
      case "info":
        break;
    }
    return box;
  }

  function labelOf(id) { return exam.labels?.[id] || id; }

  async function onPick(obj, readout) {
    const id = obj.pickId;
    readout.innerHTML = obj.reading ? `<b>${labelOf(id)}</b> · ${obj.reading}` : `<b>${labelOf(id)}</b>`;
    if (!armed) return;
    if (armed.mode === "pick") {
      setAnswer(armed.it.id, id);
      armed.lab.textContent = `Désigné : ${labelOf(id)}`;
      armed = null;
      flash("Élément enregistré.");
    } else if (armed.mode === "seq") {
      const acts = armed.it.actions[id];
      if (!acts) { flash("Aucune action possible sur cet élément."); return; }
      const choice = await modal(labelOf(id), "Choisissez l'action :", [...acts.map(a => [a.label, a.code]), ["Annuler", null, "ghost"]]);
      if (!choice) return;
      const arr = state.answers[armed.it.id] || [];
      arr.push(choice);
      if (armed.it.cap?.(arr) != null) state.answers[armed.it.id + ':cap'] = armed.it.cap(arr);
      setAnswer(armed.it.id, arr); armed.draw();
      scene?.act?.(choice);
      const warn = armed.it.danger?.(arr);
      if (warn) { log("faute", { id: armed.it.id }); await modal("⚠ Incident de sécurité", warn, [["Continuer", 1, "primary"]]); }
    }
  }

  let flashT;
  function flash(msg) {
    let f = $("#flash"); if (!f) { f = h("div", { id: "flash", class: "flash" }); document.body.append(f); }
    f.textContent = msg; f.classList.add("on"); clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove("on"), 2200);
  }

  async function submitBlock(b) {
    const missing = b.items.filter(i => i.type !== "info" && (state.answers[i.id] === undefined || state.answers[i.id] === "" || (Array.isArray(state.answers[i.id]) && !state.answers[i.id].length))).length;
    const ok = await modal(`Remettre l'EC ${b.ec} ?`, `${missing ? `<p><b>${missing} question(s) sans réponse.</b></p>` : ""}<p>Après la remise, vous ne pourrez plus modifier les réponses de cet EC.</p>`, [["Revenir", false, "ghost"], ["Remettre", true, "primary"]]);
    if (!ok) return;
    state.locked[b.ec] = true; log("remise", { ec: b.ec }); save();
    if (exam.blocks.every(x => isLocked(x.ec))) return finish(true);
    const next = exam.blocks.find(x => !isLocked(x.ec) && isAvailable(x));
    if (next) activeEc = next.ec;
    renderExam();
  }

  async function finish(force) {
    if (!force) {
      const ok = await modal("Clôturer l'épreuve ?", "Tous les EC non remis seront remis en l'état. Cette action est définitive.", [["Revenir", false, "ghost"], ["Clôturer", true, "primary"]]);
      if (!ok) return;
    }
    exam.blocks.forEach(b => { state.locked[b.ec] = true; });
    state.closed = true; state.closedAt = Date.now(); log("cloture"); save();
    stopTimer(); scene?.dispose?.(); scene = null;
    closing();
  }

  function closing() {
    const g = gradeExam(exam, state.answers);
    const notes = cfg.ecs.map(ec => g[ec]?.note ?? 0);
    const cc = closingCode(state.code, notes, g['314']?.grave314);
    const qr = qrcode(0, "L"); qr.addData(payload(state)); qr.make();
    root.replaceChildren(header(),
      h("main", { class: "closing" },
        h("h1", {}, state.training ? "Entraînement terminé" : "Épreuve clôturée"),
        h("p", {}, "Recopiez sur votre copie ET sur la liste de présence :"),
        h("div", { class: "codes" }, h("div", {}, h("small", {}, "Code candidat"), h("b", {}, state.code)), h("div", {}, h("small", {}, "Code de clôture"), h("b", { class: "cc" }, cc))),
        state.training ? h("p", { class: "info" }, `Entraînement : notes automatiques ${cfg.ecs.map((ec, i) => `${ec} ${fmt(notes[i], 1)}/20`).join(" · ")}`) : null,
        h("div", { class: "qr", html: qr.createSvgTag({ cellSize: 3, margin: 2, scalable: true }) }),
        h("p", { class: "muted" }, "Ne fermez pas l'application : l'examinateur peut demander à scanner ce QR. Il reste disponible depuis l'écran d'accueil."),
        h("button", { class: "ghost", onclick: home }, "Écran d'accueil")));
  }

  // ---------- Panneau enseignant : 5 appuis rapides sur le titre ou le chrono ----------
  let taps = [];
  async function secretTap() {
    const now = Date.now(); taps = taps.filter(t => now - t < 1500); taps.push(now);
    if (taps.length < 5) return; taps = [];
    const pin = h("input", { type: "password", inputmode: "numeric", class: "code" });
    if (!await modal("Accès examinateur", pin, [["Annuler", false, "ghost"], ["Entrer", true, "primary"]])) return;
    if (hash32("pin|" + pin.value) !== cfg.pinHash) { flash("Code examinateur incorrect."); return; }
    if (!state) return flash("Aucune épreuve en cours.");
    const ecs = exam.blocks.filter(b => isLocked(b.ec)).map(b => [`Rouvrir ${b.ec}`, "open:" + b.ec]);
    const act = await modal(`Examinateur · ${state.code}`, `<p>Temps écoulé ${clock(state.elapsedMs)} · temps ajouté ${Math.round((state.extraMs || 0) / 60000)} min · sorties d'application ${state.events.filter(e => e.k === "sortie").length} · connexions ${state.events.filter(e => e.k === "en-ligne").length}</p>`,
      [["+10 min", "t10"], ["Tiers-temps (+33 min)", "t33"], ...ecs, state.closed ? ["Rouvrir l'épreuve", "reopen"] : null, ["Fermer", null, "ghost"]].filter(Boolean));
    if (!act) return;
    if (act === "t10" || act === "t33") { state.extraMs = (state.extraMs || 0) + (act === "t10" ? 10 : 33) * 60000; log("prof", { a: act }); }
    if (act.startsWith?.("open:")) { const ec = act.slice(5); state.locked[ec] = false; state.closed = false; log("prof", { a: act }); }
    if (act === "reopen") { state.closed = false; log("prof", { a: act }); }
    save(); open(state.code);
  }

  home();
}
