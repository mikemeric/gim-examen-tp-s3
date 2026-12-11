// GIM31 · Mission P-101 (examen individuel). Données propres à chaque code candidat.
import { dice, round, fmt, mcq, multi, order } from "../shared/core.js";

export const ECS = ["311", "312", "313", "314"];

const PRENOMS = ["Abena", "Mbarga", "Ngo Biyong", "Fotso", "Ewane", "Tchoupo", "Nkeng", "Moussa", "Essomba", "Djoko", "Kamga", "Ndiaye", "Atangana", "Bello"];
const ROULEMENTS = [["6306", 30, 72, 19], ["6307", 35, 80, 21], ["6308", 40, 90, 23], ["6309", 45, 100, 25], ["6310", 50, 110, 27]];
const CAUSES = {
  graissage: { label: "Défaut de lubrification du roulement", clue: "graisse sèche et noircie au regard du palier, température élevée, raies à haute fréquence" },
  desalign: { label: "Désalignement moteur / pompe", clue: "composante axiale élevée et raie dominante à 2× la fréquence de rotation, accouplement élastique usé" },
  cavitation: { label: "Cavitation de la pompe", clue: "bruit de « gravier » dans la volute, pression d'aspiration très basse, vibration large bande" },
  malmonte: { label: "Roulement mal monté (choc sur la mauvaise bague)", clue: "empreintes régulières sur la piste (faux effet Brinell), défaut apparu juste après une intervention" },
};

// ---------- LOTO (consignation) ----------
const ACTIONS = {
  Q1: [{ code: "q1-open", label: "Ouvrir le sectionneur Q1 (séparation)" }, { code: "q1-lock", label: "Poser cadenas personnel + étiquette (condamnation)" }],
  bouton: [{ code: "ident", label: "Tenter un démarrage au bouton local (identification)" }],
  vat: [{ code: "vat-test", label: "Tester le VAT sur la prise témoin" }],
  bab: [{ code: "vat-mes", label: "Vérifier l'absence de tension : 6 mesures (VAT)" }, { code: "bab-open", label: "Ouvrir la boîte à bornes et déconnecter" }],
  VA: [{ code: "va-close", label: "Fermer la vanne d'aspiration VA" }, { code: "va-lock", label: "Cadenasser la vanne VA" }],
  VR: [{ code: "vr-close", label: "Fermer la vanne de refoulement VR" }, { code: "vr-lock", label: "Cadenasser la vanne VR" }],
  VP: [{ code: "vp-open", label: "Ouvrir la purge VP (vidange du corps de pompe)" }],
  pompe: [{ code: "demont", label: "Démonter le palier de la pompe" }],
  moteur: [{ code: "demont", label: "Démonter le palier de la pompe" }],
};
const LABEL = Object.fromEntries(Object.values(ACTIONS).flat().map(a => [a.code, a.label]));
const PERFECT = ["q1-open", "q1-lock", "ident", "vat-test", "vat-mes", "vat-test", "vr-close", "va-close", "vr-lock", "va-lock", "vp-open", "demont"];

function lotoAnalysis(seq = []) {
  const at = c => seq.indexOf(c), has = c => seq.includes(c);
  const d = seq.indexOf("demont");
  const before = (a, b) => has(a) && has(b) && at(a) < at(b);
  const vatOK = (() => { // test - mesure - test
    const m = seq.indexOf("vat-mes"); if (m < 0) return false;
    return seq.slice(0, m).includes("vat-test") && seq.slice(m + 1).includes("vat-test");
  })();
  const fullBefore = i => { const s = seq.slice(0, i); return ["q1-open", "q1-lock", "vat-mes", "va-close", "vr-close"].every(c => s.includes(c)); };
  const grave = d >= 0 && !fullBefore(d);
  const minor = [];
  if (has("q1-lock") && !before("q1-open", "q1-lock")) minor.push("cadenas posé avant l'ouverture du sectionneur");
  if (has("vat-mes") && !before("q1-open", "vat-mes")) minor.push("VAT avant séparation");
  if (has("vp-open") && !(before("va-close", "vp-open") && before("vr-close", "vp-open"))) minor.push("purge ouverte avant l'isolement des vannes (projection)");
  if (has("bab-open") && !before("vat-mes", "bab-open")) minor.push("boîte à bornes ouverte avant la VAT");
  if (has("ident") && !before("q1-lock", "ident")) minor.push("identification avant condamnation");
  const checks = [
    has("q1-open"), before("q1-open", "q1-lock"), before("q1-lock", "ident"), vatOK,
    has("va-close") && has("vr-close"), before("va-close", "va-lock") && before("vr-close", "vr-lock"),
    has("vp-open") && minor.every(m => !m.startsWith("purge")), d >= 0 && fullBefore(d),
  ];
  const f = checks.filter(Boolean).length / checks.length;
  return { grave, minor, f };
}

