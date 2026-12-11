// Tracé d'un spectre FFT simulé (raies + bruit) sur un canvas.
import { rng, hash32 } from "./core.js";

export function drawSpectra(root) {
  root.querySelectorAll("canvas[data-spec]").forEach(cv => {
    const spec = JSON.parse(cv.dataset.spec);
    const W = cv.clientWidth || 600, H = Math.round(W * 0.5);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    const L = 44, R = 10, T = 14, B = 30, fmax = spec.fmax, amax = spec.amax;
    const x = f => L + (W - L - R) * f / fmax, y = a => H - B - (H - T - B) * a / amax;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "#103848"; g.lineWidth = 1; g.font = "11px monospace"; g.fillStyle = "#7fd8ff";
    for (let f = 0; f <= fmax + 1e-9; f += spec.fstep) { g.beginPath(); g.moveTo(x(f), T); g.lineTo(x(f), H - B); g.stroke(); g.fillText(String(f), x(f) - 6, H - B + 14); }
    for (let a = 0; a <= amax + 1e-9; a += spec.astep) { g.beginPath(); g.moveTo(L, y(a)); g.lineTo(W - R, y(a)); g.stroke(); g.fillText(a.toFixed(1), 4, y(a) + 4); }
    g.fillText("Hz", W - 24, H - 4); g.fillText(spec.unit || "mm/s eff", L + 4, T + 10);
    // Bruit + raies avec un léger étalement (fenêtre de Hanning).
    const r = rng(hash32(cv.dataset.spec));
    const df = fmax / 800, pts = [];
    for (let f = 0; f <= fmax; f += df) {
      let a = 0.02 + 0.03 * r();
      spec.peaks.forEach(([pf, pa]) => { const d = (f - pf) / (df * 1.2); a = Math.max(a, pa * Math.exp(-d * d)); });
      pts.push([f, a]);
    }
    g.strokeStyle = "#ffc61a"; g.lineWidth = 1.4; g.beginPath();
    pts.forEach(([f, a], i) => i ? g.lineTo(x(f), y(a)) : g.moveTo(x(f), y(a))); g.stroke();
  });
}
