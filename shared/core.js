// Moteur commun des simulateurs d'examen TP S3 DUT GIM (IUT de Douala, 2026-2027).
// Code candidat, générateur déterministe, notation, code de clôture, charge utile QR.

export const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // 31 symboles, sans I, L, O, 0, 1
const SALT = "IUT-DLA-GIM-S3-2026";

export function hash32(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ (h2 << 3)) >>> 0;
}

function checkChars(ue, body) {
  const n = hash32(`${SALT}|${ue}|${body}`) % (ALPHABET.length * ALPHABET.length);
  return ALPHABET[Math.floor(n / ALPHABET.length)] + ALPHABET[n % ALPHABET.length];
}

// Normalise une saisie : majuscules, confusions courantes corrigées, tirets replacés.
export function normalizeCode(raw) {
  const s = String(raw || "").toUpperCase().replace(/[\s_.]/g, "").replace(/-/g, "")
    .replace(/O/g, "0").replace(/[IL]/g, "1");
  if (s.length !== 8) return null;
  return `${s.slice(0, 2)}-${s.slice(2, 6)}-${s.slice(6, 8)}`;
}

export function makeCode(ue, rnd = Math.random) {
  let body = "";
  for (let i = 0; i < 4; i++) body += ALPHABET[Math.floor(rnd() * ALPHABET.length)];
  return `${ue}-${body}-${checkChars(ue, body)}`;
}

// Retourne null si valide, sinon un message d'erreur.
export function checkCode(code, ue) {
  const m = /^(\d\d)-([A-Z0-9]{4})-([A-Z0-9]{2})$/.exec(code || "");
  if (!m) return "Format attendu : " + ue + "-XXXX-XX";
  if (m[1] !== ue) return `Ce code appartient à l'UE GIM${m[1]}. Utilisez le simulateur GIM${m[1]}.`;
  if ([...m[2]].some(c => !ALPHABET.includes(c))) return "Caractère invalide dans le code.";
  if (checkChars(ue, m[2]) !== m[3]) return "Code incorrect : vérifiez l'étiquette de votre copie.";
  return null;
}

export function makeCodeList(ue, n, seedText = "") {
  const rnd = rng(hash32(`${SALT}|list|${ue}|${seedText}|${Date.now()}`));
  const set = new Set();
  while (set.size < n) set.add(makeCode(ue, rnd));
  return [...set];
}

// Générateur pseudo-aléatoire déterministe (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Outils de tirage pour les générateurs de contenu.
export function dice(seedText) {
  const r = rng(hash32(SALT + "|" + seedText));
  const d = {
    r,
    float: (a, b) => a + (b - a) * r(),
    int: (a, b) => a + Math.floor((b - a + 1) * r()),
    step: (a, b, s) => Math.round((a + (b - a) * r()) / s) * s,
    pick: arr => arr[Math.floor(r() * arr.length)],
    shuffle: arr => { const c = [...arr]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; },
    sample: (arr, n) => d.shuffle(arr).slice(0, n),
  };
  return d;
}

export const round = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
export const fmt = (x, n = 2) => Number(round(x, n)).toLocaleString("fr-FR", { maximumFractionDigits: n });

// Prépare une question à choix unique avec propositions mélangées.
// options : tableau de libellés, le premier est la bonne réponse.
export function mcq(d, base, options) {
  const order = d.shuffle(options.map((_, i) => i));
  return { ...base, type: "mcq", options: order.map(i => options[i]), answer: order.indexOf(0) };
}
// Choix multiples : good et bad sont des listes de libellés.
export function multi(d, base, good, bad) {
  const all = d.shuffle([...good.map(t => [t, 1]), ...bad.map(t => [t, 0])]);
  return { ...base, type: "multi", options: all.map(x => x[0]), answer: all.map((x, i) => x[1] ? i : -1).filter(i => i >= 0) };
}
// Remise en ordre : steps dans le bon ordre, présentés mélangés.
export function order(d, base, steps) {
  let shown = d.shuffle(steps.map((_, i) => i));
  if (shown.every((v, i) => v === i)) shown = shown.reverse();
  return { ...base, type: "order", options: shown.map(i => steps[i]), answer: shown.map(i => i) };
}

// ---------- Notation ----------
export function parseNum(v) {
  if (v === undefined || v === null || v === "") return NaN;
  const normalized = String(v).replace(/\s/g, "").replace(",", ".");
  return normalized ? Number(normalized) : NaN;
}

