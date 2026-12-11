// GIM33 · Mission C-201 (examen individuel). Données propres à chaque code candidat.
import { dice, round, fmt, mcq, multi, order } from "../shared/core.js";

const SIGMA = 5.67e-8, G = 9.81, RHO_ACIER = 7850;

export const ECS = ["331", "332", "333", "334"];

export function params(code) {
  const d = dice("C201|" + code);
  const Nm = d.pick([1460, 1470, 1480, 1490]);
  const D1 = d.pick([160, 180, 200, 224]);
  const D2 = d.pick([355, 400, 450, 500]);
  const E = d.step(800, 1000, 10);
  const fm = Nm / 60, fc = fm * D1 / D2;
  const Lp = 2 * E + Math.PI * (D1 + D2) / 2 + (D2 - D1) ** 2 / (4 * E);
  const fb = (Math.PI * D1 * fm) / Lp; // vitesse linéaire / longueur
  const m = d.step(600, 900, 10);
  // Plots durcis : fréquence propre proche de fc (rapport 0,85 à 1,15)
  const kHard = m * (2 * Math.PI * fc * d.float(0.88, 1.12)) ** 2 / 4; // N/m par plot
  const kHardKN = round(kHard / 1000, 0);
  const fnHard = Math.sqrt(4 * kHardKN * 1000 / m) / (2 * Math.PI);
  // Catalogue de plots (raideur kN/m, charge admissible N, goujon)
  const load = m * G / 4;
  const kMaxPlot = m * (2 * Math.PI * fc / Math.sqrt(6)) ** 2 / 4 / 1000; // T <= 0,2
  const base = [0.35, 0.55, 0.8, 1.15, 1.6].map(f => round(kMaxPlot * f * d.float(0.95, 1.05), 0));
  const caps = [0.7, 1.3, d.pick([0.9, 1.6]), 2.0, 2.6].map(f => d.step(load * f, load * f, 50));
  const goujons = ["M10", "M10", "M12", "M12", "M16"];
  const catalogue = base.map((k, i) => ({ id: `P${i + 1}`, k, cap: caps[i], goujon: goujons[i] }));
  const okPlots = catalogue.filter(p => p.k <= kMaxPlot && p.cap >= load);
  const plot = okPlots.at(-1) || catalogue[0];
  const fnNew = Math.sqrt(4 * plot.k * 1000 / m) / (2 * Math.PI);
  const rNew = fc / fnNew, Tnew = 1 / Math.abs(rNew ** 2 - 1);
  // Acquisition
  const fmax = d.pick([200, 400, 500, 1000]);
  const lines = d.pick([400, 800, 1600, 3200]);
  // Spectre dégradé
  const aC = round(d.float(2.2, 3.6), 2), aM = round(d.float(0.7, 1.3), 2), aB = round(d.float(0.3, 0.5), 2), a2 = round(d.float(0.2, 0.45), 2);
  // Thermique tuyauterie DN50
  const De = 0.0603, L = d.step(8, 14, 1), Tw = d.step(120, 150, 5), Ta = d.pick([28, 30, 32]);
  const surf = d.pick([["acier nu oxydé", 0.8, ["acier peint mat", 0.9], ["inox poli", 0.1]], ["acier peint mat", 0.9, ["acier nu oxydé", 0.8], ["inox poli", 0.1]]]);
  const eps = surf[1];
  const hc = d.pick([6, 6.5, 7, 7.5, 8]);
  const TwK = Tw + 273.15, TaK = Ta + 273.15;
  const hr = eps * SIGMA * (TwK ** 4 - TaK ** 4) / (Tw - Ta);
  const qNue = (hc + hr) * Math.PI * De * (Tw - Ta); // W/m
  const PNue = qNue * L / 1000; // kW
  // Calorifuge (laine minérale λ = 0,04) : température de surface pour 10/20/30/40 mm
  const lam = 0.04, hext = 9;
  const ins = [10, 20, 30, 40].map(e => {
    const r2 = De / 2 + e / 1000;
    const Rins = Math.log(r2 / (De / 2)) / (2 * Math.PI * lam), Rext = 1 / (hext * 2 * Math.PI * r2);
    const q = (Tw - Ta) / (Rins + Rext);
    return { e, Ts: round(Ta + q * Rext, 1), q: round(q, 1) };
  });
  const seuil = 50;
  const insOk = ins.find(x => x.Ts < seuil) || ins.at(-1);
  // Refroidisseur
  const qmAir = d.pick([0.10, 0.11, 0.12, 0.13, 0.14]);
  const Tin = d.step(160, 180, 5), ToutDesign = 40, ToutEnc = d.step(64, 76, 2);
  const Pcool = qmAir * 1.006 * (Tin - ToutEnc);
  const dTeau = d.pick([8, 10, 12]);
  const qmEau = Pcool / (4.18 * dTeau);
  // Pièce DAO : support de plot avec écran thermique (tôle pliée + semelle)
  const piece = {
    L: d.step(180, 240, 10), l: d.step(120, 160, 10), e: d.pick([10, 12, 15]),
    a: 0, b: 0, dFix: 13, dGoujon: d.pick([10.5, 13, 17]),
    H: d.step(100, 140, 10), t: d.pick([3, 4]),
  };
  piece.a = piece.L - d.pick([30, 40]); piece.b = piece.l - d.pick([30, 40]);
  const vol = (piece.L * piece.l * piece.e - 4 * Math.PI * (piece.dFix / 2) ** 2 * piece.e - Math.PI * (piece.dGoujon / 2) ** 2 * piece.e) * 1e-9;
  const massePlaque = vol * RHO_ACIER;
  const echelle = Math.max(piece.L, piece.H + piece.e) > 200 ? "1:2" : "1:1";
  return { d, Nm, D1, D2, E, fm, fc, Lp, fb, m, kHardKN, fnHard, load, kMaxPlot, catalogue, plot, fnNew, rNew, Tnew, fmax, lines,
    aC, aM, aB, a2, De, L, Tw, Ta, surf, eps, hc, hr, qNue, PNue, ins, insOk, seuil, qmAir, Tin, ToutDesign, ToutEnc, Pcool, dTeau, qmEau,
    piece, massePlaque, echelle };
}

