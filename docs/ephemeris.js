// Mission milestones are independent of the last available position.
const endDates = {
  genesis: "2004-09-08",
  spitzer: "2020-01-30",
  kepler: "2018-10-30",
  mariner2: "1963-01-03",
  messenger: "2015-04-30",
  dawn: "2018-11-01",
  hayabusa: "2010-06-13",
  stardust: "2011-03-24",
};
export const day = (s) => Date.parse(s) / 86400000;
export const iso = (d) => new Date(d * 86400000).toISOString().slice(0, 10);
export const AU = 149597870.7;
// TDB day and three Cartesian components. Never extrapolate past the samples.
export function sample(rows, t) {
  if (!rows.length || t < rows[0][0] || t > rows.at(-1)[0]) return null;
  let l = 0,
    r = rows.length - 1;
  while (l < r) {
    const m = (l + r) >> 1;
    if (rows[m][0] < t) l = m + 1;
    else r = m;
  }
  const b = rows[l],
    a = rows[l - 1];
  if (b[0] === t) return b.slice(1);
  return b
    .slice(1)
    .map((v, i) => a[i + 1] + ((v - a[i + 1]) * (t - a[0])) / (b[0] - a[0]));
}
export function prepare(items, data) {
  for (const p of items) {
    const t = p.t,
      d = data[p.id];
    p.track = d;
    // Earth-centered samples must be translated at each sample's own epoch.
    const path = d.local
      ? d.local
          .filter((r, i) => i % 5 === 0 || i === d.local.length - 1)
          .map(([epoch, ...local]) => {
            const earth = sample(data.earth, epoch);
            return [epoch, ...local.map((v, i) => v + earth[i])];
          })
      : d.history.slice();
    if (!d.bound && !d.local) {
      if (path.at(-1)?.[0] === d.stop) path.pop();
      if (d.future) path.push(...d.future);
      else path.push([d.stop, ...t.xyz]);
    }
    p.rows = path;
    t.path = path.map((v) => v.slice(1));
    p.until = d.bound ? day("2029-01-01") : (d.local || path).at(-1)[0];
    p.end =
      day(endDates[p.id]) ||
      (t.lastContact
        ? day(t.lastContact.date)
        : t.positionKind === "final"
          ? Math.floor(d.stop)
          : {
              maven: day("2025-12-06"),
              mom: day("2022-04-01"),
              akatsuki: day("2024-04-23"),
            }[p.id]);
  }
}
export function observe(items, system, data, date) {
  for (const [k, pl] of Object.entries(system.planets))
    pl.now = sample(data[k], date);
  system.moon.now = sample(data.moon, date);
  const earth = system.planets.earth.now;
  for (const p of items) {
    const { t, track: d } = p;
    p.bound = date >= d.bound;
    let xyz = p.bound ? system.planets[t.boundTo].now : sample(p.rows, date);
    if (d.local) {
      const local = sample(d.local, date);
      xyz = local?.map((v, i) => v + earth[i]);
      if (local) {
        t.geo.xyz = local;
        t.geo.path = d.local
          .filter((r) => r[0] <= date && r[0] >= date - t.geo.pathDays)
          .map((r) => r.slice(1));
        t.geo.path.push(local);
      }
    }
    p.available = !!xyz;
    p.predicted = date > day(system.asOf) || date > p.end;
    if (!xyz) continue;
    t.xyz = xyz;
    t.sunDistAU = Math.hypot(...xyz);
    t.earthDistAU = Math.hypot(...xyz.map((v, i) => v - earth[i]));
    t.sunDistKm = t.sunDistAU * AU;
    t.earthDistKm = t.earthDistAU * AU;
    t.lightTimeMin = t.earthDistKm / 299792.458 / 60;
    t.eclipticLatDeg = (
      (Math.asin(xyz[2] / t.sunDistAU) * 180) /
      Math.PI
    ).toFixed(1);
  }
}
