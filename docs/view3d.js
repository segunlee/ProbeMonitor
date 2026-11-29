// 3D 뷰 (three.js). 좌표: 일심 황도 J2000(x,y,z AU) → three(x, z, -y)로 변환해 황도면이 수평이 되게 한다.
// api = { TRAJ, items, state, warp(p)->[x,y,z], visibleIds(), onSelect(id) }
import * as THREE from "./vendor/three.bundle.js";
import { OrbitControls } from "./vendor/three.bundle.js";

const PLANET = {
  mercury: { ko: "수성", c: 0xb1b1b1, r: 0.07 }, venus: { ko: "금성", c: 0xe8cda0, r: 0.1 },
  earth: { ko: "지구", c: 0x4f9bff, r: 0.11 }, mars: { ko: "화성", c: 0xd9603b, r: 0.09 },
  jupiter: { ko: "목성", c: 0xd8b48a, r: 0.26 }, saturn: { ko: "토성", c: 0xe6d29a, r: 0.22, ring: true },
  uranus: { ko: "천왕성", c: 0x8fe3e8, r: 0.17 }, neptune: { ko: "해왕성", c: 0x4b6cff, r: 0.17 }
};
const ACT = 0x4fd1c5, END = 0xe0a458;

export function createView3D(host, api) {
  const { TRAJ, items, state } = api;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const labelLayer = document.createElement("div"); labelLayer.className = "lbl-layer"; host.appendChild(labelLayer);

  const scene = new THREE.Scene(); scene.background = null;
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 8000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 0.3; controls.maxDistance = 3000;
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const sunLight = new THREE.PointLight(0xffffff, 6, 0, 0); scene.add(sunLight);

  // 별 배경(장식)
  { const n = 1500, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.2832, s = Math.sqrt(1 - u * u), R = 3000;
      a[i * 3] = R * s * Math.cos(t); a[i * 3 + 1] = R * u; a[i * 3 + 2] = R * s * Math.sin(t); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8d99b8, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.6 }))); }

  let dyn = null, labels = [], probeObjs = {}, selTube = null, k = 1, extent = 14.5, running = false, anim = null;
  const V = (p) => { const w = api.warp(p); return new THREE.Vector3(w[0], w[2], -w[1]); };

  function disposeGroup(g) {
    g.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
    scene.remove(g);
  }
  function addLabel(text, vec, prio, extraCls) {
    const el = document.createElement("div"); el.className = "lbl " + (extraCls || ""); el.textContent = text; labelLayer.appendChild(el);
    const l = { el, vec, prio, show: () => true, w: text.length * 7 + 14 }; labels.push(l); return l;
  }
  function circle(R, color, seg = 128) {
    const pts = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)); }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }));
  }

  function rebuild() {
    if (dyn) disposeGroup(dyn);
    labels.forEach((l) => l.el.remove()); labels = []; probeObjs = {}; selTube = null;
    dyn = new THREE.Group(); scene.add(dyn);
    k = state.compress ? 1 : 8;               // 아이콘 크기 배율(비례 아님)
    extent = state.compress ? 14.5 : 200;
    // 거리 눈금 고리(황도면)
    for (const r of [1, 5, 10, 30, 100, 200]) {
      const R = state.compress ? Math.sqrt(r) : r; dyn.add(circle(R, 0x1c2646));
      addLabel(r + " AU", new THREE.Vector3(R, 0, 0), 3, "ring");
    }
    // 태양
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.28 * k, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffd24d }));
    dyn.add(sun);
    { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d").createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,210,77,.9)"); g.addColorStop(0.35, "rgba(255,190,60,.25)"); g.addColorStop(1, "rgba(255,190,60,0)");
      const ctx2 = c.getContext("2d"); ctx2.fillStyle = g; ctx2.fillRect(0, 0, 128, 128);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.scale.setScalar(2.6 * k); dyn.add(sp); }
    addLabel("태양", new THREE.Vector3(0, 0.4 * k, 0), 2);
    // 행성 + 궤도
    for (const [id, pl] of Object.entries(TRAJ.planets)) {
      const d = PLANET[id], pos = V(pl.now);
      const m = new THREE.Mesh(new THREE.SphereGeometry(d.r * k, 24, 16), new THREE.MeshStandardMaterial({ color: d.c, roughness: 0.8 }));
      m.position.copy(pos); dyn.add(m);
      if (d.ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(d.r * 1.4 * k, d.r * 2.2 * k, 48), new THREE.MeshBasicMaterial({ color: d.c, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
        rg.rotation.x = Math.PI / 2 - 0.47; rg.position.copy(pos); dyn.add(rg); }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pl.path.map(V)), new THREE.LineBasicMaterial({ color: 0x31407a }));
      dyn.add(line);
      addLabel(d.ko, pos.clone().add(new THREE.Vector3(0, d.r * k + 0.12 * k, 0)), 2, "planet");
    }
    // 탐사선
    for (const p of items) {
      const col = p.status === "active" ? ACT : END, pos = V(p.t.xyz), o = { group: new THREE.Group() };
      if (p.bn && p.t.positionKind === "bound") { const a = (p.bi / p.bn) * 6.2832; pos.x += Math.cos(a) * 0.22 * k; pos.z += Math.sin(a) * 0.22 * k; }
      const predicted = p.t.positionKind === "predicted";
      o.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.09 * k, 16, 12), new THREE.MeshBasicMaterial({ color: col, wireframe: predicted }));
      o.hit = new THREE.Mesh(new THREE.SphereGeometry(0.3 * k, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      o.hit.userData.id = p.id; o.group.add(o.mesh, o.hit); o.group.position.copy(pos);
      if (p.t.lastContact) {
        o.lc = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 * k), new THREE.MeshBasicMaterial({ color: col }));
        o.lc.position.copy(V(p.t.lastContact.xyz)); o.lc.visible = false; dyn.add(o.lc);
      }
      const pts = p.t.path.map(V);
      o.thin = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.45 }));
      o.pts = pts; o.pos = pos; o.col = col; dyn.add(o.group, o.thin);
      o.label = addLabel(p.nameEn.split(" / ")[0], pos.clone().add(new THREE.Vector3(0, 0.2 * k, 0)), 1, "probe");
      probeObjs[p.id] = o;
    }
    update();
  }

  function buildSelTube(o) {
    const pts = o.pts.filter((q, i, a) => i === 0 || q.distanceTo(a[i - 1]) > 1e-4);
    if (pts.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    return new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(pts.length * 2, 3000), 0.025 * k, 5), new THREE.MeshBasicMaterial({ color: o.col }));
  }

  // 선택/필터/경로표시 옵션 반영
  function update() {
    if (!dyn) return;
    const vis = new Set(api.visibleIds());
    if (selTube) { dyn.remove(selTube); selTube.geometry.dispose(); selTube.material.dispose(); selTube = null; }
    for (const [id, o] of Object.entries(probeObjs)) {
      const v = vis.has(id), sel = id === state.sel;
      o.group.visible = v; o.thin.visible = v && state.showAll && !sel;
      if (o.lc) o.lc.visible = v && (sel || state.showAll);
      o.label.show = () => v;
      o.mesh.scale.setScalar(sel ? 1.8 : 1); o.label.el.classList.toggle("sel", sel); o.label.prio = sel ? 0 : 1;
      if (sel && v) { selTube = buildSelTube(o); if (selTube) dyn.add(selTube); }
    }
  }

  function focus(id) {
    const o = id && probeObjs[id];
    const to = o ? o.pos.clone() : new THREE.Vector3(0, 0, 0);
    anim = { from: controls.target.clone(), to, t: 0 };
  }
  function reset() {
    controls.target.set(0, 0, 0); camera.position.set(0, extent * 0.85, extent * 1.55); controls.update(); anim = null;
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px";
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);

  const tmp = new THREE.Vector3();
  function updateLabels() {
    const w = host.clientWidth, h = host.clientHeight, boxes = [];
    const order = labels.slice().sort((a, b) => a.prio - b.prio);
    for (const l of order) {
      let ok = l.show();
      if (ok) {
        tmp.copy(l.vec); if (l.el.classList.contains("probe")) tmp.copy(l.vec);
        tmp.project(camera);
        const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
        if (tmp.z > 1 || x < -50 || x > w + 50 || y < -20 || y > h + 20) ok = false;
        else {
          const b = [x - l.w / 2, y - 8, l.w, 14];
          if (l.prio > 0 && boxes.some((q) => b[0] < q[0] + q[2] && b[0] + b[2] > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1])) ok = false;
          else { boxes.push(b); l.el.style.transform = "translate(" + (x - l.w / 2) + "px," + (y - 8) + "px)"; }
        }
      }
      l.el.style.display = ok ? "" : "none";
    }
  }

  function frame() {
    if (!running) return;
    if (anim) {
      anim.t = Math.min(1, anim.t + 0.06); const e = 1 - Math.pow(1 - anim.t, 3);
      const nt = anim.from.clone().lerp(anim.to, e), d = nt.clone().sub(controls.target);
      controls.target.copy(nt); camera.position.add(d); if (anim.t >= 1) anim = null;
    }
    controls.update(); renderer.render(scene, camera); updateLabels();
    requestAnimationFrame(frame);
  }

  // 클릭 선택
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const vis = new Set(api.visibleIds()), hits = Object.entries(probeObjs).filter(([id]) => vis.has(id)).map(([, o]) => o.hit);
    const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.id : null;
  }
  let down = null;
  renderer.domElement.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down) return; const mv = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (mv < 5) { const id = pick(e); if (id) api.onSelect(id); }
  });
  renderer.domElement.addEventListener("pointermove", (e) => { if (!down) renderer.domElement.style.cursor = pick(e) ? "pointer" : ""; });

  rebuild(); reset();
  return {
    show() { host.hidden = false; resize(); if (!running) { running = true; requestAnimationFrame(frame); } },
    hide() { running = false; host.hidden = true; },
    rebuild() { rebuild(); reset(); }, update, focus, reset,
    debug: () => ({ camera, controls, probeObjs })
  };
}
