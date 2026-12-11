import { startApp } from "../shared/app.js";
import { build, ECS } from "./content31.js";
import { sceneP101 } from "./scene31.js";
import { slotKeys, pinHash } from "./keys.js";
import { VERSION } from "./version.js";

startApp({
  ue: "31", version: VERSION, short: "Maintenance · P-101",
  title: "Mission P-101 · Outils et application de la maintenance",
  durationMin: 100, ecs: ECS, build, slotKeys, pinHash, scenes: { p101: sceneP101 },
  rules: `<ul>
  <li>Épreuve <b>individuelle</b> de 1 h 40. Téléphone en <b>mode avion</b>. Calculatrice autorisée, aucun document.</li>
  <li>Saisissez le <b>code de l'étiquette</b> de votre copie, puis la <b>clé de créneau</b> annoncée. Ne saisissez jamais votre nom.</li>
  <li>Quatre EC dans l'ordre de votre choix : <b>311</b> management, <b>312</b> disponibilité, <b>313</b> organisation et méthodes, <b>314</b> intervention en 3D. La durée indiquée suit le poids de chaque EC.</li>
  <li>Une faute grave de sécurité en 314 (démontage sans consignation complète) plafonne la note finale du GIM314 (simulateur et copie) à 8/20.</li>
  <li>Détaillez vos calculs sur la copie : ils sont notés. Vos réponses s'enregistrent automatiquement.</li>
  <li>À la fin, recopiez le <b>code de clôture</b> sur la copie et sur la liste de présence.</li>
  <li><i>EN: individual 1 h 40 exam, airplane mode, enter the code printed on your answer sheet and the session key, never your name. Copy the closing code on your sheet.</i></li></ul>`,
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
