import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {geoArea} from "d3-geo";

for (const file of ["world/110m.json", "world/50m.json"]) {
  const topology = JSON.parse(readFileSync(file, "utf8"));
  const [kx, ky] = topology.transform.scale, [tx, ty] = topology.transform.translate;
  const degrees = ([x, y]) => [x * kx + tx, y * ky + ty];

  // Arcs with absolute integer coordinates.
  const arcs = topology.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => [(x += dx), (y += dy)]);
  });

  // Every ring, with its name and position, as positions in degrees.
  const rings = [];
  for (const [key, {geometries}] of Object.entries(topology.objects)) {
    for (const g of geometries) {
      const polygons = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
      polygons.forEach((polygon, i) => polygon.forEach((ring, j) => {
        const positions = ring.flatMap((a, k) => {
          const arc = a < 0 ? arcs[~a].toReversed() : arcs[a];
          return k ? arc.slice(1) : arc;
        });
        rings.push({name: `${key} ${g.properties?.name ?? g.id} [${i}][${j}]`, hole: j > 0, coordinates: positions.map(degrees)});
      }));
    }
  }

  test(`${file}: no arc has a segment of length zero`, () => {
    const zero = arcs.flatMap((arc, a) => arc.slice(1).some(([x, y], i) => x === arc[i][0] && y === arc[i][1]) ? [`arc ${a} at ${degrees(arc[0])}`] : []);
    assert.deepEqual(zero, []);
  });

  test(`${file}: rings have an area and are wound as d3 expects`, () => {
    const wrong = rings.filter(({hole, coordinates}) => {
      const area = geoArea({type: "Polygon", coordinates: [coordinates]});
      return hole ? !(area > 2 * Math.PI && area < 4 * Math.PI) : !(area > 0 && area < 2 * Math.PI);
    });
    assert.deepEqual(wrong.map((r) => r.name), []);
  });

  // Exact on the integer coordinates. Segments that cross the antimeridian are
  // not tested: in the plane, they span the whole map.
  test(`${file}: no two segments cross or overlap`, () => {
    const orient = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    const within = (a, b, c) => Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1]);
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    const half = Math.round(180 / kx), size = 2000;
    const segments = [], cells = new Map();
    arcs.forEach((arc, a) => arc.slice(1).forEach((q, i) => {
      const p = arc[i];
      if (Math.abs(q[0] - p[0]) > half) return;
      const s = segments.push({a, p, q}) - 1;
      for (let x = Math.floor(Math.min(p[0], q[0]) / size); x <= Math.floor(Math.max(p[0], q[0]) / size); ++x) {
        for (let y = Math.floor(Math.min(p[1], q[1]) / size); y <= Math.floor(Math.max(p[1], q[1]) / size); ++y) {
          const key = `${x},${y}`;
          if (cells.has(key)) cells.get(key).push(s);
          else cells.set(key, [s]);
        }
      }
    }));
    const found = new Set();
    for (const cell of cells.values()) {
      for (let m = 0; m < cell.length; ++m) {
        for (let n = m + 1; n < cell.length; ++n) {
          const {a: i, p: a, q: b} = segments[cell[m]], {a: j, p: c, q: d} = segments[cell[n]];
          const d1 = orient(a, b, c), d2 = orient(a, b, d), d3 = orient(c, d, a), d4 = orient(c, d, b);
          let bad;
          if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) {
            // sharing an end, they may only overlap along a line
            const [e, f] = same(a, c) || same(b, c) ? [c, d] : [d, c];
            const [g, h] = same(e, a) ? [a, b] : [b, a];
            bad = !d1 && !d2 && (f[0] - e[0]) * (h[0] - g[0]) + (f[1] - e[1]) * (h[1] - g[1]) > 0;
          } else {
            bad = (d1 * d2 < 0 && d3 * d4 < 0) || (!d1 && within(a, b, c)) || (!d2 && within(a, b, d)) || (!d3 && within(c, d, a)) || (!d4 && within(c, d, b));
          }
          if (bad) found.add(`arcs ${i} and ${j} near ${degrees(a)}`);
        }
      }
    }
    assert.deepEqual([...found], []);
  });
}
