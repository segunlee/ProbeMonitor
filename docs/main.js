// Probe Monitor — 바닐라 JS / Canvas. 데이터: data/trajectories.js(Horizons 자동생성) + data/probes.js(수기)
(function () {
  "use strict";
  const TRAJ = window.TRAJ, META = window.PROBES;
  if (!TRAJ || !META) { document.body.textContent = "데이터 파일을 불러오지 못했습니다."; return; }

  document.getElementById("asOf").textContent = TRAJ.asOf;

  const COL = { act: "#5eead4", end: "#f5b86b", planet: "#7d93d6" };
  const PLANET_KO = { mercury: "수성", venus: "금성", earth: "지구", mars: "화성", jupiter: "목성", saturn: "토성", uranus: "천왕성", neptune: "해왕성" };

  // 메타와 궤적 결합
  const items = [];
  for (const m of META) {
    const t = TRAJ.probes[m.id];
    if (!t) { console.warn("궤적 데이터 없음:", m.id); continue; }
    items.push(Object.assign({ category: "deep" }, m, { t }));
  }
  // 같은 천체(화성·금성·달) 주변에 겹치는 탐사선은 화면에서 천체 주위로 흩어서 표시(위치는 동일, 표시 오프셋만 다름)
  { const groups = {};
    for (const p of items) { const key = p.t.boundTo || (p.category === "moon" ? "moon" : null); if (key) (groups[key] = groups[key] || []).push(p); }
    for (const g of Object.values(groups)) g.forEach((p, i) => { p.bi = i; p.bn = g.length; }); }
  const offsetPx = (p, r) => (p.bn ? [Math.cos((p.bi / p.bn) * 6.2832 - 1.57) * r, Math.sin((p.bi / p.bn) * 6.2832 - 1.57) * r] : [0, 0]);
  const AU_KM = 149597870.7, BODY_KO = { mars: "화성", venus: "금성" };
  const state = { filter: "all", cat: "all", sort: "sun", R2d: 190, sel: null, hover: null, cx: 0, cy: 0, scale: 1, R: 190, view: "2d", compress: true, showAll: false };
  let view3d = null;
  const $ = (id) => document.getElementById(id);
  const canvas = $("map"), ctx = canvas.getContext("2d");
  let W = 0, H = 0, DPR = 1, markers = [];

  // ---------- 포맷 ----------
  const fmtAU = (v) => (v >= 100 ? v.toFixed(2) : v >= 10 ? v.toFixed(3) : v.toFixed(3)) + " AU";
  function fmtKm(km) {
    if (km >= 1e8) return (km / 1e8).toFixed(1) + "억 km";
    return Math.round(km / 1e4).toLocaleString("ko-KR") + "만 km";
  }
  function fmtLT(min) {
    if (min >= 60) return Math.floor(min / 60) + "시간 " + Math.round(min % 60) + "분";
    if (min >= 1) return Math.floor(min) + "분 " + Math.round((min % 1) * 60) + "초";
    return Math.round(min * 60) + "초";
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const kindLabel = (p) => p.t.positionKind === "current" ? "현재" : p.t.positionKind === "predicted" ? "예측 현재" : p.t.positionKind === "bound" ? BODY_KO[p.t.boundTo] + " 궤도·표면" : "종료 지점";

  // ---------- 이미지 ----------
  const IMG = window.IMAGES || {};
  const isContain = (p) => /\.png$/i.test((IMG[p.id] || {}).file || "");
  function imgTag(p, small) {
    const im = IMG[p.id];
    const ph = '<span class="ph">' + esc(p.nameEn.charAt(0)) + "</span>";
    if (!im) return ph;
    const src = small ? im.file.replace("img/", "img/t/") : im.file;
    return ph + '<img src="' + esc(src) + '" alt="' + esc(p.nameEn + " — " + im.caption) + '" loading="lazy" ' + (small ? 'onerror="if(!this.dataset.f){this.dataset.f=1;this.src=\'' + esc(im.file) + '\'}else{this.remove()}"' : 'onerror="this.remove()"') + ">";
  }

  // ---------- 목록 ----------
  function visibleItems() {
    let a = items.filter((p) => (state.filter === "all" || p.status === state.filter) && (state.cat === "all" || p.category === state.cat));
    const grp = (p) => (p.t.positionKind === "final" ? 1 : 0); // 종료 지점은 현재/예측 거리와 섞어 순위 매기지 않음
    const cmp = {
      sun: (a, b) => grp(a) - grp(b) || b.t.sunDistAU - a.t.sunDistAU,
      earth: (a, b) => grp(a) - grp(b) || b.t.earthDistAU - a.t.earthDistAU,
      launch: (a, b) => a.launch - b.launch,
      name: (a, b) => a.name.localeCompare(b.name, "ko")
    }[state.sort];
    return a.sort(cmp);
  }
  function renderList() {
    const ul = $("list"); ul.innerHTML = "";
    for (const p of visibleItems()) {
      const li = document.createElement("li");
      li.className = p.status + (state.sel === p.id ? " sel" : "");
      li.tabIndex = 0; li.dataset.id = p.id;
      const tag = p.t.positionKind === "final" ? '<span class="tag">종료 지점</span>' : p.t.positionKind === "predicted" ? '<span class="tag">예측</span>' : p.t.positionKind === "bound" ? '<span class="tag">' + BODY_KO[p.t.boundTo] + ' 주변</span>' : p.region ? '<span class="tag">지구 주변</span>' : "";
      const dist = state.sort === "earth" ? p.t.earthDistAU : p.t.sunDistAU;
      li.innerHTML = '<div class="thumb' + (isContain(p) ? " contain" : "") + '">' + imgTag(p, true) + '</div><div><div class="nm">' + esc(p.name) + tag + '</div><div class="sub">' +
        esc(p.agency) + " · " + p.launch + " · " + (p.status === "active" ? "활동 중" : "종료") +
        '</div></div><div class="dist">' + fmtAU(dist) + "<small>" + (state.sort === "earth" ? "지구에서" : "태양에서") + "</small></div>";
      li.addEventListener("click", () => select(p.id));
      li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(p.id); } });
      ul.appendChild(li);
    }
    const act = items.filter((p) => p.status === "active").length;
    $("statTotal").textContent = "탐사선 " + items.length + "기";
    $("statActive").textContent = "활동 중 " + act;
  }

  // ---------- 상세 ----------
  function renderEmpty(box) {
    const live = items.filter((p) => p.status === "active" && !p.region);
    const far = live.reduce((a, b) => (b.t.sunDistAU > a.t.sunDistAU ? b : a)), near = live.reduce((a, b) => (b.t.sunDistAU < a.t.sunDistAU ? b : a));
    const close = live.reduce((a, b) => (b.t.earthDistAU < a.t.earthDistAU ? b : a));
    const fact = (label, p, val) => '<div class="fact" data-id="' + p.id + '"><small>' + label + "</small><b>" + esc(p.name) + "</b><span>" + val + "</span></div>";
    box.innerHTML = '<div class="detail-empty"><h2>탐사선을 선택하세요</h2><p>목록이나 지도의 마커를 누르면 사진, 현재 거리, 광행시간, 비행 경로가 여기에 표시되고 지도에 경로가 그려집니다.</p><div class="facts">' +
      fact("태양에서 가장 먼 탐사선", far, fmtAU(far.t.sunDistAU)) + fact("태양에 가장 가까운 탐사선", near, fmtAU(near.t.sunDistAU)) + fact("지금 지구와 가장 가까운 탐사선", close, fmtAU(close.t.earthDistAU)) +
      '</div><p class="fineprint" style="margin-top:16px">기준일 ' + esc(TRAJ.asOf) + ' · 종료 지점 항목은 위 비교에서 제외했습니다.</p></div>';
    box.querySelectorAll(".fact").forEach((f) => f.addEventListener("click", () => select(f.dataset.id)));
  }
  function renderDetail() {
    const box = $("detail"), p = items.find((x) => x.id === state.sel);
    if (!p) return renderEmpty(box);
    const t = p.t, dxy = Math.hypot(t.xyz[0], t.xyz[1]), im = IMG[p.id];
    const when = t.positionKind === "bound" ? TRAJ.asOf + " 기준 · 위치는 " + BODY_KO[t.boundTo] + "과 동일(수천 km 이내). 지도에서는 겹침을 피하려 행성 주위에 흩어 표시" : p.region ? TRAJ.asOf + " 기준 · 지구에서 " + fmtKm(t.geo.distKm) + " (지구 중심). '지구 주변' 뷰에서 확대 표시" : t.positionKind === "current" ? TRAJ.asOf + " 기준" : t.positionKind === "predicted" ? TRAJ.asOf + " 기준 · 교신 두절 후 Horizons 예측 궤도에 의한 추정" : "임무 종료 시점(" + t.positionDate + ") 기준";
    const credit = im ? esc(im.caption) + " · " + (im.author ? esc(im.author) + " · " : "") + '<a href="' + esc(im.page) + '" target="_blank" rel="noopener">' + esc(im.license || "출처") + "</a>" : "";
    let h = '<div class="hero' + (isContain(p) ? " contain" : "") + '">' + imgTag(p) + '<button class="close" type="button" aria-label="선택 해제" id="closeDetail">×</button>' + (im ? '<div class="cap">' + credit + "</div>" : "") + "</div>";
    h += '<div class="dbody"><h2>' + esc(p.name) + '</h2><div class="en">' + esc(p.nameEn) + ' <span class="badge ' + p.status + '">' + (p.status === "active" ? "활동 중" : "종료") + "</span></div>";
    h += '<div class="status">' + esc(p.statusNote) + '</div><p class="sum">' + esc(p.summary) + "</p>";
    h += '<div class="sec">' + kindLabel(p) + ' 위치</div><p class="poskind">' + esc(when) + "</p>";
    const km = (v) => '<div class="s">' + fmtKm(v) + "</div>";
    h += '<div class="tiles"><div class="tile"><small>태양 거리</small><div class="v">' + t.sunDistAU.toFixed(t.sunDistAU >= 100 ? 2 : 3) + "<i>AU</i></div>" + km(t.sunDistKm) + "</div>" +
      '<div class="tile"><small>지구 거리</small><div class="v">' + t.earthDistAU.toFixed(t.earthDistAU >= 100 ? 2 : 3) + "<i>AU</i></div>" + km(t.earthDistKm) + "</div>" +
      '<div class="tile"><small>광행시간(편도)</small><div class="v">' + fmtLT(t.lightTimeMin) + "</div></div>" +
      '<div class="tile"><small>황위</small><div class="v">' + t.eclipticLatDeg + "<i>°</i></div></div></div>";
    if (Math.abs(t.eclipticLatDeg) >= 10) h += '<p class="warn">황도면에서 ' + Math.abs(t.eclipticLatDeg) + "° 벗어나 있어, 평면도상 거리(" + fmtAU(dxy) + ")는 실제 태양 거리(" + fmtAU(t.sunDistAU) + ")보다 짧게 보입니다.</p>";
    if (t.lastContact) h += '<p class="warn">마지막 교신/종료 지점(' + t.lastContact.date + "): 태양 거리 " + fmtAU(t.lastContact.sunDistAU) + " — 지도에 ✕(3D는 ◆)로 표시.</p>";
    h += '<div class="sec">임무</div><dl class="kv"><dt>발사 기관</dt><dd>' + esc(p.agency) + "</dd><dt>발사 연도</dt><dd>" + p.launch + "</dd><dt>목적지</dt><dd>" + esc(p.destination) + "</dd></dl>";
    h += '<div class="sec">대표 경로</div><ol class="timeline">' + p.path.replace(/\.$/, "").split(/\s*→\s*/).map((x) => "<li>" + esc(x) + "</li>").join("") + "</ol>";
    h += '<div class="sec">출처</div><ul class="src">' + p.sources.map((s) => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + "</a></li>").join("") + "</ul>";
    h += '<p class="fineprint">개략도입니다. 위치는 Horizons 기하학적 좌표(광행시간 보정 없음)이며, 임무 상태 문구의 확인 수준은 "' + esc({ official: "공식 페이지", report: "보도/검색 요약", background: "과거 사실(재확인 안 함)" }[p.confidence]) + '"입니다.</p></div>';
    box.innerHTML = h; box.scrollTop = 0;
    $("closeDetail").addEventListener("click", () => select(p.id));
  }

  function refresh() { draw(); if (view3d) view3d.update(); }
  function select(id) {
    state.sel = state.sel === id ? null : id;
    const sp = items.find((p) => p.id === state.sel);
    if (sp && sp.region && state.view !== "earth") setView("earth");
    else if (sp && !sp.region && state.view === "earth") setView("2d");
    if (sp && state.view === "2d") { // 선택한 탐사선이 화면 밖이면 알맞은 배율로 자동 전환
      const need = [2, 7, 50, 190].find((r) => r >= sp.t.sunDistAU * 1.05) || 190;
      if (sp.t.boundTo && state.R > 7) setRadius(2); else if (need > state.R) setRadius(need);
    }
    renderList(); renderDetail(); refresh();
    if (view3d && state.view === "3d") view3d.focus(state.sel);
  }

  // ---------- 지도 ----------
  // 거리 압축: 3D 반경 r을 √r로 변환(방향 유지). 모든 경로·행성·마커에 동일하게 적용.
  function warp(p) {
    const z = p[2] || 0;
    if (!state.compress) return [p[0], p[1], z];
    const r = Math.hypot(p[0], p[1], z); if (r < 1e-9) return [0, 0, 0];
    const k = Math.sqrt(r) / r; return [p[0] * k, p[1] * k, z * k];
  }
  const fR = (r) => (state.compress && state.view !== "earth" ? Math.sqrt(r) : r);
  const toScr = (x, y) => [W / 2 + (x - state.cx) * state.scale, H / 2 - (y - state.cy) * state.scale];
  const P2 = (p) => { const w = warp(p); return toScr(w[0], w[1]); };
  function setRadius(R) {
    state.R = R; state.cx = 0; state.cy = 0;
    state.scale = (Math.min(W, H) / 2) * 0.92 / fR(R);
    document.querySelectorAll("#zoom button").forEach((b) => b.classList.toggle("on", +b.dataset.r === R));
    draw();
  }
  function resize() {
    DPR = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect(); W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    setRadius(state.R);
  }
  function strokePath(pts, dashFrom) {
    ctx.beginPath();
    pts.forEach((q, i) => { const [x, y] = P2(q); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  }
  function nearestIdx(path, xy) {
    let bi = 0, bd = Infinity;
    path.forEach((q, i) => { const d = (q[0] - xy[0]) ** 2 + (q[1] - xy[1]) ** 2; if (d < bd) { bd = d; bi = i; } });
    return bi;
  }
  function drawProbePath(p, sel, dim) {
    const col = p.status === "active" ? COL.act : COL.end, path = p.t.path;
    ctx.strokeStyle = col; ctx.lineWidth = sel ? 2.5 : 1.2; ctx.globalAlpha = sel ? 1 : dim ? 0.18 : 0.5;
    if (p.t.lastContact) {
      const i = nearestIdx(path, p.t.lastContact.xy);
      ctx.setLineDash([]); strokePath(path.slice(0, i + 1));
      ctx.setLineDash([4, 4]); strokePath(path.slice(i));
      ctx.setLineDash([]);
    } else strokePath(path);
    ctx.globalAlpha = 1;
  }
  const STARS = Array.from({ length: 160 }, (_, i) => { const r = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2), r(3)]; });
  function drawStars() {
    for (const [x, y, z] of STARS) { ctx.fillStyle = "rgba(190,205,240," + (0.15 + z * 0.45).toFixed(2) + ")"; ctx.fillRect(x * W, y * H, z > 0.85 ? 1.6 : 1, z > 0.85 ? 1.6 : 1); }
  }
  function drawEarth() {
    const [sx, sy] = toScr(0, 0), km = (v) => v / AU_KM;
    ctx.font = "11px system-ui, sans-serif"; ctx.lineWidth = 1;
    for (const [k, lab] of [[100000, "10만 km"], [384400, "38.4만 km (달 평균 거리)"], [1000000, "100만 km"], [1500000, "150만 km (L1·L2 부근)"]]) {
      const rp = km(k) * state.scale; if (rp < 14 || rp > Math.max(W, H) * 2) continue;
      ctx.strokeStyle = "#1c2646"; ctx.beginPath(); ctx.arc(sx, sy, rp, 0, 7); ctx.stroke(); ctx.fillStyle = "#4b5a86"; ctx.fillText(lab, sx + rp * 0.72 + 4, sy - rp * 0.72 - 3);
    }
    // 달 궤도와 달
    ctx.strokeStyle = "#3a4a7a"; ctx.setLineDash([3, 4]); ctx.beginPath();
    TRAJ.moon.path.forEach((q, i) => { const [x, y] = toScr(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
    const [mx, my] = toScr(TRAJ.moon.now[0], TRAJ.moon.now[1]);
    // L1/L2(태양-지구 방향 약 150만 km)
    const e = TRAJ.planets.earth.now, el = Math.hypot(e[0], e[1]), ux = -e[0] / el, uy = -e[1] / el;
    for (const [nm, sgn] of [["L1(태양 쪽)", 1], ["L2", -1]]) {
      const [lx, ly] = toScr(ux * 0.01 * sgn, uy * 0.01 * sgn);
      ctx.strokeStyle = "#7aa2ff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lx - 4, ly - 4); ctx.lineTo(lx + 4, ly + 4); ctx.moveTo(lx + 4, ly - 4); ctx.lineTo(lx - 4, ly + 4); ctx.stroke();
      ctx.fillStyle = "#7aa2ff"; ctx.fillText(nm, lx + 7, ly + 4);
    }
    { const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 22); g.addColorStop(0, "rgba(90,169,255,.5)"); g.addColorStop(1, "rgba(90,169,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, 7); ctx.fill();
      ctx.fillStyle = "#5aa9ff"; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 7); ctx.fill(); ctx.fillStyle = "#8d99b8"; ctx.fillText("지구", sx + 9, sy - 8); }
    ctx.fillStyle = "#b8c0d4"; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill(); ctx.fillStyle = "#8d99b8"; ctx.fillText("달", mx + 7, my - 6);
    // 탐사선
    const vis = visibleItems().filter((p) => p.region), P = (p) => { const o = offsetPx(p, 11), q = toScr(p.t.geo.xyz[0], p.t.geo.xyz[1]); return p.category === "moon" ? [mx + o[0], my + o[1]] : q; };
    const pathOf = (p, sel) => { ctx.strokeStyle = p.status === "active" ? COL.act : COL.end; ctx.lineWidth = sel ? 2.2 : 1.1; ctx.globalAlpha = sel ? 1 : 0.5; ctx.beginPath();
      p.t.geo.path.forEach((q, i) => { const [x, y] = toScr(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.globalAlpha = 1; };
    if (state.showAll) vis.forEach((p) => p.id !== state.sel && pathOf(p, false));
    const sp = vis.find((p) => p.id === state.sel); if (sp && sp.category !== "moon") pathOf(sp, true);
    markers = []; const placed = [];
    for (const p of vis.slice().sort((a, b) => (b.id === state.sel) - (a.id === state.sel))) {
      const [x, y] = P(p), col = p.status === "active" ? COL.act : COL.end, sel = p.id === state.sel;
      markers.push({ id: p.id, x, y });
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, sel ? 6.5 : 4.5, 0, 7); ctx.fill();
      if (sel || state.hover === p.id) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
      const label = p.nameEn, w = ctx.measureText(label).width, box = [x + 9, y - 7, w, 12];
      if (!sel && placed.some((b) => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1])) continue;
      placed.push(box); ctx.fillStyle = sel ? "#fff" : "#c6d0ea"; ctx.fillText(label, x + 9, y + 4);
    }
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawStars();
    if (state.view === "earth") return drawEarth();
    ctx.font = "11px system-ui, sans-serif";
    const [sx, sy] = toScr(0, 0);
    // 거리 눈금
    ctx.lineWidth = 1;
    for (const r of [1, 5, 10, 30, 50, 100, 150, 200]) {
      const rp = fR(r) * state.scale; if (rp < 14 || rp > Math.max(W, H) * 2) continue;
      ctx.strokeStyle = "#1c2646"; ctx.beginPath(); ctx.arc(sx, sy, rp, 0, 7); ctx.stroke();
      ctx.fillStyle = "#4b5a86"; ctx.fillText(r + " AU", sx + rp + 3, sy - 3);
    }
    // 행성
    for (const [k, pl] of Object.entries(TRAJ.planets)) {
      const orbitPx = fR(Math.hypot(pl.now[0], pl.now[1], pl.now[2])) * state.scale;
      if (orbitPx < 3) continue;
      ctx.strokeStyle = "#31407a"; ctx.lineWidth = 1; strokePath(pl.path);
      const [x, y] = P2(pl.now);
      ctx.fillStyle = k === "earth" ? "#5aa9ff" : COL.planet; ctx.beginPath(); ctx.arc(x, y, k === "earth" ? 3.5 : 2.5, 0, 7); ctx.fill();
      if (orbitPx > 9) { ctx.fillStyle = "#8d99b8"; ctx.fillText(PLANET_KO[k], x + 5, y - 5); }
    }
    { const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 26); g.addColorStop(0, "rgba(255,210,77,.55)"); g.addColorStop(1, "rgba(255,210,77,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#ffd24d"; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, 7); ctx.fill();
    // 탐사선 경로: 비선택 먼저, 선택 마지막
    const vis = visibleItems().filter((p) => !p.region);
    if (state.showAll) for (const p of vis) if (p.id !== state.sel) drawProbePath(p, false, !!state.sel);
    const selP = vis.find((p) => p.id === state.sel); if (selP) drawProbePath(selP, true, false);
    // 마커
    markers = [];
    const placed = [];
    const order = vis.slice().sort((a, b) => (b.id === state.sel) - (a.id === state.sel));
    for (const p of order) {
      let [x, y] = P2(p.t.xyz); { const o = offsetPx(p, 11); x += o[0]; y += o[1]; }
      const col = p.status === "active" ? COL.act : COL.end, sel = p.id === state.sel;
      markers.push({ id: p.id, x, y });
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      if (p.t.lastContact && (state.showAll || sel)) {
        const [lx, ly] = P2(p.t.lastContact.xyz);
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
        ctx.moveTo(lx - 4, ly - 4); ctx.lineTo(lx + 4, ly + 4); ctx.moveTo(lx + 4, ly - 4); ctx.lineTo(lx - 4, ly + 4); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(x, y, sel ? 7 : 5, 0, 7);
      if (p.t.positionKind === "predicted") { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
      else { ctx.fillStyle = col; ctx.fill(); }
      if (sel || state.hover === p.id) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
      // 라벨(겹침 회피)
      const label = p.nameEn.split(" / ")[0], w = ctx.measureText(label).width;
      const box = [x + 10, y - 7, w, 12];
      if (!sel && placed.some((b) => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1])) continue;
      placed.push(box); ctx.fillStyle = sel ? "#fff" : "#c6d0ea"; ctx.fillText(label, x + 10, y + 4);
    }
    // 스케일 표시
  }

  // ---------- 입력 ----------
  function pick(e) {
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 12 * 12;
    for (const m of markers) { const d = (m.x - mx) ** 2 + (m.y - my) ** 2; if (d < bd) { bd = d; best = m.id; } }
    return best;
  }
  let drag = null, moved = false;
  canvas.addEventListener("mousedown", (e) => { drag = { x: e.clientX, y: e.clientY, cx: state.cx, cy: state.cy }; moved = false; });
  window.addEventListener("mouseup", () => { drag = null; canvas.classList.remove("drag"); });
  canvas.addEventListener("mousemove", (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) { moved = true; canvas.classList.add("drag"); }
      state.cx = drag.cx - dx / state.scale; state.cy = drag.cy + dy / state.scale; draw(); return;
    }
    const h = pick(e); if (h !== state.hover) { state.hover = h; canvas.style.cursor = h ? "pointer" : ""; draw(); }
  });
  canvas.addEventListener("click", (e) => { if (moved) return; const id = pick(e); if (id) select(id); });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const wx = state.cx + (mx - W / 2) / state.scale, wy = state.cy - (my - H / 2) / state.scale;
    const f = Math.exp(-e.deltaY * 0.0015);
    state.scale = Math.min(Math.max(state.scale * f, 2), 20000);
    state.cx = wx - (mx - W / 2) / state.scale; state.cy = wy + (my - H / 2) / state.scale;
    document.querySelectorAll("#zoom button").forEach((b) => b.classList.remove("on"));
    draw();
  }, { passive: false });
  $("zoom").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setRadius(+b.dataset.r); });
  $("filter").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; state.filter = b.dataset.f; document.querySelectorAll("#filter button").forEach((x) => x.classList.toggle("on", x === b)); if (state.sel && !visibleItems().some((p) => p.id === state.sel)) state.sel = null; renderList(); renderDetail(); refresh(); });
  $("cat").addEventListener("change", (e) => { state.cat = e.target.value; if (state.sel && !visibleItems().some((p) => p.id === state.sel)) state.sel = null; if (state.cat === "moon") setView("earth"); else if (state.view === "earth" && state.cat !== "observatory") setView("2d"); renderList(); renderDetail(); refresh(); });
  $("sort").addEventListener("change", (e) => { state.sort = e.target.value; renderList(); });
  window.addEventListener("resize", resize);

  function updateNote() {
    $("scaleNote").textContent = state.view === "earth" ? "지구 주변 확대 · 선형 스케일 · 지구 중심 비회전 좌표(황도 J2000)의 황도면 투영 · L1/L2 궤도는 1년 주기 큰 고리로 보임"
      : state.view === "3d" ? "황도면 기준 3D 개략도 · " + (state.compress ? "거리 √ 압축(비례 아님)" : "선형 스케일(내행성은 매우 작게 보임)")
      : "황도면 위에서 본 투영도 · " + (state.compress ? "거리 √ 압축(비례 아님)" : "선형 스케일");
  }
  const ZOOMS = { sun: [[2, "내부 ~2 AU"], [7, "목성권 ~7 AU"], [50, "외행성 ~50 AU"], [190, "심우주 ~190 AU"]], earth: [[0.0008, "지구 근처 ~12만 km"], [0.0035, "달 궤도 ~52만 km"], [0.012, "L1·L2 ~180만 km"]] };
  function renderZoom(kind) {
    $("zoom").innerHTML = ZOOMS[kind].map(([r, t]) => '<button data-r="' + r + '" type="button">' + t + "</button>").join("");
  }
  async function setView(v) {
    const prev = state.view; state.view = v;
    document.querySelectorAll("#viewSeg button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
    $("zoom").hidden = v === "3d"; $("resetView").hidden = v !== "3d";
    document.querySelector("label.chk:has(#optCompress)").hidden = v === "earth";
    canvas.style.display = v === "3d" ? "none" : "block";
    if (prev !== "earth" && v === "earth") state.R2d = state.R;
    if (v === "earth") { renderZoom("earth"); state.R = 0.0035; }
    else if (prev === "earth") { renderZoom("sun"); state.R = state.R2d; }
    updateNote();
    if (v === "3d") {
      try {
        if (!view3d) {
          const mod = await import("./view3d.js");
          view3d = mod.createView3D($("map3d"), { TRAJ, items, state, warp, visibleIds: () => visibleItems().filter((p) => !p.region).map((p) => p.id), onSelect: select });
        }
        view3d.show(); view3d.update(); if (state.sel) view3d.focus(state.sel);
      } catch (err) {
        console.error("3D 뷰 초기화 실패:", err);
        alert("3D 뷰를 불러오지 못했습니다(WebGL 지원 필요). 2D로 돌아갑니다.");
        return setView("2d");
      }
    } else { if (view3d) view3d.hide(); resize(); }
  }
  $("viewSeg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setView(b.dataset.v); });
  $("optCompress").addEventListener("change", (e) => { state.compress = e.target.checked; updateNote(); setRadius(state.R); if (view3d) view3d.rebuild(); });
  $("optAll").addEventListener("change", (e) => { state.showAll = e.target.checked; refresh(); });
  $("resetView").addEventListener("click", () => view3d && view3d.reset());
  updateNote();

  renderList(); renderDetail(); resize();
  // 테스트/디버그용
  window.__probeMonitor = { drawEarth, state, select, setRadius, items, setView, warp, P2, get view3d() { return view3d; } };
})();
