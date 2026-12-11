// Scène 3D : salle compresseur C-201 (groupe moto-compresseur sur plots, refroidisseur, tuyauterie, mur du labo).
import { makeStage } from "../shared/scene3d.js";
import { fmt } from "../shared/core.js";

export function sceneC201(host, P, onPick) {
  const S = makeStage(host, { target: [0, 0.55, 0], camPos: [2.5, 1.7, 2.6], onPick });
  const { THREE, add, box, cyl, group } = S;
  const tPlot = Math.round(P.Tw * 0.55 + 8), tCul = P.Tin - 12, tMot = 58, tRefr = P.ToutEnc;

  // Châssis
  const ch = group([0, 0.18, 0]);
  add(box(2.2, 0.1, 0.9, 0x34495e), { parent: ch, pickId: "chassis", reading: `Châssis mécano-soudé · groupe ${P.m} kg` });
  S.scene.add(ch);
  // Plots
  [[-0.95, -0.35], [0.95, -0.35], [-0.95, 0.35], [0.95, 0.35]].forEach(([x, z], i) => {
    const pl = group([x, 0.065, z]);
    pl.add(cyl(0.07, 0.11, 0x1b1b1b, [0, 0, 0]));
    pl.add(cyl(0.09, 0.015, 0x888888, [0, -0.06, 0]));
    add(pl, { pickId: "plot", reading: `Plot ${i + 1} · thermographie ${tPlot + i} °C · élastomère dur au toucher`, label: i === 0 ? "Plots" : null });
  });
  // Moteur
  const mot = group([-0.55, 0.47, 0]);
  mot.add(cyl(0.22, 0.6, 0x2e6da4, [0, 0, 0], "x"));
  for (let k = -0.25; k <= 0.25; k += 0.05) mot.add(cyl(0.235, 0.012, 0x285e8e, [k, 0, 0], "x"));
  mot.add(box(0.2, 0.12, 0.18, 0x2e6da4, [0, 0.25, 0]));
  add(mot, { pickId: "moteur", reading: `Moteur ${P.Nm} tr/min · carcasse ${tMot} °C`, label: "Moteur" });
  add(box(0.1, 0.1, 0.1, 0xcfd8e3, [-0.2, 0.47, -0.2]), { pickId: "palierMot", reading: "Palier moteur côté poulie · 52 °C", label: "Palier moteur" });
  // Poulies + carter
  add(cyl(P.D1 / 2000, 0.06, 0x999999, [-0.05, 0.47, -0.32], "z"));
  add(cyl(P.D2 / 2000, 0.06, 0x999999, [0.55, 0.62, -0.32], "z"));
  const carter = box(1.0, 0.65, 0.08, 0xf2c200, [0.25, 0.58, -0.4]);
  carter.material = new THREE.MeshLambertMaterial({ color: 0xf2c200, transparent: true, opacity: 0.45 });
  add(carter, { pickId: "carter", reading: "Carter de protection des courroies (ne pas déposer en marche)" });
  // Compresseur bi-étagé
  const comp = group([0.55, 0.6, 0.05]);
  comp.add(box(0.5, 0.36, 0.45, 0x5b6b7a, [0, 0, 0]));
  comp.add(cyl(0.11, 0.35, 0x6f7f8f, [-0.1, 0.32, 0], "y"));
  comp.add(cyl(0.08, 0.3, 0x6f7f8f, [0.14, 0.3, 0], "y"));
  add(comp, { label: "Compresseur" });
  const cul = group([0.55, 1.12, 0.05]);
  cul.add(box(0.26, 0.06, 0.26, 0x8a5a44, [-0.1, -0.04, 0])); cul.add(box(0.2, 0.06, 0.2, 0x8a5a44, [0.14, -0.08, 0]));
  add(cul, { pickId: "culasse", reading: `Culasses · ${tCul} °C (surfaces chaudes : EPI obligatoires)` });
  add(box(0.12, 0.12, 0.12, 0xcfd8e3, [0.55, 0.62, -0.22]), { pickId: "palierComp", reading: "Palier du compresseur côté poulie · 61 °C", label: "Palier compr." });
  // Refroidisseur final
  const ref = group([1.7, 0.75, 0.2]);
  ref.add(box(0.3, 0.9, 0.5, 0x4f7f5f, [0, 0, 0]));
  for (let k = -0.4; k <= 0.4; k += 0.06) ref.add(box(0.31, 0.01, 0.51, 0x3d6a4c, [0, k, 0]));
  add(ref, { pickId: "refroid", reading: `Refroidisseur final · sortie air ${tRefr} °C · ailettes encrassées`, label: "Refroidisseur" });
  // Tuyauterie de refoulement (nue)
  const tub = new THREE.Group();
  const pipeMat = new THREE.MeshLambertMaterial({ color: 0x9b6b43 });
  const seg = (a, b) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b); const len = va.distanceTo(vb);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 14), pipeMat); m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); tub.add(m); };
  seg([0.6, 1.1, 0.05], [0.6, 1.45, 0.05]); seg([0.6, 1.45, 0.05], [1.7, 1.45, 0.05]); seg([1.7, 1.45, 0.05], [1.7, 1.2, 0.05]);
  seg([1.7, 0.3, 0.45], [1.7, 0.3, 1.2]); seg([1.7, 0.3, 1.2], [-1.6, 0.3, 1.2]);
  add(tub, { pickId: "tuyau", reading: `Tuyauterie de refoulement DN50 nue · paroi ${P.Tw} °C · ε = ${String(P.eps).replace(".", ",")}`, label: "Refoulement" });
  // Réservoir
  add(cyl(0.3, 1.1, 0x9aa5b1, [-2.1, 0.55, 1.2]), { pickId: "reservoir", reading: "Réservoir d'air 7 bar · 35 °C", label: "Réservoir" });
  // Mur du laboratoire qualité
  add(box(6, 2.2, 0.15, 0xc8c2b4, [0, 1.1, -1.25]), { pickId: "mur", reading: "Mur du laboratoire qualité · vibration perçue, balances qui dérivent", label: "Mur labo qualité", dy: 0.4 });
  S.request();
  return S;
}
