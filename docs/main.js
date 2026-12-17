import { state, warp, color } from "./state.js";
import { day, iso, prepare, observe } from "./ephemeris.js";
import { launches, encounters } from "./missions.js";
import { createMap } from "./map.js";
import { paintSky } from "./sky.js";
const $ = (id) => document.getElementById(id);
const { TRAJ, PROBES: META } = window;
const compact = matchMedia("(max-width:1050px)");
const mobile = matchMedia("(max-width:820px)");
const base = day(TRAJ.asOf);
let date = base,
  view3d,
  comparing = false,
  direction = 0;
paintSky($("sky"));
async function loadTimeline() {
  try {
    const response = await fetch("./data/timeline.json");
    if (!response.ok) throw Error(response.status);
    return await response.json();
  } catch (error) {
    document.body.innerHTML =
      '<section id="options">좌표 파일을 불러올 수 없습니다. <button id="retry">다시 시도</button></section>';
    $("retry").onclick = () => location.reload();
    throw error;
  }
}
const data = await loadTimeline();
// 메타와 궤적 결합
const items = [];
for (const m of META) {
  const t = TRAJ.probes[m.id];
  if (!t) {
    console.warn("궤적 데이터 없음:", m.id);
    continue;
  }
  items.push(Object.assign({ category: "deep" }, m, { t }));
}
// 같은 천체(화성·금성·달) 주변에 겹치는 탐사선은 화면에서 천체 주위로 흩어서 표시(위치는 동일, 표시 오프셋만 다름)
{
  const groups = {};
  for (const p of items) {
    const key = p.t.boundTo || (p.category === "moon" ? "moon" : null);
    if (key) (groups[key] = groups[key] || []).push(p);
  }
  for (const g of Object.values(groups))
    g.forEach((p, i) => {
      p.bi = i;
      p.bn = g.length;
    });
}
const BODY_KO = { mars: "화성", venus: "금성" };
const fmtAU = (v) =>
  (v >= 100 ? v.toFixed(2) : v >= 10 ? v.toFixed(3) : v.toFixed(3)) + " AU";
function fmtKm(km) {
  if (km >= 1e8) return (km / 1e8).toFixed(1) + "억 km";
  return Math.round(km / 1e4).toLocaleString("ko-KR") + "만 km";
}
function fmtLT(min) {
  if (min >= 60)
    return Math.floor(min / 60) + "시간 " + Math.round(min % 60) + "분";
  if (min >= 1)
    return Math.floor(min) + "분 " + Math.round((min % 1) * 60) + "초";
  return Math.round(min * 60) + "초";
}
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

// ---------- 이미지 ----------
const IMG = window.IMAGES || {};
const isContain = (p) => /\.png$/i.test((IMG[p.id] || {}).file || "");
function imgTag(p, small) {
  const im = IMG[p.id];
  const ph = '<span class="ph">' + esc(p.nameEn.charAt(0)) + "</span>";
  if (!im) return ph;
  const src = small ? im.file.replace("img/", "img/t/") : im.file;
  return (
    ph +
    '<img src="' +
    esc(src) +
    '" alt="' +
    esc(p.nameEn + " — " + im.caption) +
    '" loading="lazy" ' +
    (small
      ? "onerror=\"if(!this.dataset.f){this.dataset.f=1;this.src='" +
        esc(im.file) +
        "'}else{this.remove()}\""
      : 'onerror="this.remove()"') +
    ">"
  );
}