// Retourne la fraction obtenue (0 à 1) pour un item.
export function scoreItem(item, value) {
  if (value === undefined || value === null || value === "") return 0;
  switch (item.type) {
    case "num": {
      const x = parseNum(value), a = item.answer;
      if (!isFinite(x)) return 0;
      const err = Math.abs(x - a) / Math.max(Math.abs(a), 1e-9);
      const tol = item.tol ?? 0.02;
      if (err <= tol) return 1;
      if (err <= 2.5 * tol) return 0.5;
      return 0;
    }
    case "mcq": case "pick":
      return Number(value) === item.answer || value === item.answer ? 1 : 0;
    case "multi": {
      const sel = new Set(value), good = new Set(item.answer);
      let ok = 0, bad = 0;
      sel.forEach(i => good.has(i) ? ok++ : bad++);
      return Math.max(0, (ok - bad) / good.size);
    }
    case "order": {
      // value : liste des indices d'options dans l'ordre choisi par le candidat.
      // Rang réel de chaque option = item.answer[index option].
      if (!Array.isArray(value) || value.length !== item.answer.length ||
          new Set(value).size !== value.length ||
          !value.every(i => Number.isInteger(i) && i >= 0 && i < item.answer.length)) return 0;
      const ranks = value.map(i => item.answer[i]);
      let pairs = 0, good = 0;
      for (let i = 0; i < ranks.length; i++) for (let j = i + 1; j < ranks.length; j++) { pairs++; if (ranks[i] < ranks[j]) good++; }
      const f = pairs ? good / pairs : 0;
      return f >= 0.999 ? 1 : Math.max(0, (f - 0.5) * 2) * 0.9; // ordre aléatoire = 0
    }
    case "seq":
      return item.score ? item.score(value) : 0;
    default: return 0;
  }
}

// Notes automatiques sur 20 par EC, avec détail par item.
export function gradeExam(exam, answers) {
  const byEc = {};
  for (const b of exam.blocks) for (const it of b.items) {
    const ec = it.ec || b.ec;
    byEc[ec] ??= { got: 0, max: 0, items: [], caps: [] };
    const f = scoreItem(it, answers[it.id]);
    byEc[ec].got += f * it.points;
    byEc[ec].max += it.points;
    byEc[ec].items.push({ id: it.id, f: round(f, 3), pts: it.points });
    if (it.type === "seq" && it.cap) { const cap = answers[it.id + ':cap'] ?? it.cap(answers[it.id]); if (cap !== null && cap !== undefined) byEc[ec].caps.push(cap); }
  }
  const out = {};
  for (const [ec, v] of Object.entries(byEc)) {
    let note = v.max ? 20 * v.got / v.max : 0;
    if (v.caps.length) note = Math.min(note, ...v.caps);
    out[ec] = { note: round(Math.round(note * 2) / 2, 1), items: v.items, grave314: ec === '314' && v.caps.includes(8) };
  }
  return out;
}

// ---------- Code de clôture : 4 notes automatiques (demi-points) masquées + contrôle 15 bits ----------
// 39 bits écrits en base 31 (alphabet du code candidat, sans caractères ambigus) : 8 caractères.
const B31 = BigInt(ALPHABET.length);
export function closingCode(code, notes, grave314 = false) {
  const halves = notes.map(n => Math.max(0, Math.min(40, Math.round(n * 2))));
  // Les valeurs réservées 41 à 57 portent la faute et les 17 demi-points de 0 à 8.
  if (grave314 && code.startsWith('31-')) halves[3] = 41 + Math.min(16, halves[3]);
  let bits = 0n;
  halves.forEach(h => { bits = (bits << 6n) | BigInt(h); });
  bits ^= BigInt(hash32(`${SALT}|mask|${code}`) & 0xffffff);
  const chk = hash32(`${SALT}|close|${code}|${halves.join(",")}`) & 0x7fff;
  bits = (bits << 15n) | BigInt(chk);
  let s = "";
  for (let i = 0; i < 8; i++) { s = ALPHABET[Number(bits % B31)] + s; bits /= B31; }
  return s.slice(0, 4) + "-" + s.slice(4);
}
export function decodeClosing(code, closing) {
  return decodeClosingResult(code, closing)?.notes ?? null;
}
export function decodeClosingResult(code, closing) {
  const s = String(closing || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (s.length !== 8) return null;
  let bits = 0n;
  for (const c of s) { const v = ALPHABET.indexOf(c); if (v < 0) return null; bits = bits * B31 + BigInt(v); }
  const chk = Number(bits & 0x7fffn); bits >>= 15n;
  bits ^= BigInt(hash32(`${SALT}|mask|${code}`) & 0xffffff);
  const halves = [];
  for (let i = 0; i < 4; i++) { halves.unshift(Number(bits & 63n)); bits >>= 6n; }
  const grave314 = code.startsWith('31-') && halves[3] >= 41 && halves[3] <= 57;
  if (bits !== 0n || halves.some((h, i) => h > 40 && !(i === 3 && grave314))) return null;
  const ok = (hash32(`${SALT}|close|${code}|${halves.join(",")}`) & 0x7fff) === chk;
  if (!ok) return null;
  if (grave314) halves[3] -= 41;
  return { notes: halves.map(h => h / 2), grave314 };
}

// ---------- Charge utile du QR ----------
// Format compact : JSON des réponses, clés courtes.
export function payload(state) {
  const p = { v: 1, u: state.ue, c: state.code, t: Math.round(state.elapsedMs / 1000), x: Math.round((state.extraMs || 0) / 60000),
    a: state.answers, l: Object.keys(state.locked || {}).filter(k => state.locked[k]), e: summarizeEvents(state.events) };
  const body = JSON.stringify(p);
  return body.slice(0, -1) + `,"h":${hash32(SALT + body)}}`;
}
export function readPayload(text) {
  const p = JSON.parse(text);
  const h = p.h; delete p.h;
  const body = JSON.stringify(p);
  p.integrity = hash32(SALT + body) === h;
  return p;
}
function summarizeEvents(events = []) {
  const s = {};
  events.forEach(e => { s[e.k] = (s[e.k] || 0) + 1; });
  return s;
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}
