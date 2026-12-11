// Socle 3D léger (Three.js) : rendu à la demande, sélection au toucher, étiquettes.
import * as THREE from "./vendor/three.module.min.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
export { THREE };

export function makeStage(host, { target = [0, 0.6, 0], camPos = [3.2, 2.4, 3.6], onPick, labels = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: (window.devicePixelRatio || 1) < 2, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0f18);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 100);
  camera.position.set(...camPos);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...target);
  controls.enableDamping = false;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 1; controls.maxDistance = 12;
  scene.add(new THREE.HemisphereLight(0xdde8ff, 0x303540, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(4, 6, 3); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshLambertMaterial({ color: 0x3a4250 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new THREE.GridHelper(14, 28, 0x55607a, 0x454e60); grid.position.y = 0.002; scene.add(grid);

  const pickables = [];
  const tags = [];
  let frame = 0;
  const render = () => {
    frame = 0;
    renderer.render(scene, camera);
    if (labels) {
      const w = host.clientWidth, hgt = host.clientHeight, v = new THREE.Vector3();
      tags.forEach(t => {
        t.obj.getWorldPosition(v); v.y += t.dy; v.project(camera);
        const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
        t.el.style.display = vis ? "block" : "none";
        t.el.style.left = `${(v.x + 1) / 2 * w}px`; t.el.style.top = `${(1 - v.y) / 2 * hgt}px`;
      });
    }
  };
  const request = () => { if (!frame) frame = requestAnimationFrame(render); };
  controls.addEventListener("change", request);
  const resize = () => {
    const w = host.clientWidth || 300, hh = host.clientHeight || 300;
    renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); request();
  };
  const ro = new ResizeObserver(resize); ro.observe(host);

  // Sélection : un appui court (sans glisser) déclenche onPick.
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY, Date.now()]; });
  renderer.domElement.addEventListener("pointerup", e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    const dt = Date.now() - down[2]; down = null;
    if (moved > 8 || dt > 600) return;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(pickables, true)[0];
    if (!hit) return;
    let o = hit.object; while (o && !o.userData.pickId) o = o.parent;
    if (!o) return;
    highlight(o);
    onPick?.({ pickId: o.userData.pickId, reading: typeof o.userData.reading === "function" ? o.userData.reading() : o.userData.reading });
  });

  let lastHi = null;
  function highlight(o) {
    if (lastHi) lastHi.traverse(m => { if (m.material && m.userData.baseEmissive !== undefined) m.material.emissive.setHex(m.userData.baseEmissive); });
    o.traverse(m => { if (m.material?.emissive) { m.userData.baseEmissive ??= m.material.emissive.getHex(); m.material.emissive.setHex(0x554400); } });
    lastHi = o; request();
  }

  const mats = {};
  const mat = (color, opts = {}) => {
    const key = color + JSON.stringify(opts);
    return mats[key] ??= new THREE.MeshLambertMaterial({ color, ...opts });
  };
  // Les matériaux des objets sélectionnables sont dupliqués pour la surbrillance.
  const own = m => m.clone();

  function add(mesh, { pickId, reading, label, parent = scene, dy = 0.15 } = {}) {
    parent.add(mesh);
    if (pickId) {
      mesh.userData.pickId = pickId; mesh.userData.reading = reading;
      mesh.traverse(m => { if (m.material) m.material = own(m.material); });
      pickables.push(mesh);
    }
    if (label && labels) {
      const el = document.createElement("div"); el.className = "lbl"; el.textContent = label; host.append(el);
      tags.push({ obj: mesh, el, dy });
    }
    return mesh;
  }
  const box = (w, hh, d, color, pos = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat(color)); m.position.set(...pos); return m; };
  const cyl = (r, len, color, pos = [0, 0, 0], axis = "y", seg = 20) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat(color));
    if (axis === "x") m.rotation.z = Math.PI / 2; if (axis === "z") m.rotation.x = Math.PI / 2;
    m.position.set(...pos); return m;
  };
  const group = (pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); return g; };

  resize();
  const api = {
    THREE, scene, camera, controls, renderer, add, box, cyl, group, mat, request, highlight,
    dispose() { ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); host.replaceChildren(); },
    // Position écran d'un élément sélectionnable (utilisé par les tests automatiques).
    screenOf(id) {
      const o = pickables.find(p => p.userData.pickId === id); if (!o) return null;
      const v = new THREE.Vector3(); new THREE.Box3().setFromObject(o).getCenter(v); v.project(camera);
      const r = renderer.domElement.getBoundingClientRect();
      return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
    },
  };
  window.__stage = api;
  return api;
}
