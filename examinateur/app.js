// Application examinateur : codes et étiquettes, saisie des codes de clôture, scan QR, notes par EC, export.
import { makeCodeList, checkCode, normalizeCode, decodeClosingResult, readPayload, gradeExam, closingCode, round, fmt } from "../shared/core.js";
import * as C31 from "../gim31/content31.js";
import * as C33 from "../gim33/content33.js";

const UES = {
  "31": { mod: C31, name: "GIM31 · Outils et application de la maintenance", coef: { 311: 1, 312: 1, 313: 2, 314: 2 }, wAuto: { 311: 0.7, 312: 0.7, 313: 0.7, 314: 0.7 } },
  "33": { mod: C33, name: "GIM33 · Spécialisation en mécanique et thermique", coef: { 331: 2, 332: 2, 333: 2, 334: 2 }, wAuto: { 331: 0.3, 332: 0.7, 333: 0.7, 334: 0.6 } },
};
const manualLabel = ec => ec === "331" ? "plan" : "copie";
const KEY = "gimexam-examinateur";
let db = JSON.parse(localStorage.getItem(KEY) || "null") || { codes: { "31": [], "33": [] }, rows: { "31": {}, "33": {} } };
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let view = "codes", ueView = "33";

function row(ue, code) { return db.rows[ue][code] ??= { code, matricule: "", nom: "", closing: "", auto: null, manual: {}, qr: null }; }

function hasGrave314(r) {
  if (r.grave314 || r.qr?.grave314) return true;
  if (r.qr?.grave314 === undefined && r.qr?.integrity && r.qr.answers)
    return gradeExam(C31.build(r.code), r.qr.answers)['314'].grave314;
  return false;
}

function finalNotes(ue, r) {
  const U = UES[ue], out = {};
  let s = 0, c = 0, complete = true;
  for (const ec of U.mod.ECS) {
    const a = r.auto?.[ec], m = parseFloat(String(r.manual[ec] ?? "").replace(",", "."));
    if (a === undefined || a === null || isNaN(m)) { out[ec] = null; complete = false; continue; }
    out[ec] = round(U.wAuto[ec] * a + (1 - U.wAuto[ec]) * m, 2);
    if (ec === "314" && hasGrave314(r)) out[ec] = Math.min(8, out[ec]);
    s += out[ec] * U.coef[ec]; c += U.coef[ec];
  }
  out.ue = complete ? round(s / c, 2) : null;
  return out;
}

function render() {
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.v === view && (!b.dataset.u || b.dataset.u === ueView)));
  const main = $("#main");
  if (view === "codes") return renderCodes(main);
  if (view === "res") return renderResults(main);
  if (view === "save") return renderSave(main);
}

function renderCodes(main) {
  main.innerHTML = `<h2>Codes candidats et étiquettes</h2>
  <p class="muted">Générez la liste <b>une seule fois</b> par UE, sauvegardez-la (onglet Sauvegarde) puis imprimez les étiquettes. Format conseillé : planches A4 de 24 étiquettes (3 × 8, 70 × 37 mm).</p>
  ${["31", "33"].map(ue => `<div class="item"><h3>${UES[ue].name}</h3>
    <p>${db.codes[ue].length} codes en mémoire.</p>
    <div class="pickrow"><input id="n${ue}" type="number" value="180" min="1" max="999" style="width:6em">
    <button data-gen="${ue}">${db.codes[ue].length ? "Ajouter" : "Générer"} des codes</button>
    <button data-print="${ue}" ${db.codes[ue].length ? "" : "disabled"}>Imprimer les étiquettes</button>
    <button data-csv="${ue}" ${db.codes[ue].length ? "" : "disabled"}>Exporter la liste (CSV)</button></div></div>`).join("")}`;
  main.querySelectorAll("[data-gen]").forEach(b => b.onclick = () => {
    const ue = b.dataset.gen, n = +$(`#n${ue}`).value || 0;
    const fresh = makeCodeList(ue, n + db.codes[ue].length).filter(c => !db.codes[ue].includes(c)).slice(0, n);
    db.codes[ue].push(...fresh); save(); render();
  });
  main.querySelectorAll("[data-print]").forEach(b => b.onclick = () => printLabels(b.dataset.print));
  main.querySelectorAll("[data-csv]").forEach(b => b.onclick = () => download(`codes_GIM${b.dataset.csv}.csv`, "﻿N°;Code\n" + db.codes[b.dataset.csv].map((c, i) => `${i + 1};${c}`).join("\n")));
}