export function params(code) {
  const d = dice("P101|" + code);
  const team = d.sample(PRENOMS, 5);
  const habil = d.shuffle(["BC · B2V · H0", "BR · B1V", "B1V · H0", "H0 · B0", "B0 (non électricien)"]);
  const techs = team.map((n, i) => ({ nom: n, habil: habil[i], metier: habil[i].startsWith("B0") || habil[i].startsWith("H0") ? "Mécanicien" : "Électromécanicien" }));
  const consign = techs.find(t => t.habil.startsWith("BC"));
  const interv = techs.find(t => t.habil.startsWith("BR"));
  const tasks = [["Consignation et déconsignation", d.pick([0.5, 0.75])], ["Dépose de l'accouplement et du palier", d.pick([1, 1.5])], ["Remplacement du roulement", d.pick([1, 1.25, 1.5])], ["Alignement", d.pick([0.75, 1])], ["Essais et compte rendu", d.pick([0.5, 0.75])]];
  const totalH = tasks.reduce((s, t) => s + t[1], 0);
  const nTech = d.pick([2, 3]);
  // Historique de pannes
  const n = d.int(6, 8);
  const tbf = Array.from({ length: n }, () => d.step(180, 900, 10));
  const ttr = Array.from({ length: n }, () => d.step(1.5, 9, 0.5));
  const causesH = ["Roulement", "Garniture mécanique", "Accouplement", "Moteur électrique"];
  const causeOf = Array.from({ length: n }, () => d.pick(causesH));
  const MTBF = tbf.reduce((s, x) => s + x, 0) / n, MTTR = ttr.reduce((s, x) => s + x, 0) / n;
  const D = MTBF / (MTBF + MTTR);
  const tR = d.pick([100, 150, 200, 250]);
  const R = Math.exp(-tR / MTBF);
  const down = {}; causeOf.forEach((c, i) => { down[c] = (down[c] || 0) + ttr[i]; });
  const pareto = Object.entries(down).sort((a, b) => b[1] - a[1]);
  if (pareto.length > 1 && pareto[0][1] === pareto[1][1]) { ttr[causeOf.indexOf(pareto[0][0])] += 0.5; return params(code + "+"); }
  // Roulement
  const roul = d.pick(ROULEMENTS);
  // Ordonnancement (réseau fixe, durées variables) : A ; B après A ; C après A ; D après B ; E après B et C ; F après D et E
  const du = { A: d.int(1, 3), B: d.int(2, 5), C: d.int(2, 6), D: d.int(1, 4), E: d.int(1, 4), F: d.int(1, 2) };
  const ES = {}; ES.A = 0; ES.B = du.A; ES.C = du.A; ES.D = ES.B + du.B; ES.E = Math.max(ES.B + du.B, ES.C + du.C); ES.F = Math.max(ES.D + du.D, ES.E + du.E);
  const total = ES.F + du.F;
  const viaD = ES.B + du.B + du.D, viaEB = ES.B + du.B + du.E, viaEC = ES.C + du.C + du.E;
  const best = Math.max(viaD, viaEB, viaEC);
  const paths = []; if (viaD === best) paths.push("A-B-D-F"); if (viaEB === best) paths.push("A-B-E-F"); if (viaEC === best) paths.push("A-C-E-F");
  if (paths.length > 1) return params(code + "#");
  // Préventif
  const hDay = d.pick([16, 20, 24]);
  const per = 0.8 * MTBF / hDay;
  // Coût de défaillance
  const arret = d.step(3, 8, 0.5), perteH = d.step(150000, 400000, 25000), pieces = d.step(60000, 180000, 5000), mo = d.step(5000, 9000, 500);
  const cout = arret * perteH + pieces + arret * nTech * mo;
  // AMDEC
  const G = d.int(2, 4), F = d.int(2, 4), Dd = d.int(1, 4), seuil = 18;
  // Diagnostic
  const side = d.pick(["palierPompeAcc", "palierMotAcc"]);
  const cause = d.pick(Object.keys(CAUSES));
  const vDef = round(d.float(3.2, 9.5), 1), tDef = d.int(78, 95);
  const readings = {};
  ["palierMotNC", "palierMotAcc", "palierPompeAcc", "palierPompeNC"].forEach(k => {
    readings[k] = k === side ? { v: vDef, t: tDef } : { v: round(d.float(0.8, 2.2), 1), t: d.int(42, 58) };
  });
  const zone = vDef > 4.5 ? "D" : "C";
  // Alignement (méthode du comparateur, défaut parallèle vertical, moteur trop bas)
  const lecture = round(d.step(0.30, 0.90, 0.02), 2);
  const cale = lecture / 2;
  const vApres = round(d.float(0.9, 1.6), 1);
  return { d, techs, consign, interv, tasks, totalH, nTech, n, tbf, ttr, causeOf, MTBF, MTTR, D, tR, R, pareto, roul, du, total, crit: paths[0],
    hDay, per, arret, perteH, pieces, mo, cout, G, F, Dd, seuil, side, cause, readings, vDef, tDef, zone, lecture, cale, vApres };
}

