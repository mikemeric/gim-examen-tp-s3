import { startApp } from "../shared/app.js";
import { build, ECS } from "./content33.js";
import { sceneC201 } from "./scene33.js";
import { slotKeys, pinHash } from "./keys.js";
import { VERSION } from "./version.js";

startApp({
  ue: "33", version: VERSION, short: "Méca-thermique · C-201",
  title: "Mission C-201 · Spécialisation en mécanique et thermique",
  durationMin: 100, ecs: ECS, build, slotKeys, pinHash, scenes: { c201: sceneC201 },
  rules: `<ul>
  <li>Épreuve <b>individuelle</b> de 1 h 40. Téléphone en <b>mode avion</b>. Calculatrice autorisée, aucun document.</li>
  <li>Saisissez le <b>code de l'étiquette</b> de votre copie, puis la <b>clé de créneau</b> annoncée. Ne saisissez jamais votre nom.</li>
  <li>Quatre EC : <b>331</b> DAO (sur portable, dans AutoCAD), <b>332</b> vibratoire, <b>333</b> thermique, <b>334</b> synthèse. 334 s'ouvre après la remise de 332 et 333.</li>
  <li>Le demi-groupe <b>a</b> commence par la DAO (331), le demi-groupe <b>b</b> par 332 et 333 ; échange des places à mi-parcours (35 min).</li>
  <li>Détaillez vos calculs sur la copie : ils sont notés. Vos réponses s'enregistrent automatiquement, même si le téléphone s'éteint.</li>
  <li>À la fin, recopiez le <b>code de clôture</b> sur la copie et sur la liste de présence.</li>
  <li><i>EN: individual 1 h 40 exam, airplane mode, enter the code printed on your answer sheet and the session key, never your name. Copy the closing code on your sheet.</i></li></ul>`,
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