function pieceSvg(p) {
  // Croquis coté par lettres (non à l'échelle) : vue de face + vue de dessus.
  return `<svg viewBox="0 0 420 220" style="width:100%;max-width:520px;background:#fff;border-radius:6px" font-family="sans-serif" font-size="11">
  <g stroke="#000" fill="none" stroke-width="1.6">
    <rect x="30" y="150" width="160" height="16"/><rect x="40" y="60" width="8" height="90"/>
    <rect x="250" y="40" width="150" height="120"/>
    <circle cx="265" cy="55" r="5"/><circle cx="385" cy="55" r="5"/><circle cx="265" cy="145" r="5"/><circle cx="385" cy="145" r="5"/>
    <circle cx="325" cy="100" r="8"/>
  </g>
  <g stroke="#06c" stroke-dasharray="6 3 1 3" stroke-width=".8"><line x1="325" y1="30" x2="325" y2="170"/><line x1="240" y1="100" x2="410" y2="100"/></g>
  <g fill="#c00"><text x="100" y="185">L</text><text x="10" y="162">e</text><text x="15" y="105">H</text><text x="52" y="70">t</text>
  <text x="320" y="200">a (entraxe)</text><text x="405" y="105">b</text><text x="333" y="92">Ø g</text><text x="268" y="72">4 × Ø f</text><text x="320" y="33">l</text></g>
  <text x="30" y="20">Vue de face (semelle + écran)</text><text x="250" y="20">Vue de dessus (semelle)</text></svg>`;
}