export function build(code) {
  const P = params(code);
  const { d } = P;
  const tbl = (head, rows) => `<table><tr>${head.map(x => `<th>${x}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;

  const b311 = {
    ec: "311", title: "Management d'équipes de maintenance", minutes: 12,
    intro: `<p><b>Brasserie du Wouri, 02 h 17.</b> La pompe de transfert P-101 (moteur 15 kW, accouplement élastique, pompe centrifuge) vibre fortement. Vous êtes chef d'équipe de la Brigade de nuit. Votre équipe :</p>
    ${tbl(["Technicien", "Métier", "Habilitations"], P.techs.map(t => [t.nom, t.metier, t.habil]))}
    <p>Ordre de travail OT-P101 :</p>${tbl(["Tâche", "Durée (h)"], P.tasks.map(t => [t[0], fmt(t[1], 2)]))}`,
    items: [
      mcq(d, { id: "311a", points: 3, prompt: "Qui désignez-vous comme <b>chargé de consignation</b> électrique du moteur ?" }, [P.consign.nom, ...P.techs.filter(t => t !== P.consign).map(t => t.nom).slice(0, 3)]),
      mcq(d, { id: "311b", points: 3, prompt: "Qui peut réaliser les <b>mesures électriques et le diagnostic</b> sur la boîte à bornes en basse tension ?" }, [P.interv.nom, ...P.techs.filter(t => t !== P.interv && t !== P.consign).map(t => t.nom).slice(0, 3)]),
      { id: "311c", type: "num", points: 2, unit: "h", tol: 0.001, prompt: "Charge totale de travail de l'OT (somme des durées, une personne par tâche).", answer: P.totalH },
      mcq(d, { id: "311d", points: 2, prompt: "Au briefing de début d'intervention, que faites-vous en premier ?" },
        ["Rappeler les risques, les consignes de sécurité et le rôle de chacun", "Lancer immédiatement le démontage pour gagner du temps", "Attendre l'arrivée du chef d'atelier", "Demander à chacun de choisir sa tâche"]),
      mcq(d, { id: "311e", points: 2, prompt: d.pick([
        "Un technicien expérimenté refuse de porter ses lunettes de protection « parce qu'il a toujours fait comme ça ». Votre réaction :",
        "Un technicien veut retirer le cadenas d'un collègue parti en pause pour terminer plus vite. Votre réaction :"]) },
        ["Arrêter l'action, rappeler la règle et ses raisons, puis tracer l'incident", "Laisser faire pour ne pas créer de conflit", "Le sanctionner devant toute l'équipe sans explication", "Faire la tâche à sa place"]),
    ],
  };

  const hist = P.tbf.map((t, i) => [i + 1, t, fmt(P.ttr[i], 1), P.causeOf[i]]);
  const b312 = {
    ec: "312", title: "Assurance disponibilité des équipements", minutes: 13,
    intro: `<p>Historique de la pompe P-101 sur la dernière période (TBF : temps de bon fonctionnement avant la panne ; TTR : temps techniques de réparation).</p>${tbl(["Panne", "TBF (h)", "TTR (h)", "Cause"], hist)}`,
    items: [
      { id: "312a", type: "num", points: 3, unit: "h", tol: 0.01, prompt: "Calculez la MTBF.", answer: round(P.MTBF, 2) },
      { id: "312b", type: "num", points: 2, unit: "h", tol: 0.01, prompt: "Calculez la MTTR.", answer: round(P.MTTR, 3) },
      { id: "312c", type: "num", points: 3, unit: "%", tol: 0.003, prompt: "Calculez la disponibilité intrinsèque D = MTBF / (MTBF + MTTR).", answer: round(100 * P.D, 3) },
      { id: "312d", type: "num", points: 2, unit: "%", tol: 0.02, prompt: `En supposant un taux de défaillance constant, quelle est la fiabilité R(t) pour t = ${P.tR} h ?`, answer: round(100 * P.R, 2) },
      mcq(d, { id: "312e", points: 2, prompt: "Analyse de Pareto des temps d'arrêt : quelle cause traitez-vous en priorité ?" }, [P.pareto[0][0], ...["Roulement", "Garniture mécanique", "Accouplement", "Moteur électrique"].filter(c => c !== P.pareto[0][0])]),
    ],
  };

  const types = d.sample([
    ["Remplacement du roulement toutes les 4 000 h, qu'il soit usé ou non", "Préventive systématique"],
    ["Remplacement du roulement quand la vibration dépasse le seuil d'alarme", "Préventive conditionnelle"],
    ["Pose d'une pompe de secours en attendant la réparation définitive", "Corrective palliative (dépannage)"],
    ["Réparation définitive de la pompe après la panne", "Corrective curative"],
    ["Remplacement planifié d'après l'extrapolation de la tendance vibratoire", "Préventive prévisionnelle"],
  ], 2);
  const allTypes = ["Préventive systématique", "Préventive conditionnelle", "Corrective palliative (dépannage)", "Corrective curative", "Préventive prévisionnelle"];
  const gamme = ["Consigner (électrique et hydraulique) et vérifier l'absence de tension", "Déposer le protecteur et désaccoupler", "Déposer le chapeau de palier", "Extraire le roulement avec l'extracteur en appui sur la bague intérieure", "Nettoyer et contrôler la portée de l'arbre", "Monter le roulement neuf chauffé (110 °C maximum)", "Remonter, graisser et réaligner", "Déconsigner et faire l'essai avec mesure vibratoire"];
  const b313 = {
    ec: "313", title: "Organisation et méthodes de maintenance", minutes: 37,
    intro: `<p>Vous préparez l'intervention et le plan de maintenance de P-101. Roulement démonté : d = <b>${P.roul[1]} mm</b>, D = <b>${P.roul[2]} mm</b>, B = <b>${P.roul[3]} mm</b>, série 63.</p>`,
    items: [
      ...types.map(([situation, ans], i) => mcq(d, { id: `313t${i}`, points: 2, prompt: `Type de maintenance : « ${situation} »` }, [ans, ...allTypes.filter(t => t !== ans).slice(0, 3)])),
      order(d, { id: "313a", points: 4, prompt: "Ordonnez la <b>gamme</b> de remplacement du roulement." }, gamme),
      multi(d, { id: "313b", points: 3, prompt: "Outillage à demander au magasin pour cette intervention :" },
        ["Extracteur à griffes", "Chauffe-roulement à induction", "Clé dynamométrique", "Comparateurs et support d'alignement"], ["Chalumeau oxyacétylénique", "Masse et chasse sur la bague extérieure", "Pince multiprise"]),
      mcq(d, { id: "313c", points: 2, prompt: "Référence du roulement à inscrire sur le bon de sortie magasin :" },
        [`${P.roul[0]}-2Z/C3`, ...ROULEMENTS.filter(r => r[0] !== P.roul[0]).map(r => `${r[0]}-2Z/C3`).slice(0, 3)]),
      { id: "313d", type: "num", points: 4, unit: "h", tol: 0.001, prompt: `Planning de révision : A (${P.du.A} h) ; B après A (${P.du.B} h) ; C après A (${P.du.C} h) ; D après B (${P.du.D} h) ; E après B et C (${P.du.E} h) ; F après D et E (${P.du.F} h). Durée minimale du chantier ?`, answer: P.total },
      mcq(d, { id: "313e", points: 3, prompt: "Chemin critique de ce planning :" }, [P.crit, ...["A-B-D-F", "A-B-E-F", "A-C-E-F", "A-C-D-F"].filter(x => x !== P.crit).slice(0, 3)]),
      { id: "313f", type: "num", points: 3, unit: "jours", tol: 0.02, prompt: `Préventif systématique : on remplace le roulement à 80 % de la MTBF de la pompe (MTBF = ${fmt(P.MTBF, 1)} h). La pompe tourne ${P.hDay} h par jour. Périodicité d'intervention en jours ?`, answer: round(P.per, 2) },
      { id: "313g", type: "num", points: 4, unit: "FCFA", tol: 0.01, prompt: `Coût de la défaillance : arrêt de production ${fmt(P.arret, 1)} h à ${fmt(P.perteH, 0)} FCFA/h, pièces ${fmt(P.pieces, 0)} FCFA, main-d'œuvre ${P.nTech} techniciens pendant toute la durée de l'arrêt à ${fmt(P.mo, 0)} FCFA/h chacun. Coût total ?`, answer: P.cout },
      { id: "313h", type: "num", points: 2, unit: "", tol: 0.001, prompt: `Ligne d'AMDEC « grippage du roulement » : gravité G = ${P.G}, fréquence F = ${P.F}, non-détection D = ${P.Dd}. Criticité C ?`, answer: P.G * P.F * P.Dd },
      mcq(d, { id: "313i", points: 2, prompt: `Le seuil d'action de l'atelier est C ≥ ${P.seuil}. Décision :` },
        P.G * P.F * P.Dd >= P.seuil ? ["Action corrective ou préventive obligatoire", "Aucune action, surveillance normale", "Arrêt définitif de la pompe", "Supprimer la ligne de l'AMDEC"] : ["Aucune action prioritaire, surveillance normale", "Action corrective obligatoire immédiate", "Arrêt définitif de la pompe", "Supprimer la ligne de l'AMDEC"]),
    ],
  };

  const ciBase = CAUSES[P.cause];
  const b314 = {
    ec: "314", title: "Études industrielles et exécution · intervention P-101", minutes: 38,
    scene: { kind: "p101", params: P },
    intro: `<p>Touchez les paliers dans la vue 3D pour relever vibration (mm/s eff) et température. Observation de l'opérateur et de l'atelier : <i>${ciBase.clue}</i>.</p>
    <p>Seuils ISO 10816-1, machine classe I (≤ 15 kW) : zone A &lt; 0,71 · B &lt; 1,8 · C &lt; 4,5 · D ≥ 4,5 mm/s.</p>`,
    items: [
      { id: "314a", type: "pick", points: 3, prompt: "Désignez dans la vue 3D le <b>palier défaillant</b>.", answer: P.side },
      mcq(d, { id: "314b", points: 2, prompt: "Dans quelle zone de sévérité se trouve ce palier ?" }, [`Zone ${P.zone}`, ...["A", "B", "C", "D"].filter(z => z !== P.zone).map(z => `Zone ${z}`)]),
      mcq(d, { id: "314c", points: 3, prompt: "Cause racine la plus probable :" }, [ciBase.label, ...Object.entries(CAUSES).filter(([k]) => k !== P.cause).map(([, v]) => v.label)]),
      { id: "314d", type: "seq", points: 8, prompt: "<b>Consignation</b> électrique et hydraulique de P-101 avant le démontage du palier, puis démontage. Réalisez la séquence complète dans la vue 3D.",
        hint: "Touchez un élément (armoire Q1, bouton local, VAT, boîte à bornes, vannes VA/VR, purge VP, pompe) et choisissez l'action. L'ordre compte. Une faute grave plafonne l'EC à 8/20.",
        actions: ACTIONS, actionLabel: c => LABEL[c] || c, perfect: PERFECT,
        danger: seq => { const a = lotoAnalysis(seq); return seq.at(-1) === "demont" && a.grave ? "Démontage sur une installation non consignée : accident simulé (projection de fluide chaud ou électrisation). Faute grave enregistrée." : null; },
        score: seq => { const a = lotoAnalysis(seq); return Math.max(0, a.f - 0.1 * a.minor.length); },
        cap: seq => lotoAnalysis(seq).grave ? 8 : null },
      mcq(d, { id: "314e", points: 2, prompt: "La fiche de montage de cet exercice limite la température de bague à 110 °C. Quelle consigne impose un arrêt immédiat du chauffage ?" }, ["Couper dès que la bague atteint 110 °C", "Attendre que la bague dépasse 120 °C", "Couper seulement si la bague change de couleur", "Attendre la fin du cycle quelle que soit la température"]),
      mcq(d, { id: "314f", points: 2, prompt: "Pour un montage serré sur l'arbre, l'effort de montage doit passer par :" }, ["La bague intérieure", "La bague extérieure", "Les éléments roulants", "La cage"]),
      { id: "314g", type: "num", points: 3, unit: "mm", tol: 0.01, prompt: `Alignement : le comparateur (méthode bord, rotation de 180°) indique une lecture totale de <b>${fmt(P.lecture, 2)} mm</b> en vertical, moteur plus bas que la pompe, sans défaut angulaire. Épaisseur de cales à ajouter sous les deux pattes du moteur ?`, answer: round(P.cale, 3) },
      mcq(d, { id: "314h", points: 2, prompt: `Après remise en service, le palier mesure ${fmt(P.vApres, 1)} mm/s. Décision :` },
        [P.vApres < 1.8 ? "Remise en service acceptée (zone B ou mieux), historique mis à jour" : "Nouvelle intervention nécessaire", "Arrêt immédiat de la pompe", "Remplacer aussi le moteur", "Aucune mesure à consigner"]),
    ],
  };
  return {
    code, ue: "31",
    labels: { palierMotNC: "Palier moteur côté opposé", palierMotAcc: "Palier moteur côté accouplement", palierPompeAcc: "Palier pompe côté accouplement", palierPompeNC: "Palier pompe côté opposé",
      Q1: "Armoire · sectionneur Q1", bouton: "Boîte à boutons locale", vat: "VAT et prise témoin", bab: "Boîte à bornes du moteur", VA: "Vanne d'aspiration VA", VR: "Vanne de refoulement VR",
      VP: "Purge VP-101", pompe: "Pompe P-101", moteur: "Moteur 15 kW", accoupl: "Accouplement et protecteur" },
    blocks: [b311, b312, b313, b314],
  };
}