function printLabels(ue) {
  const w = window.open("", "_blank");
  const cells = db.codes[ue].map(c => `<div class="lab"><small>DUT GIM 2 · Examen TP S3 · 17/12/2026</small><b>GIM${ue}</b><span>${c}</span><small>Code à saisir dans le simulateur</small></div>`).join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Étiquettes GIM${ue}</title><style>
  @page{size:A4;margin:8mm 5mm}body{margin:0;font-family:Arial,sans-serif}
  .grid{display:grid;grid-template-columns:repeat(3,70mm);grid-auto-rows:37mm;justify-content:center}
  .lab{border:1px dashed #bbb;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1mm;break-inside:avoid}
  .lab b{font-size:13pt}.lab span{font:bold 20pt monospace;letter-spacing:1px}.lab small{font-size:7pt;color:#444}
  </style></head><body><div class="grid">${cells}</div><script>setTimeout(()=>print(),300)<\/script></body></html>`);
  w.document.close();
}

function renderResults(main) {
  const ue = ueView, U = UES[ue], ecs = U.mod.ECS;
  const codes = Object.keys(db.rows[ue]).sort();
  main.innerHTML = `<h2>Résultats ${U.name}</h2>
  <div class="item"><h3>Saisir un candidat</h3>
   <div class="pickrow"><input id="code" placeholder="${ue}-XXXX-XX" class="code" style="max-width:12em">
   <input id="closing" placeholder="Code de clôture" class="code" style="max-width:12em">
   <button class="primary" id="add">Enregistrer</button><button id="scan">Scanner le QR</button></div>
   <p id="msg" class="hint"></p></div>
  <div id="cam" hidden><video id="video" playsinline style="width:100%;max-width:420px;border-radius:8px"></video><p class="hint">Visez le QR affiché sur le téléphone du candidat.</p><button id="stop">Arrêter</button></div>
  <p class="muted">Note EC = ${ecs.map(ec => `${ec} : ${Math.round(U.wAuto[ec] * 100)} % auto + ${Math.round((1 - U.wAuto[ec]) * 100)} % ${manualLabel(ec)}`).join(" · ")}. Moyenne UE pondérée par les coefficients (${ecs.map(ec => U.coef[ec]).join("-")}).</p>
  <div style="overflow-x:auto"><table class="res"><tr><th>Code</th><th>Matricule</th><th>Nom</th><th>QR</th>${ecs.map(ec => `<th>${ec}<br><small>auto</small></th><th>${ec}<br><small>${manualLabel(ec)}</small></th><th>${ec}<br><small>note</small></th>`).join("")}<th>UE</th><th></th></tr>
  ${codes.map(code => { const r = db.rows[ue][code], f = finalNotes(ue, r); return `<tr data-code="${code}">
   <td class="mono">${code}</td><td><input data-f="matricule" value="${esc(r.matricule)}" size="9"></td><td><input data-f="nom" value="${esc(r.nom)}" size="18"></td>
   <td title="${esc(r.qr ? JSON.stringify(r.qr.events) : "")}">${r.qr ? (r.qr.integrity ? "✓" : "⚠") + (r.qr.flags ? " ⚑" : "") : "–"}</td>
   ${ecs.map(ec => `<td>${r.auto?.[ec] ?? "–"}</td><td><input data-m="${ec}" value="${esc(r.manual[ec] ?? "")}" size="3"></td><td><b>${f[ec] ?? "–"}</b>${ec === "314" && hasGrave314(r) ? "<small> · plafond 8/20</small>" : ""}</td>`).join("")}
   <td><b>${f.ue ?? "–"}</b></td><td><button class="small ghost" data-del="${code}">×</button></td></tr>`; }).join("")}
  </table></div>
  <div class="pickrow"><button id="csv" class="primary">Exporter les notes (CSV pour Excel)</button></div>`;
  $("#add").onclick = () => addClosing(ue);
  $("#closing").onkeydown = e => { if (e.key === "Enter") addClosing(ue); };
  $("#scan").onclick = () => scan(ue);
  main.querySelectorAll("tr[data-code] input").forEach(inp => inp.onchange = () => {
    const r = row(ue, inp.closest("tr").dataset.code);
    if (inp.dataset.f) r[inp.dataset.f] = inp.value.trim(); else r.manual[inp.dataset.m] = inp.value.trim();
    save(); render();
  });
  main.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { if (b.dataset.armed) { delete db.rows[ue][b.dataset.del]; save(); render(); } else { b.dataset.armed = 1; b.textContent = "Supprimer ?"; } });
  $("#csv").onclick = () => exportCsv(ue);
}

function addClosing(ue) {
  const code = normalizeCode($("#code").value), say = t => { $("#msg").textContent = t; };
  const err = checkCode(code, ue);
  if (err) return say(err);
  const result = decodeClosingResult(code, $("#closing").value);
  if (!result) return say("Code de clôture invalide : vérifiez la recopie sur la copie.");
  const r = row(ue, code);
  const { notes } = result;
  r.grave314 = result.grave314;
  r.closing = $("#closing").value.trim().toUpperCase();
  r.auto = Object.fromEntries(UES[ue].mod.ECS.map((ec, i) => [ec, notes[i]]));
  let text = `${code} enregistré : ${UES[ue].mod.ECS.map((ec, i) => `${ec} ${fmt(notes[i], 1)}`).join(" · ")}`;
  if (db.codes[ue].length && !db.codes[ue].includes(code)) text = "⚠ Code absent de la liste imprimée (code inventé ?). " + text;
  if (r.qr?.auto && UES[ue].mod.ECS.some(ec => r.qr.auto[ec] !== r.auto[ec])) text = "⚠ Le code de clôture diffère du QR scanné : vérifier. " + text;
  save(); render(); say(text); $("#code").focus();
}

async function scan(ue) {
  const cam = $("#cam"), video = $("#video"); cam.hidden = false;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); }
  catch { $("#msg").textContent = "Caméra indisponible (autorisation refusée ou page non sécurisée)."; cam.hidden = true; return; }
  video.srcObject = stream; await video.play();
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
  let on = true;
  const stop = () => { on = false; stream.getTracks().forEach(t => t.stop()); cam.hidden = true; };
  $("#stop").onclick = stop;
  const loop = () => {
    if (!on) return;
    if (video.readyState >= 2) {
      cv.width = video.videoWidth; cv.height = video.videoHeight; g.drawImage(video, 0, 0);
      const res = window.jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
      if (res?.data) { stop(); ingestQr(ue, res.data); return; }
    }
    requestAnimationFrame(loop);
  };
  loop();
}

function ingestQr(ue, text) {
  const msg = $("#msg");
  let p;
  try { p = readPayload(text); } catch { msg.textContent = "QR illisible."; return; }
  if (p.u !== ue) { msg.textContent = `Ce QR appartient à GIM${p.u}.`; return; }
  const exam = UES[ue].mod.build(p.c);
  const g = gradeExam(exam, p.a);
  const auto = Object.fromEntries(UES[ue].mod.ECS.map(ec => [ec, g[ec]?.note ?? 0]));
  const r = row(ue, p.c);
  r.qr = { grave314: !!(p.integrity && g['314']?.grave314), integrity: p.integrity, t: p.t, extra: p.x, events: p.e, auto, flags: (p.e?.sortie || 0) + (p.e?.["en-ligne"] || 0) + (p.e?.horloge || 0) > 0, answers: p.a };
  if (!r.auto) { r.auto = auto; r.closing = closingCode(p.c, UES[ue].mod.ECS.map(ec => auto[ec]), r.qr.grave314); }
  save(); render();
  $("#msg").textContent = `${p.c} scanné ${p.integrity ? "(intégrité ✓)" : "(⚠ intégrité douteuse)"} · ${Math.round(p.t / 60)} min · sorties ${p.e?.sortie || 0} · connexions ${p.e?.["en-ligne"] || 0} · ${UES[ue].mod.ECS.map(ec => `${ec} ${auto[ec]}`).join(" · ")}`;
}

function exportCsv(ue) {
  const U = UES[ue], ecs = U.mod.ECS;
  const head = ["Code", "Matricule", "Nom", ...ecs.flatMap(ec => [`${ec} auto`, `${ec} ${manualLabel(ec)}`, `${ec} note/20`]), `Moyenne GIM${ue}`, "Sorties appli", "Connexions"];
  const lines = Object.values(db.rows[ue]).sort((a, b) => (a.nom || a.code).localeCompare(b.nom || b.code)).map(r => {
    const f = finalNotes(ue, r);
    return [r.code, r.matricule, r.nom, ...ecs.flatMap(ec => [r.auto?.[ec], r.manual[ec], f[ec]]), f.ue, r.qr?.events?.sortie ?? "", r.qr?.events?.["en-ligne"] ?? ""]
      .map(v => v === null || v === undefined ? "" : String(v).replace(".", ",")).join(";");
  });
  download(`Notes_TP_GIM${ue}_${new Date().toISOString().slice(0, 10)}.csv`, "﻿" + head.join(";") + "\n" + lines.join("\n"));
}

function renderSave(main) {
  const n31 = Object.keys(db.rows["31"]).length, n33 = Object.keys(db.rows["33"]).length;
  main.innerHTML = `<h2>Sauvegarde</h2>
  <p>${db.codes["31"].length} codes GIM31, ${db.codes["33"].length} codes GIM33 · ${n31} résultats GIM31, ${n33} résultats GIM33.</p>
  <p class="muted">Exportez après chaque créneau, sur deux supports (téléphone et clé USB ou ordinateur).</p>
  <div class="pickrow"><button class="primary" id="exp">Exporter tout (JSON)</button><label class="opt">Importer une sauvegarde <input type="file" id="imp" accept=".json"></label></div>
  <p id="msg" class="hint"></p>`;
  $("#exp").onclick = () => download(`Sauvegarde_examinateur_${new Date().toISOString().slice(0, 16).replace(":", "h")}.json`, JSON.stringify(db));
  $("#imp").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const inc = JSON.parse(await f.text());
      for (const ue of ["31", "33"]) {
        inc.codes?.[ue]?.forEach(c => { if (!db.codes[ue].includes(c)) db.codes[ue].push(c); });
        for (const [c, r] of Object.entries(inc.rows?.[ue] || {})) {
          const cur = db.rows[ue][c];
          db.rows[ue][c] = cur ? { ...r, ...cur, manual: { ...r.manual, ...cur.manual }, qr: cur.qr || r.qr, auto: cur.auto || r.auto } : r;
        }
      }
      save(); $("#msg").textContent = "Import terminé (les saisies locales sont conservées en cas de conflit).";
    } catch { $("#msg").textContent = "Fichier invalide."; }
  };
}

function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: name.endsWith(".json") ? "application/json" : "text/csv;charset=utf-8" }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

document.querySelectorAll("nav button").forEach(b => b.onclick = () => { view = b.dataset.v; if (b.dataset.u) ueView = b.dataset.u; render(); });
render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
