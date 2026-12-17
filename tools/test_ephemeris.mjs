import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepare, observe, sample, day, AU } from "../docs/ephemeris.js";
import { launches } from "../docs/missions.js";
globalThis.window = {};
await import("../docs/data/probes.js");
await import("../docs/data/trajectories.js");
const { TRAJ, PROBES } = window;
const data = JSON.parse(
  readFileSync(new URL("../docs/data/timeline.json", import.meta.url)),
);
const items = PROBES.map((p) => ({ ...p, t: TRAJ.probes[p.id] }));
prepare(items, data);
const at = (t) => observe(items, TRAJ, data, t);
test("linear interpolation, exact limits and no extrapolation", () => {
  const r = [
    [1, 0, 1, 2],
    [3, 2, 3, 4],
  ];
  assert.equal(sample(r, 0), null);
  assert.deepEqual(sample(r, 1), [0, 1, 2]);
  assert.deepEqual(sample(r, 2), [1, 2, 3]);
  assert.deepEqual(sample(r, 3), [2, 3, 4]);
  assert.equal(sample(r, 4), null);
});
test("53 missions, sorted samples, start and end dates", () => {
  assert.equal(items.length, 53);
  for (const p of items) {
    assert.equal(launches[p.id].slice(0, 4), String(p.launch));
    const rows = p.track.local || p.rows;
    assert.ok(
      rows.every((r, i) => i === 0 || r[0] > rows[i - 1][0]),
      p.id,
    );
    at(p.track.start - 1);
    assert.equal(p.available, false, p.id);
    at(p.track.start);
    assert.equal(p.available, true, p.id);
    at(Math.floor(p.until));
    assert.equal(p.available, true, p.id);
    if (!p.track.bound) {
      at(Math.floor(p.until) + 1);
      assert.equal(p.available, false, p.id);
    }
  }
});
test("synchronized planetary, local and heliocentric distances", () => {
  for (const t of [
    "1962-01-01",
    "1979-03-05",
    "2026-11-29",
    "2027-01-01",
    "2029-01-01",
  ]) {
    at(day(t));
    for (const pl of Object.values(TRAJ.planets))
      assert.ok(pl.now.every(Number.isFinite));
    for (const p of items.filter((p) => p.available)) {
      assert.ok(Number.isFinite(p.t.lightTimeMin), p.id);
      if (p.track.local)
        assert.ok(
          Math.abs(p.t.earthDistKm - AU * Math.hypot(...p.t.geo.xyz)) < 0.001,
        );
      if (p.bound) assert.deepEqual(p.t.xyz, TRAJ.planets[p.t.boundTo].now);
      if (t > TRAJ.asOf) assert.ok(p.predicted);
    }
  }
});
