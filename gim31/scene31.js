// Scène 3D : groupe motopompe P-101 (moteur, accouplement, pompe, vannes, armoire, VAT).
import { makeStage } from "../shared/scene3d.js";
import { fmt } from "../shared/core.js";

export function sceneP101(host, P, onPick) {
  const S = makeStage(host, { target: [-0.2, 0.5, 0], camPos: [0.9, 2.3, 3.4], onPick });
  const { THREE, add, box, cyl, group } = S;
  const R = P.readings;
  const rd = k => `${fmt(R[k].v, 1)} mm/s eff · ${R[k].t} °C`;
  // Massif + châssis
  add(box(2.4, 0.15, 0.8, 0x777777, [0, 0.075, 0]));
  add(box(2.2, 0.06, 0.6, 0x2d3e50, [0, 0.18, 0]));
  // Moteur
  const mot = group([-0.6, 0.45, 0]);
  mot.add(cyl(0.2, 0.55, 0x2e6da4, [0, 0, 0], "x"));
  for (let k = -0.22; k <= 0.22; k += 0.044) mot.add(cyl(0.212, 0.01, 0x285e8e, [k, 0, 0], "x"));
  mot.add(box(0.36, 0.06, 0.36, 0x2e6da4, [0, -0.2, 0]));
  add(mot, { pickId: "moteur", reading: "Moteur asynchrone 15 kW · 2 950 tr/min", label: "Moteur" });
  add(box(0.16, 0.12, 0.14, 0x1f4e79, [-0.6, 0.72, 0]), { pickId: "bab", reading: "Boîte à bornes 400 V triphasé", label: "Boîte à bornes" });
  add(box(0.1, 0.1, 0.1, 0xcfd8e3, [-0.92, 0.45, 0]), { pickId: "palierMotNC", reading: rd("palierMotNC") });
  add(box(0.1, 0.1, 0.1, 0xcfd8e3, [-0.28, 0.45, 0.16]), { pickId: "palierMotAcc", reading: rd("palierMotAcc"), label: "Palier M-acc" });
  // Accouplement + protecteur
  add(cyl(0.09, 0.14, 0x444444, [-0.12, 0.45, 0], "x"), { pickId: "accoupl", reading: "Accouplement élastique (protecteur relevé pour la vue)" });
  // Pompe centrifuge
  const pmp = group([0.45, 0.45, 0]);
  pmp.add(cyl(0.07, 0.4, 0x8a8f96, [-0.15, 0, 0], "x"));
  pmp.add(cyl(0.26, 0.16, 0xb03a2e, [0.15, 0, 0], "x", 28));
  add(pmp, { pickId: "pompe", reading: "Pompe centrifuge monocellulaire P-101", label: "Pompe P-101" });
  add(box(0.1, 0.1, 0.1, 0xcfd8e3, [0.06, 0.45, 0.14]), { pickId: "palierPompeAcc", reading: rd("palierPompeAcc"), label: "Palier P-acc" });
  add(box(0.1, 0.1, 0.1, 0xcfd8e3, [0.3, 0.6, 0]), { pickId: "palierPompeNC", reading: rd("palierPompeNC") });
  // Tuyauteries et vannes
  const steel = 0x6b7b8c;
  add(cyl(0.06, 1.0, steel, [1.1, 0.45, 0], "x")); // aspiration axiale
  const va = group([1.25, 0.45, 0]); va.add(cyl(0.09, 0.14, 0x2f8f4f, [0, 0, 0], "x")); va.add(cyl(0.012, 0.18, 0x222222, [0, 0.12, 0])); va.add(cyl(0.08, 0.02, 0xd62828, [0, 0.22, 0]));
  add(va, { pickId: "VA", reading: "Vanne d'aspiration VA · ouverte", label: "VA" });
  add(cyl(0.05, 0.75, steel, [0.6, 1.0, 0])); // refoulement vertical
  const vr = group([0.6, 1.15, 0]); vr.add(cyl(0.08, 0.13, 0x2f8f4f, [0, 0, 0])); vr.add(cyl(0.012, 0.18, 0x222222, [0.12, 0, 0], "x")); vr.add(cyl(0.07, 0.02, 0xd62828, [0.22, 0, 0], "x"));
  add(vr, { pickId: "VR", reading: "Vanne de refoulement VR · ouverte · 4,2 bar", label: "VR" });
  const vp = group([0.6, 0.18, 0.22]); vp.add(cyl(0.02, 0.18, steel, [0, 0, 0], "z")); vp.add(box(0.12, 0.03, 0.03, 0xd62828, [0, 0.04, 0.08]));
  add(vp, { pickId: "VP", reading: "Purge VP-101 au-dessus du seau · fermée", label: "Purge VP" });
  add(cyl(0.12, 0.2, 0x1d3557, [0.6, 0.1, 0.42]));
  // Armoire électrique et boîte à boutons
  const arm = group([-1.6, 0.7, -0.6]); arm.add(box(0.6, 1.4, 0.3, 0xbfc5cc, [0, 0, 0])); arm.add(box(0.08, 0.2, 0.05, 0x111111, [0.15, 0.2, 0.17])); arm.add(box(0.05, 0.06, 0.06, 0xd62828, [0.15, 0.32, 0.2]));
  add(arm, { pickId: "Q1", reading: "Armoire MCC · sectionneur Q1 « P-101 » · fermé", label: "Armoire Q1" });
  const bt = group([-1.1, 0.95, 0.55]); bt.add(cyl(0.02, 0.9, 0x555555, [0, -0.45, 0])); bt.add(box(0.14, 0.2, 0.1, 0xf2c200, [0, 0.05, 0])); bt.add(cyl(0.025, 0.03, 0x2a9d8f, [0, 0.09, 0.06], "z")); bt.add(cyl(0.025, 0.03, 0xd62828, [0, 0.01, 0.06], "z"));
  add(bt, { pickId: "bouton", reading: "Boîte à boutons locale Marche / Arrêt", label: "Bouton local" });
  const vat = group([-1.9, 0.9, 0.3]); vat.add(box(0.1, 0.2, 0.05, 0xffd400, [0, 0, 0])); vat.add(box(0.14, 0.1, 0.05, 0xffffff, [0, -0.25, 0]));
  add(vat, { pickId: "vat", reading: "VAT bipolaire + prise témoin", label: "VAT" });
  S.request();
  return S;
}