export function build(code) {
  const P = params(code);
  const { d } = P;
  const id = s => s; // identifiants stables
  const spec = { fmax: Math.min(P.fmax, 100), fstep: P.fmax >= 200 ? 10 : 10, amax: Math.ceil(P.aC + 0.5), astep: 0.5,
    peaks: [[round(P.fb, 2), P.aB], [round(P.fc, 2), P.aC], [round(P.fm, 2), P.aM], [round(2 * P.fc, 2), P.a2]] };
  spec.fmax = 60; spec.fstep = 5;
  const p = P.piece;

  const b331 = {
    ec: "331", title: "DAO/CAO · Support de plot avec écran thermique", minutes: 35,
    intro: `<p><b>Sur un portable du parc DAO, dans AutoCAD</b>, à partir du gabarit <code>IUT_GIM_A3.dwt</code> (ou du DXF de secours) :</p>
    <ol><li>Dessinez la <b>vue de face</b> et la <b>vue de dessus</b> du support ci-dessous, à l'échelle adaptée, sur la présentation A3.</li>
    <li>Cotez entièrement (ISO 129-1), tracez les axes, remplissez le cartouche avec votre <b>code candidat ${code}</b> (pas de nom).</li>
    <li>Enregistrez <b>C:\\EXAMEN_GIM331\\${code}.dwg</b> puis tracez <b>${code}.pdf</b> (DWG To PDF, A3, 1:1) dans le même dossier.</li></ol>
    ${pieceSvg(p)}
    <table><tr><th>L</th><th>l</th><th>e</th><th>a</th><th>b</th><th>Ø f (×4)</th><th>Ø g</th><th>H écran</th><th>t écran</th></tr>
    <tr><td>${p.L}</td><td>${p.l}</td><td>${p.e}</td><td>${p.a}</td><td>${p.b}</td><td>${p.dFix}</td><td>${p.dGoujon}</td><td>${p.H}</td><td>${p.t}</td></tr></table>
    <p class="hint">Cotes en mm. Matière S235. Trous Ø f débouchants pour chevilles M12, centrés sur les entraxes a × b. Trou Ø g central pour le goujon du plot. L'écran (hauteur H au-dessus de la semelle, épaisseur t, largeur l) est soudé sur le petit côté gauche de la semelle.</p>
    <p class="hint">Le plan est noté par l'examinateur (70 % de l'EC). Les questions ci-dessous comptent pour 30 %.</p>`,
    items: [
      mcq(d, { id: id("331a"), ec: "331", points: 2, prompt: `Format A3 paysage, cotes maximales ${Math.max(p.L, p.l)} mm × ${p.H + p.e} mm, deux vues. Le gabarit réserve 200 mm de largeur à chaque vue. Quelle est la plus grande échelle proposée qui permet d’y inscrire la longueur de la semelle ?` },
        P.echelle === "1:2" ? ["1:2", "1:1", "1:5", "2:1"] : ["1:1", "1:2", "1:5", "2:1"]),
      mcq(d, { id: id("331b"), ec: "331", points: 2, prompt: "Quel type de trait utilise-t-on pour les <b>axes</b> des trous ?" },
        ["Trait mixte fin (point-trait)", "Trait interrompu fin", "Trait continu fort", "Trait continu fin ondulé"]),
      mcq(d, { id: id("331c"), ec: "331", points: 2, prompt: "Les contours <b>cachés</b> de la semelle (trous vus en vue de face) se représentent en :" },
        ["Trait interrompu fin", "Trait mixte fin", "Trait continu fin", "Ils ne se représentent jamais"]),
      { id: id("331d"), ec: "331", type: "num", points: 3, unit: "kg", tol: 0.03,
        prompt: `Calculez la <b>masse de la semelle seule</b> (acier, ρ = 7 850 kg/m³), trous déduits.`, answer: round(P.massePlaque, 3) },
      mcq(d, { id: id("331e"), ec: "331", points: 2, prompt: "Dans quelle zone de la feuille A3 paysage du gabarit d’atelier trouve-t-on le cartouche ?" },
        ["En bas à droite", "En haut à gauche", "En bas à gauche", "Au centre en bas"]),
      mcq(d, { id: id("331f"), ec: "331", points: 1, prompt: "Nom exact du fichier à enregistrer :" },
        [`${code}.dwg`, `GIM331_${code}.dwg`, "examen.dwg", `${code.replace(/-/g, "")}.dwg`]),
    ],
  };

  const b332 = {
    ec: "332", title: "Instrumentation et analyse vibratoire", minutes: 17,
    scene: { kind: "c201", params: P },
    intro: `<p>Le compresseur C-201 (masse du groupe sur châssis <b>${P.m} kg</b>, 4 plots) vibre et fait « bourdonner » le mur du laboratoire.</p>
    <table><tr><th>Moteur</th><th>Poulie motrice D1</th><th>Poulie réceptrice D2</th><th>Entraxe</th></tr>
    <tr><td>${P.Nm} tr/min</td><td>${P.D1} mm</td><td>${P.D2} mm</td><td>${P.E} mm</td></tr></table>
    <p>Raideur mesurée d'un plot durci : <b>${P.kHardKN} kN/m</b>. Acquisition prévue : f<sub>max</sub> = <b>${P.fmax} Hz</b>, <b>${P.lines} lignes</b>.</p>`,
    items: [
      { id: "332a", type: "num", points: 3, unit: "Hz", tol: 0.015, prompt: "Calculez la fréquence de rotation du <b>compresseur</b> (glissement des courroies négligé).", answer: round(P.fc, 3) },
      { id: "332b", type: "num", points: 2, unit: "Hz", tol: 0.01, prompt: "Fréquence d'échantillonnage <b>minimale</b> à régler pour respecter Shannon avec le filtre anti-repliement usuel (facteur 2,56).", answer: round(2.56 * P.fmax, 2) },
      { id: "332c", type: "num", points: 2, unit: "Hz", tol: 0.01, prompt: "Résolution fréquentielle Δf de l'analyse.", answer: round(P.fmax / P.lines, 4) },
      mcq(d, { id: "332d", points: 2, prompt: `Mesure de routine jusqu'à ${P.fmax} Hz sur un palier en acier peint, machine en marche : quel mode de fixation de l'accéléromètre est le plus adapté ?` },
        ["Embase magnétique sur pastille", "Pointe de touche tenue à la main", "Collage à la cire sur la peinture", "Goujon fileté, perçage du palier en marche"]),
      { id: "332e", type: "pick", points: 2, prompt: "Désignez dans la vue 3D le point de mesure à privilégier pour caractériser la vibration <b>du compresseur</b>.", answer: "palierComp" },
      { id: "332f", type: "num", points: 2, unit: "Hz", tol: 0.03, prompt: `Spectre relevé en direction horizontale sur ce point (vitesse efficace) :<br><canvas class="chart" data-spec='${JSON.stringify(spec)}'></canvas>Relevez la fréquence de la raie <b>dominante</b>.`, answer: round(P.fc, 2) },
      mcq(d, { id: "332g", points: 2, prompt: "Cette raie dominante correspond à :" },
        ["La rotation du compresseur (1×)", "La rotation du moteur (1×)", "Le passage de la courroie", "Le 2× moteur (désalignement)"]),
      { id: "332h", type: "num", points: 3, unit: "Hz", tol: 0.02, prompt: "Calculez la fréquence propre verticale du châssis sur ses 4 plots <b>durcis</b>.", answer: round(P.fnHard, 3) },
      mcq(d, { id: "332i", points: 3, prompt: `Catalogue du magasin (charge par plot à reprendre : ${fmt(P.load, 0)} N). Pour obtenir une transmissibilité T ≤ 0,2 à la fréquence du compresseur, quel est le plot le plus raide qui respecte aussi la charge admissible ?<br><table><tr><th>Réf.</th><th>k (kN/m)</th><th>Charge adm. (N)</th><th>Goujon</th></tr>${P.catalogue.map(c => `<tr><td>${c.id}</td><td>${c.k}</td><td>${c.cap}</td><td>${c.goujon}</td></tr>`).join("")}</table>` },
        [P.plot.id, ...P.catalogue.filter(c => c.id !== P.plot.id).map(c => c.id)]),
    ],
  };
  // La question 332i : la bonne réponse est l'option correspondant à P.plot.id (déjà placée en premier avant mélange).

  const b333 = {
    ec: "333", title: "Thermique et machines thermiques", minutes: 18,
    scene: { kind: "c201", params: P },
    intro: `<p>Tuyauterie de refoulement DN50 (Ø ext. 60,3 mm), longueur <b>${P.L} m</b>, non calorifugée, surface en <b>${P.surf[0]}</b>. Air ambiant <b>${P.Ta} °C</b>. Coefficient de convection naturelle h<sub>c</sub> = <b>${P.hc} W/(m²·K)</b>. σ = 5,67·10⁻⁸ W/(m²·K⁴).</p>
    <p>Refroidisseur final : débit d'air <b>${P.qmAir} kg/s</b> (c<sub>p</sub> = 1,006 kJ/(kg·K)), entrée <b>${P.Tin} °C</b>, sortie mesurée <b>${P.ToutEnc} °C</b> (valeur de conception ${P.ToutDesign} °C). Échauffement de l'eau : <b>${P.dTeau} K</b> (c<sub>p</sub> = 4,18 kJ/(kg·K)).</p>
    <p>Touchez les éléments de la vue 3D pour lire la thermographie (températures de surface corrigées).</p>`,
    items: [
      mcq(d, { id: "333a", points: 2, prompt: `Avant de mesurer la tuyauterie à la caméra IR, quelle émissivité réglez-vous pour une surface en ${P.surf[0]} ?` },
        [String(P.eps).replace(".", ","), String(P.surf[2][1]).replace(".", ","), String(P.surf[3][1]).replace(".", ","), "1,0"]),
      { id: "333b", type: "pick", points: 2, prompt: "Désignez dans la vue 3D l'élément dont la température impose un <b>balisage</b> (surface > 60 °C accessible au personnel) et qui est visé par la correction.", answer: "tuyau" },
      { id: "333c", type: "num", points: 3, unit: "W/(m²·K)", tol: 0.03, prompt: `Température de paroi relevée : <b>${P.Tw} °C</b>. Calculez le coefficient d'échange par <b>rayonnement</b> h<sub>r</sub> = εσ(T<sub>p</sub>⁴ − T<sub>a</sub>⁴)/(T<sub>p</sub> − T<sub>a</sub>).`, answer: round(P.hr, 3) },
      { id: "333d", type: "num", points: 3, unit: "W/m", tol: 0.03, prompt: "Calculez la perte thermique <b>linéique</b> de la tuyauterie nue (convection + rayonnement).", answer: round(P.qNue, 2) },
      { id: "333e", type: "num", points: 2, unit: "kW", tol: 0.03, prompt: "Perte totale de la tuyauterie nue.", answer: round(P.PNue, 3) },
      { id: "333f", type: "num", points: 3, unit: "kW", tol: 0.02, prompt: "Puissance actuellement évacuée par le refroidisseur côté air.", answer: round(P.Pcool, 3) },
      { id: "333g", type: "num", points: 2, unit: "kg/s", tol: 0.03, prompt: "Débit d'eau de refroidissement correspondant.", answer: round(P.qmEau, 4) },
      mcq(d, { id: "333h", points: 3, prompt: `Calorifuge en laine minérale : température de surface obtenue selon l'épaisseur.<br><table><tr><th>Épaisseur</th>${P.ins.map(x => `<td>${x.e} mm</td>`).join("")}</tr><tr><th>T surface</th>${P.ins.map(x => `<td>${fmt(x.Ts, 1)} °C</td>`).join("")}</tr></table>Quelle épaisseur <b>minimale</b> retenez-vous pour passer sous ${P.seuil} °C ?` },
        [`${P.insOk.e} mm`, ...P.ins.filter(x => x.e !== P.insOk.e).map(x => `${x.e} mm`)]),
    ],
  };

  const causal = ["Encrassement du refroidisseur final", "Air de refoulement et tuyauterie trop chauds", "Rayonnement de la tuyauterie sur les plots", "Durcissement de l'élastomère des plots", "Fréquence propre du châssis proche de celle du compresseur", "Résonance et transmission de la vibration au mur"];
  const gamme = ["Consigner électriquement et purger le réseau d'air du compresseur", "Baliser et attendre le refroidissement sous 50 °C", "Desserrer les écrous des plots", "Lever aux points prévus avec le cric hydraulique", "Poser les cales de sécurité sous le châssis", "Déposer les anciens plots et monter les nouveaux supports et plots", "Reprendre la charge au cric, retirer les cales et redescendre", "Serrer au couple, déconsigner et faire l'essai vibratoire"];
  const reprise = s => `<p><b>Valeurs de reprise</b> (à utiliser quelles que soient vos réponses en 332 et 333) :</p>
    <table><tr><th>f compresseur</th><td>${fmt(P.fc, 2)} Hz</td></tr><tr><th>f<sub>n</sub> plots durcis</th><td>${fmt(P.fnHard, 2)} Hz</td></tr>
    <tr><th>Plot retenu</th><td>${P.plot.id} · k = ${P.plot.k} kN/m · goujon ${P.plot.goujon}</td></tr>
    <tr><th>Perte tuyauterie nue</th><td>${fmt(P.qNue, 1)} W/m sur ${P.L} m</td></tr>
    <tr><th>Calorifuge retenu</th><td>${P.insOk.e} mm · ${fmt(P.insOk.q, 1)} W/m · surface ${fmt(P.insOk.Ts, 1)} °C</td></tr>
    <tr><th>Masse du groupe</th><td>${P.m} kg sur 4 plots</td></tr></table>`;
  const b334 = {
    ec: "334", title: "TP de synthèse · fil rouge C-201", minutes: 30, requires: ["332", "333"],
    lockedText: "Le TP de synthèse s'ouvre après la remise de <b>332</b> et <b>333</b>. Il fournit alors des valeurs de reprise : une erreur dans ces EC n'est pas pénalisée deux fois.",
    intro: reprise,
    items: [
      order(d, { id: "334a", points: 4, prompt: "Reconstituez la <b>chaîne causale</b> de la panne, de l'origine à la conséquence." }, causal),
      multi(d, { id: "334b", points: 2, prompt: "Parmi ces hypothèses, lesquelles sont <b>écartées</b> par les mesures (raie dominante au 1× compresseur, plots durcis, refroidisseur encrassé) ?" },
        ["Défaut de roulement du moteur", "Balourd du volant", "Courroie détendue"], ["Plots durcis par la chaleur", "Refroidisseur encrassé"]),
      { id: "334c", type: "num", points: 3, unit: "Hz", tol: 0.02, prompt: "Avec le plot retenu, calculez la nouvelle fréquence propre du châssis.", answer: round(P.fnNew, 3) },
      { id: "334d", type: "num", points: 3, unit: "", tol: 0.04, prompt: "Calculez la transmissibilité T = 1/|r² − 1| à la fréquence du compresseur avec ce plot (amortissement négligé).", answer: round(P.Tnew, 4) },
      mcq(d, { id: "334e", points: 2, prompt: "Conclusion sur la correction vibratoire :" },
        [P.Tnew <= 0.2 ? "Acceptable : T ≤ 0,2, la résonance est supprimée" : "Insuffisante : T > 0,2", P.Tnew <= 0.2 ? "Insuffisante : T > 0,2" : "Acceptable : T ≤ 0,2, la résonance est supprimée", "Inutile : il fallait remplacer les roulements", "Dangereuse : la fréquence propre augmente"]),
      { id: "334f", type: "num", points: 3, unit: "kW", tol: 0.03, prompt: "Puissance thermique économisée sur toute la tuyauterie grâce au calorifuge retenu.", answer: round((P.qNue - P.insOk.q) * P.L / 1000, 3) },
      (() => { const need = { M10: 10.5, M12: 13, M16: 17 }[P.plot.goujon]; const ok = need === P.piece.dGoujon;
        return mcq(d, { id: "334g", points: 2, prompt: `Cohérence plan / plot : le trou central de votre support mesure Ø ${P.piece.dGoujon} mm. Le plot retenu a un goujon ${P.plot.goujon}. Que faites-vous ?` },
          ok ? [`Rien : Ø ${need} mm convient au goujon ${P.plot.goujon}`, `Modifier le plan : percer à Ø ${need + 2.5} mm`, "Changer de plot pour un goujon plus gros", "Supprimer le trou et coller le plot"]
             : [`Modifier le plan : percer à Ø ${need} mm pour le goujon ${P.plot.goujon}`, `Rien : Ø ${P.piece.dGoujon} mm convient`, "Changer de plot pour l'adapter au trou dessiné", "Supprimer le trou et coller le plot"]); })(),
      order(d, { id: "334h", points: 4, prompt: "Ordonnez la <b>gamme de remplacement</b> des plots." }, gamme),
      multi(d, { id: "334i", points: 2, prompt: "Avant toute intervention sur le groupe, quelles mesures de sécurité sont <b>obligatoires</b> ?" },
        ["Consignation électrique du moteur", "Purge du réseau d'air du compresseur", "Attente du refroidissement des surfaces chaudes"], ["Mesure vibratoire machine en marche sans protection", "Desserrage des plots groupe en charge"]),
    ],
  };
  return {
    code, ue: "33",
    labels: { palierComp: "Palier du compresseur", palierMot: "Palier du moteur", plot: "Plot antivibratoire", tuyau: "Tuyauterie de refoulement", culasse: "Culasses du compresseur",
      refroid: "Refroidisseur final", moteur: "Carcasse du moteur", carter: "Carter de courroies", mur: "Mur du laboratoire", chassis: "Châssis", reservoir: "Réservoir d'air" },
    blocks: [b331, b332, b333, b334],
  };
}
