import { state, warp, color } from "./state.js";
export function createMap({ TRAJ, visibleItems, select }) {
  const $ = (id) => document.getElementById(id);
  const COL = { act: "#5eead4", end: "#f5b86b", planet: "#7d93d6" };
  const PLANET_KO = {
    mercury: "수성",
    venus: "금성",
    earth: "지구",
    mars: "화성",
    jupiter: "목성",
    saturn: "토성",
    uranus: "천왕성",
    neptune: "해왕성",
  };
  const offsetPx = (p, r) =>
    p.bn
      ? [
          Math.cos((p.bi / p.bn) * 6.2832 - 1.57) * r,
          Math.sin((p.bi / p.bn) * 6.2832 - 1.57) * r,
        ]
      : [0, 0];
  const AU_KM = 149597870.7,
    BODY_KO = { mars: "화성", venus: "금성" };
  const canvas = $("map"),
    ctx = canvas.getContext("2d");
  let W = 0,
    H = 0,
    DPR = 1,
    markers = [];
  const fR = (r) =>
    state.compress && state.view !== "earth" ? Math.sqrt(r) : r;
  const toScr = (x, y) => [
    W / 2 + (x - state.cx) * state.scale,
    H / 2 - (y - state.cy) * state.scale,
  ];
  const P2 = (p) => {
    const w = warp(p);
    return toScr(w[0], w[1]);
  };
  function setRadius(R) {
    state.R = R;
    state.cx = 0;
    state.cy = 0;
    state.scale = ((Math.min(W, H) / 2) * 0.92) / fR(R);
    document
      .querySelectorAll("#zoom button")
      .forEach((b) => b.classList.toggle("on", +b.dataset.r === R));
    draw();
  }
  function resize() {
    DPR = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    setRadius(state.R);
  }
  function strokePath(pts, dashFrom) {
    ctx.beginPath();
    pts.forEach((q, i) => {
      const [x, y] = P2(q);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  function nearestIdx(path, xy) {
    let bi = 0,
      bd = Infinity;
    path.forEach((q, i) => {
      const d = (q[0] - xy[0]) ** 2 + (q[1] - xy[1]) ** 2;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    return bi;
  }
  function drawProbePath(p, sel, dim) {
    const col = color(p),
      path = p.t.path;
    ctx.strokeStyle = col;
    ctx.lineWidth = sel ? 2.5 : 1.2;
    ctx.globalAlpha = sel ? 1 : dim ? 0.18 : 0.5;
    if (p.t.lastContact) {
      const i = nearestIdx(path, p.t.lastContact.xy);
      ctx.setLineDash([]);
      strokePath(path.slice(0, i + 1));
      ctx.setLineDash([4, 4]);
      strokePath(path.slice(i));
      ctx.setLineDash([]);
    } else strokePath(path);
    ctx.globalAlpha = 1;
  }
  const STARS = Array.from({ length: 160 }, (_, i) => {
    const r = (n) => {
      const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    return [r(1), r(2), r(3)];
  });
  function drawStars() {
    for (const [x, y, z] of STARS) {
      ctx.fillStyle = "rgba(190,205,240," + (0.15 + z * 0.45).toFixed(2) + ")";
      ctx.fillRect(x * W, y * H, z > 0.85 ? 1.6 : 1, z > 0.85 ? 1.6 : 1);
    }
  }
  function drawEarth() {
    const [sx, sy] = toScr(0, 0),
      km = (v) => v / AU_KM;
    ctx.font = "11px system-ui, sans-serif";
    ctx.lineWidth = 1;
    for (const [k, lab] of [
      [100000, "10만 km"],
      [384400, "38.4만 km (달 평균 거리)"],
      [1000000, "100만 km"],
      [1500000, "150만 km (L1·L2 부근)"],
    ]) {
      const rp = km(k) * state.scale;
      if (rp < 14 || rp > Math.max(W, H) * 2) continue;
      ctx.strokeStyle = "#1c2646";
      ctx.beginPath();
      ctx.arc(sx, sy, rp, 0, 7);
      ctx.stroke();
      ctx.fillStyle = "#4b5a86";
      ctx.fillText(lab, sx + rp * 0.72 + 4, sy - rp * 0.72 - 3);
    }
    // 달 궤도와 달
    ctx.strokeStyle = "#3a4a7a";
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    TRAJ.moon.path.forEach((q, i) => {
      const [x, y] = toScr(q[0], q[1]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const [mx, my] = toScr(TRAJ.moon.now[0], TRAJ.moon.now[1]);
    // L1/L2(태양-지구 방향 약 150만 km)
    const e = TRAJ.planets.earth.now,
      el = Math.hypot(e[0], e[1]),
      ux = -e[0] / el,
      uy = -e[1] / el;
    for (const [nm, sgn] of [
      ["L1(태양 쪽)", 1],
      ["L2", -1],
    ]) {
      const [lx, ly] = toScr(ux * 0.01 * sgn, uy * 0.01 * sgn);
      ctx.strokeStyle = "#7aa2ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx - 4, ly - 4);
      ctx.lineTo(lx + 4, ly + 4);
      ctx.moveTo(lx + 4, ly - 4);
      ctx.lineTo(lx - 4, ly + 4);
      ctx.stroke();
      ctx.fillStyle = "#7aa2ff";
      ctx.fillText(nm, lx + 7, ly + 4);
    }
    {
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 22);
      g.addColorStop(0, "rgba(90,169,255,.5)");
      g.addColorStop(1, "rgba(90,169,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, 22, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#5aa9ff";
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#8d99b8";
      ctx.fillText("지구", sx + 9, sy - 8);
    }
    ctx.fillStyle = "#b8c0d4";
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#8d99b8";
    ctx.fillText("달", mx + 7, my - 6);
    // 탐사선
    const vis = visibleItems().filter((p) => p.region),
      P = (p) => {
        const o = offsetPx(p, 11),
          q = toScr(p.t.geo.xyz[0], p.t.geo.xyz[1]);
        return p.category === "moon" && Math.hypot(q[0] - mx, q[1] - my) < 10
          ? [q[0] + o[0], q[1] + o[1]]
          : q;
      };
    const pathOf = (p, sel) => {
      ctx.strokeStyle = color(p);
      ctx.lineWidth = sel ? 2.2 : 1.1;
      ctx.globalAlpha = sel ? 1 : 0.5;
      ctx.beginPath();
      p.t.geo.path.forEach((q, i) => {
        const [x, y] = toScr(q[0], q[1]);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    vis
      .filter((p) => state.showAll || state.compare.includes(p.id))
      .forEach((p) => p.id !== state.sel && pathOf(p, false));
    const sp = vis.find((p) => p.id === state.sel);
    if (sp) pathOf(sp, true);
    markers = [];
    const placed = [];
    for (const p of vis
      .slice()
      .sort((a, b) => (b.id === state.sel) - (a.id === state.sel))) {
      const [x, y] = P(p),
        col = color(p),
        sel = p.id === state.sel;
      markers.push({ id: p.id, x, y });
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, sel ? 6.5 : 4.5, 0, 7);
      ctx.fill();
      if (sel || state.hover === p.id) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, 7);
        ctx.stroke();
      }
      const label = p.nameEn,
        w = ctx.measureText(label).width,
        box = [x + 9, y - 7, w, 12];
      if (
        !sel &&
        placed.some(
          (b) =>
            box[0] < b[0] + b[2] &&
            box[0] + box[2] > b[0] &&
            box[1] < b[1] + b[3] &&
            box[1] + box[3] > b[1],
        )
      )
        continue;
      placed.push(box);
      ctx.fillStyle = sel ? "#fff" : "#c6d0ea";
      ctx.fillText(label, x + 9, y + 4);
    }
  }
  function draw() {
    if (state.view === "3d") return;
    ctx.clearRect(0, 0, W, H);
    drawStars();
    if (state.view === "earth") return drawEarth();
    ctx.font = "11px system-ui, sans-serif";
    const [sx, sy] = toScr(0, 0);
    // 거리 눈금
    ctx.lineWidth = 1;
    for (const r of [1, 5, 10, 30, 50, 100, 150, 200]) {
      const rp = fR(r) * state.scale;
      if (rp < 14 || rp > Math.max(W, H) * 2) continue;
      ctx.strokeStyle = "#1c2646";
      ctx.beginPath();
      ctx.arc(sx, sy, rp, 0, 7);
      ctx.stroke();
      ctx.fillStyle = "#4b5a86";
      ctx.fillText(r + " AU", sx + rp + 3, sy - 3);
    }
    // 행성
    for (const [k, pl] of Object.entries(TRAJ.planets)) {
      const orbitPx =
        fR(Math.hypot(pl.now[0], pl.now[1], pl.now[2])) * state.scale;
      if (orbitPx < 3) continue;
      ctx.strokeStyle = "#31407a";
      ctx.lineWidth = 1;
      strokePath(pl.path);
      const [x, y] = P2(pl.now);
      ctx.fillStyle = k === "earth" ? "#5aa9ff" : COL.planet;
      ctx.beginPath();
      ctx.arc(x, y, k === "earth" ? 3.5 : 2.5, 0, 7);
      ctx.fill();
      if (orbitPx > 9) {
        ctx.fillStyle = "#8d99b8";
        ctx.fillText(PLANET_KO[k], x + 5, y - 5);
      }
    }
    {
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 26);
      g.addColorStop(0, "rgba(255,210,77,.55)");
      g.addColorStop(1, "rgba(255,210,77,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "#ffd24d";
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, 7);
    ctx.fill();
    // 탐사선 경로: 비선택 먼저, 선택 마지막
    const vis = visibleItems().filter(
      (p) => !p.region || p.id === state.sel || state.compare.includes(p.id),
    );
    for (const p of vis)
      if ((state.showAll || state.compare.includes(p.id)) && p.id !== state.sel)
        drawProbePath(p, false, !!state.sel && !state.compare.includes(p.id));
    const selP = vis.find((p) => p.id === state.sel);
    if (selP) drawProbePath(selP, true, false);
    // 마커
    markers = [];
    const placed = [];
    const order = vis
      .slice()
      .sort((a, b) => (b.id === state.sel) - (a.id === state.sel));
    for (const p of order) {
      let [x, y] = P2(p.t.xyz);
      if (p.bound) {
        const o = offsetPx(p, 11);
        x += o[0];
        y += o[1];
      }
      const col = color(p),
        sel = p.id === state.sel;
      markers.push({ id: p.id, x, y });
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      if (p.t.lastContact && state.date >= p.end && (state.showAll || sel)) {
        const [lx, ly] = P2(p.t.lastContact.xyz);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx - 4, ly - 4);
        ctx.lineTo(lx + 4, ly + 4);
        ctx.moveTo(lx + 4, ly - 4);
        ctx.lineTo(lx - 4, ly + 4);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, sel ? 7 : 5, 0, 7);
      if (p.predicted) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.fill();
      }
      if (sel || state.hover === p.id) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, 7);
        ctx.stroke();
      }
      // 라벨(겹침 회피)
      const label = p.nameEn.split(" / ")[0],
        w = ctx.measureText(label).width;
      const box = [x + 10, y - 7, w, 12];
      if (
        !sel &&
        placed.some(
          (b) =>
            box[0] < b[0] + b[2] &&
            box[0] + box[2] > b[0] &&
            box[1] < b[1] + b[3] &&
            box[1] + box[3] > b[1],
        )
      )
        continue;
      placed.push(box);
      ctx.fillStyle = sel ? "#fff" : "#c6d0ea";
      ctx.fillText(label, x + 10, y + 4);
    }
    // 스케일 표시
  }

  // ---------- 입력 ----------
  function pick(e) {
    const r = canvas.getBoundingClientRect(),
      mx = e.clientX - r.left,
      my = e.clientY - r.top;
    let best = null,
      bd = 12 * 12;
    for (const m of markers) {
      const d = (m.x - mx) ** 2 + (m.y - my) ** 2;
      if (d < bd) {
        bd = d;
        best = m.id;
      }
    }
    return best;
  }
  let drag = null,
    moved = false;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, cx: state.cx, cy: state.cy };
    moved = false;
  });
  window.addEventListener("pointerup", () => {
    drag = null;
    canvas.classList.remove("drag");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) {
        moved = true;
        canvas.classList.add("drag");
      }
      state.cx = drag.cx - dx / state.scale;
      state.cy = drag.cy + dy / state.scale;
      draw();
      return;
    }
    const h = pick(e);
    if (h !== state.hover) {
      state.hover = h;
      canvas.style.cursor = h ? "pointer" : "";
      draw();
    }
  });
  canvas.addEventListener("click", (e) => {
    if (moved) return;
    const id = pick(e);
    if (id) select(id);
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect(),
        mx = e.clientX - r.left,
        my = e.clientY - r.top;
      const wx = state.cx + (mx - W / 2) / state.scale,
        wy = state.cy - (my - H / 2) / state.scale;
      const f = Math.exp(-e.deltaY * 0.0015);
      state.scale = Math.min(Math.max(state.scale * f, 2), 1e7);
      state.cx = wx - (mx - W / 2) / state.scale;
      state.cy = wy + (my - H / 2) / state.scale;
      document
        .querySelectorAll("#zoom button")
        .forEach((b) => b.classList.remove("on"));
      draw();
    },
    { passive: false },
  );

  const pointers = new Map();
  let pinch;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      drag = null;
      moved = true;
      pinch = distance();
    }
  };
  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      const d = distance();
      state.scale = Math.min(
        1e7,
        Math.max(2, (state.scale * d) / Math.max(1, pinch)),
      );
      pinch = d;
      draw();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    drag = null;
  };
  return {
    resize,
    draw,
    setRadius,
    zoom: (f) => {
      state.scale *= f;
      draw();
    },
  };
}