prepare(items, data);
const find = (id) => items.find((p) => p.id === id);
const map = createMap({
  TRAJ,
  visibleItems: () => visibleItems().filter((p) => p.available),
  select,
});
const filters = ["query", "status", "cat", "dest", "year", "agency", "sort"];
const normalize = (s) => s.toLowerCase().replace(/[\s·()/-]/g, "");
function options(id, values) {
  for (const v of [...new Set(values)].sort()) $(id).add(new Option(v, v));
}
options(
  "agency",
  items.flatMap((p) => p.agency.split("/")),
);
options(
  "year",
  items.map((p) => p.launch),
);
options(
  "dest",
  items.map((p) => p.destination),
);
function filtered() {
  const q = normalize($("query").value);
  return items.filter(
    (p) =>
      normalize([p.id, p.name, p.nameEn, p.destination].join(" ")).includes(
        q,
      ) &&
      (!$("agency").value || p.agency.split("/").includes($("agency").value)) &&
      (!$("year").value || p.launch === +$("year").value) &&
      (!$("dest").value || p.destination === $("dest").value) &&
      (!$("status").value || p.status === $("status").value) &&
      (!$("cat").value || p.category === $("cat").value),
  );
}
function visibleItems() {
  return [
    ...new Set(
      [...filtered(), ...state.compare.map(find), find(state.sel)].filter(
        Boolean,
      ),
    ),
  ];
}
function renderList() {
  const list = filtered(),
    k = $("sort").value;
  if (k)
    list.sort((a, b) =>
      k === "name"
        ? a.name.localeCompare(b.name, "ko")
        : k === "launch"
          ? a.launch - b.launch
          : Number(b.available) - Number(a.available) || b.t[k] - a.t[k],
    );
  $("count").textContent = list.length;
  $("list").innerHTML =
    list
      .map(
        (p) =>
          `<div class="item ${state.sel === p.id ? "chosen" : ""}"><button data-id="${p.id}"><span class="thumb ${isContain(p) ? "contain" : ""}">${imgTag(p, true)}</span><span>${esc(p.name)}<small><span class="dot ${p.status}">●</span> ${p.agency} · ${p.launch}</small></span></button>${toggleButton(p)}</div>`,
      )
      .join("") || "<p>검색 결과가 없습니다.</p>";
  $("compare").textContent = "탐사선 비교 · " + state.compare.length + " / 3";
  $("filter").classList.toggle(
    "on",
    filters.slice(1).some((id) => $(id).value),
  );
}
function toggleButton(p) {
  const on = state.compare.includes(p.id);
  return `<button data-add="${p.id}" aria-label="${esc(p.name)} 비교" aria-pressed="${on}" style="color:${on ? color(p) : "#9fb2c9"}" ${!on && state.compare.length === 3 ? "disabled" : ""}>${on ? "✓" : "＋"}</button>`;
}
function statusAt(p) {
  if (date < day(launches[p.id])) return "발사 전";
  if (p.end && date >= p.end) return "종료·교신 종료";
  return date > base
    ? "미래 · 상태 미확인"
    : date === base
      ? p.status === "active"
        ? "활동 중"
        : "종료"
      : "임무 기간 중";
}
function when(p) {
  return (
    iso(date) +
    " · " +
    (!p.available
      ? "좌표 없음"
      : (p.predicted ? "예측 · " : "") +
        (p.bound ? BODY_KO[p.t.boundTo] + " 위치 대체" : "Horizons 근사 좌표"))
  );
}
function stats(p) {
  const t = p.t;
  const duration = Math.min(p.end ?? date, date) - day(launches[p.id]);
  return (
    `<small>${when(p)}</small><dl><dt>발사일</dt><dd>${launches[p.id]}</dd><dt>경과</dt><dd>${duration < 0 ? "—" : duration.toLocaleString("ko") + "일"}</dd><dt>상태</dt><dd>${statusAt(p)}</dd></dl>` +
    (p.available
      ? `<div class="tiles">${[
          ["태양 거리", fmtAU(t.sunDistAU), fmtKm(t.sunDistKm)],
          [
            "지구 거리",
            fmtAU(t.earthDistAU),
            Math.round(t.earthDistKm).toLocaleString("ko") + " km",
          ],
          ["편도 광행시간", fmtLT(t.lightTimeMin), ""],
          ["황위", t.eclipticLatDeg + "°", ""],
        ]
          .map(
            ([key, value, note]) =>
              `<div class="tile"><small>${key}</small><div class="v">${value}</div><small>${note}</small></div>`,
          )
          .join("")}</div>`
      : `<p>이 날짜에는 위치와 거리를 비교할 수 없습니다.</p><button data-date="${iso(date < p.track.start ? p.track.start : p.until)}">가까운 좌표 날짜로 이동</button>`)
  );
}
function milestones(p) {
  const rows = [
    ["발사", launches[p.id]],
    ["좌표 시작", iso(p.track.start)],
    ...(encounters[p.id] || []),
  ];
  if (p.track.bound) rows.push(["행성 위치 대체 시작", iso(p.track.bound)]);
  if (p.end) rows.push(["종료·마지막 기록", iso(p.end)]);
  rows.push(["좌표 끝", iso(p.until)]);
  return rows.sort((a, b) => a[1].localeCompare(b[1]));
}
function events(p) {
  return milestones(p)
    .map(([name, s]) => `<button data-date="${s}">${name} · ${s}</button>`)
    .join("");
}
function renderDetail() {
  const box = $("detail"),
    p = find(state.sel);
  if (comparing) {
    box.innerHTML =
      '<div class="dbody"><h2>임무 비교</h2><p>목록의 ＋로 최대 3기를 선택하세요.</p><button id="addMore">목록 열기</button>' +
      state.compare
        .map(find)
        .map(
          (q) =>
            `<article class="compareRow"><div class="row"><button data-id="${q.id}" style="color:${color(q)}">${q.name}</button>${toggleButton(q)}</div><div data-stats="${q.id}">${stats(q)}</div></article>`,
        )
        .join("") +
      "</div>";
    return;
  }
  if (!p) return;
  const im = IMG[p.id];
  const credit = im
    ? esc(im.caption) +
      " · " +
      (im.author ? esc(im.author) + " · " : "") +
      '<a href="' +
      esc(im.page) +
      '" target="_blank" rel="noopener">' +
      esc(im.license || "출처") +
      "</a>"
    : "";
  let h =
    '<div class="hero' +
    (isContain(p) ? " contain" : "") +
    '">' +
    imgTag(p) +
    "" +
    (im ? '<div class="cap">' + credit + "</div>" : "") +
    "</div>";
  h +=
    '<div class="dbody"><h2>' +
    esc(p.name) +
    '</h2><div class="en">' +
    esc(p.nameEn) +
    "</div>";
  h += `<div class="row">비교 목록 ${toggleButton(p)}</div><div data-stats="${p.id}">${stats(p)}</div><div class="sec">주요 시점</div><div id="events">${events(p)}</div><div class="sec">임무 개요 · ${TRAJ.asOf} 기준</div><div class="status">${esc(p.statusNote)}</div><p class="sum">${esc(p.summary)}</p>`;
  h +=
    '<div class="sec">임무</div><dl class="kv"><dt>발사 기관</dt><dd>' +
    esc(p.agency) +
    "</dd><dt>발사 연도</dt><dd>" +
    p.launch +
    "</dd><dt>목적지</dt><dd>" +
    esc(p.destination) +
    "</dd></dl>";
  h +=
    '<div class="sec">대표 경로</div><ol class="timeline">' +
    p.path
      .replace(/\.$/, "")
      .split(/\s*→\s*/)
      .map((x) => "<li>" + esc(x) + "</li>")
      .join("") +
    "</ol>";
  h +=
    '<div class="sec">출처</div><ul class="src">' +
    p.sources
      .map(
        (s) =>
          '<li><a href="' +
          esc(s.url) +
          '" target="_blank" rel="noopener">' +
          esc(s.title) +
          "</a></li>",
      )
      .join("") +
    "</ul>";
  h +=
    '<p class="fineprint">개략도입니다. 위치는 Horizons 기하학적 좌표(광행시간 보정 없음)이며, 임무 상태 문구의 확인 수준은 "' +
    esc(
      {
        official: "공식 페이지",
        report: "보도/검색 요약",
        background: "과거 사실(재확인 안 함)",
      }[p.confidence],
    ) +
    '"입니다.</p></div>';
  box.innerHTML = h;
  box.scrollTop = 0;
}
function panel(id, open) {
  $(id).hidden = !open;
  if (id === "catalog") $("browse").hidden = open;
  if (open && compact.matches) {
    if (id === "info") panel("catalog", false);
    if (id === "catalog") panel("info", false);
  }
  if (id === "info") $("selected").hidden = open || !state.sel;
}
function refresh() {
  const p = find(state.sel);
  $("scale").textContent =
    state.view === "earth"
      ? "지구 중심 · km"
      : state.compress
        ? "거리 압축 · √AU"
        : "실거리 비율 · AU";
  $("notice").textContent =
    p && !p.available
      ? "선택한 날짜에 좌표 없음"
      : state.view === "earth" && p && !p.region
        ? "지구 주변 탐사선만 표시됩니다"
        : date > base
          ? "예측 구간"
          : "";
  $("follow").hidden = !p || state.view !== "3d" || !p.available;
  $("follow").textContent = state.follow ? "추적 해제" : "추적";
  $("selected").textContent = p?.name || "";
  $("selected").hidden = !p || !$("info").hidden;
  map.draw();
  if (state.view === "3d") view3d?.update();
}
function select(id) {
  state.sel = id;
  comparing = false;
  const p = find(id);
  $("markers").innerHTML = milestones(p)
    .map(
      ([name, s]) =>
        `<button title="${name} · ${s}" aria-label="${name} · ${s}" data-date="${s}" style="left:${(100 * (day(s) - $("time").min)) / ($("time").max - $("time").min)}%"></button>`,
    )
    .join("");
  panel("info", true);
  renderList();
  renderDetail();
  if (p.region && state.view !== "earth") mode("earth");
  else if (!p.region && state.view === "earth") mode(view3d ? "3d" : "2d");
  state.follow = state.view === "3d";
  refresh();
  if (state.follow && p.available) view3d?.focus(id);
  else if (p.available)
    map.setRadius(p.region ? 0.014 : Math.max(2, p.t.sunDistAU * 1.6));
}
function mode(v) {
  if (v === "3d" && !view3d) v = "2d";
  state.view = v;
  $("zoom").innerHTML =
    v === "3d"
      ? ""
      : (v === "earth" ? [500000, 2000000] : [2, 7, 50, 190])
          .map(
            (r) =>
              `<button data-radius="${v === "earth" ? r / 149597870.7 : r}">${v === "earth" ? r / 10000 + "만 km" : r + " AU"}</button>`,
          )
          .join("");
  $("compress").disabled = v === "earth";
  $("map").hidden = v === "3d";
  $("space").hidden = v !== "3d";
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => b.classList.toggle("on", b.dataset.mode === v));
  if (v === "3d") {
    view3d.show();
    if (state.follow) view3d.focus(state.sel);
  } else {
    view3d?.hide();
    state.R = v === "earth" ? 0.014 : 190;
    map.resize();
  }
  refresh();
}
function setTime(t) {
  const tracked = find(state.sel),
    wasAvailable = tracked?.available;
  if (!Number.isFinite(t)) return;
  date = Math.max(+$("time").min, Math.min(+$("time").max, Math.round(t)));
  $("date").value = iso(date);
  $("time").value = date;
  $("stamp").textContent = "◷　" + iso(date);
  state.date = date;
  observe(items, TRAJ, data, date);
  if (state.follow && tracked?.available && !wasAvailable)
    view3d?.focus(tracked.id);
  document
    .querySelectorAll("[data-stats]")
    .forEach((el) => (el.innerHTML = stats(find(el.dataset.stats))));
  if ($("sort").value.endsWith("AU")) renderList();
  refresh();
}
function play(dir) {
  direction = dir === direction ? 0 : dir;
  $("play").textContent = direction === 1 ? "Ⅱ" : "▶";
  $("back").textContent = direction === -1 ? "Ⅱ" : "◀";
  clearInterval(play.timer);
  if (direction) {
    let t = date;
    play.timer = setInterval(() => {
      if (document.hidden) return;
      t += (direction * +$("speed").value) / 10;
      if (Math.round(t) !== date) setTime(t);
      if (t <= +$("time").min || t >= +$("time").max) play(0);
    }, 100);
  }
}
function seek(t) {
  play(0);
  setTime(t);
}
$("time").min = day($("date").min);
$("time").max = day($("date").max);
$("time").oninput = (e) => seek(+e.target.value);
$("date").onchange = (e) => seek(day(e.target.value));
$("base").onclick = () => seek(base);
$("play").onclick = () => play(1);
$("back").onclick = () => play(-1);
function filter() {
  if (state.sel && !filtered().some((p) => p.id === state.sel)) {
    state.sel = null;
    state.follow = false;
    $("markers").replaceChildren();
    if (!comparing) panel("info", false);
  }
  renderList();
  refresh();
}
filters.forEach((id) => ($(id).oninput = filter));
$("clear").onclick = () => {
  filters.forEach((id) => ($(id).value = ""));
  filter();
};
$("filter").onclick = () => ($("filters").hidden = !$("filters").hidden);
$("settings").onclick = () => ($("options").hidden = !$("options").hidden);
$("all").onchange = (e) => {
  state.showAll = e.target.checked;
  refresh();
};
$("compress").onchange = (e) => {
  state.compress = e.target.checked;
  view3d?.rebuild();
  if (state.follow) view3d?.focus(state.sel);
  map.setRadius(state.R);
  refresh();
};
$("motion").checked = state.reduce;
$("motion").onchange = (e) => {
  state.reduce = e.target.checked;
  document.body.classList.toggle("reduced", state.reduce);
};
$("cat").onchange = () => {
  if ($("cat").value === "moon") mode("earth");
};
$("compare").onclick = () => {
  comparing = true;
  if (state.compare.length > 1) {
    const local = state.compare.every((id) => find(id).region);
    if (local) mode("earth");
    else if (state.view === "earth") mode(view3d ? "3d" : "2d");
    $("home").click();
  }
  renderDetail();
  panel("info", true);
};
$("browse").onclick = () => panel("catalog", true);
$("selected").onclick = () => select(state.sel);
$("follow").onclick = () => {
  state.follow = !state.follow;
  view3d.focus(state.follow ? state.sel : null);
  refresh();
};
$("home").onclick = () => {
  state.follow = false;
  state.view === "3d"
    ? view3d.reset()
    : map.setRadius(state.view === "earth" ? 0.014 : 190);
  refresh();
};
for (const [id, f] of [
  ["plus", 1.5],
  ["minus", 1 / 1.5],
])
  $(id).onclick = () => (state.view === "3d" ? view3d.zoom(f) : map.zoom(f));
