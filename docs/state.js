export const state = {
  sel: null,
  hover: null,
  cx: 0,
  cy: 0,
  scale: 1,
  R: 50,
  view: "3d",
  compress: true,
  showAll: false,
  compare: [],
  follow: false,
  reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
};
export function warp([x, y, z = 0]) {
  const r = Math.hypot(x, y, z);
  const k = state.compress && r ? 1 / Math.sqrt(r) : 1;
  return [x * k, y * k, z * k];
}
export const colors = ["#66cfff", "#ffb866", "#d395ff"];
export function color(p) {
  return (
    colors[state.compare.indexOf(p.id)] ||
    (state.sel === p.id
      ? "#9be3ff"
      : p.status === "active"
        ? "#6ebaff"
        : "#e8ae75")
  );
}