function clock(show) {
  document.querySelector("footer").hidden = !show;
  $("clock").hidden = show;
  document.body.style.setProperty("--foot", show ? "" : "60px");
}
$("stamp").onclick = $("clock").onclick = () => clock(true);
document.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { id, add, mode: v, close, date: s } = b.dataset;
  if (b.dataset.radius) {
    map.setRadius(+b.dataset.radius);
    $("options").hidden = true;
  }
  if (id) select(id);
  if (add) {
    if (state.compare.includes(add))
      state.compare = state.compare.filter((i) => i !== add);
    else if (state.compare.length < 3) state.compare.push(add);
    renderList();
    renderDetail();
    refresh();
  }
  if (b.id === "addMore") panel("catalog", true);
  if (v) mode(v);
  if (close) close === "clock" ? clock(false) : panel(close, false);
  if (s) seek(day(s));
};
$("handle").onpointerdown = (e) => {
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  el.onpointermove = (ev) =>
    ($("info").style.height =
      Math.min(innerHeight * 0.87, Math.max(110, innerHeight - ev.clientY)) +
      "px");
  el.onlostpointercapture = () => {
    el.onpointermove = null;
    if ($("info").offsetHeight < 130) {
      panel("info", false);
      $("info").style.height = "";
    }
  };
};
function clean(on) {
  document.body.classList.toggle("clean", on);
  $("exit").hidden = !on;
}
$("cinema").onclick = () => {
  clean(true);
  document.documentElement.requestFullscreen?.().catch(() => {});
};
$("exit").onclick = () => {
  clean(false);
  if (document.fullscreenElement) document.exitFullscreen();
};
document.onfullscreenchange = () => clean(!!document.fullscreenElement);
document.onkeydown = (e) => {
  if (e.key === "Escape") {
    clean(false);
    panel("info", false);
    $("options").hidden = true;
  }
};
window.onresize = () => {
  paintSky($("sky"));
  if (state.view !== "3d") map.resize();
  if (!mobile.matches) $("info").style.height = "";
};
document.onvisibilitychange = () => {
  if (state.view === "3d") document.hidden ? view3d?.hide() : view3d?.show();
};
panel("catalog", !mobile.matches);
setTime(base);
renderList();
try {
  if (
    !window.WebGL2RenderingContext ||
    !document.createElement("canvas").getContext("webgl2")
  )
    throw Error("WebGL 2 미지원");
  const { createView3D } = await import("./view3d.js");
  view3d = createView3D($("space"), {
    TRAJ,
    items,
    state,
    warp,
    color,
    onSelect: select,
    visibleIds: () =>
      visibleItems()
        .filter((p) => p.available)
        .map((p) => p.id),
  });
} catch (error) {
  console.warn("2D 전환", error);
  document.querySelector('[data-mode="3d"]').disabled = true;
}
mode(state.view);
