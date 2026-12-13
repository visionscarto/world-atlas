// Fixes the arcs that simplification collapsed to a single point.
//
//   node bin/fix-collapsed-arcs.mjs world/110m.json world/50m.json
//
// Rewrites each file. A collapsed arc is removed from the rings that use it;
// rings, polygons and arcs left empty are removed. A country whose every ring
// collapsed gets its shape back from world-atlas 2.0.2 (Natural Earth 50m).
import {readFileSync, writeFileSync} from "node:fs";

const shapes = {
  "Vatican": [[12.4399, 41.8991], [12.4291, 41.8973], [12.4291, 41.906], [12.4399, 41.906], [12.4399, 41.8991]],
  "Ashmore and Cartier Is.": [[123.5946, -12.4257], [123.5946, -12.4361], [123.573, -12.4344], [123.573, -12.4239], [123.5946, -12.4257]]
};

for (const file of process.argv.slice(2)) {
  const topology = JSON.parse(readFileSync(file, "utf8"));
  const {arcs, objects} = topology;
  const [kx, ky] = topology.transform.scale, [tx, ty] = topology.transform.translate;
  const index = (i) => (i < 0 ? ~i : i);
  const collapsed = (i) => arcs[index(i)].slice(1).every(([dx, dy]) => !dx && !dy);
  const polygons = (g) => (g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : []);

  // Restore the shapes, in place of the collapsed arc (shared with the hole of a neighbour).
  for (const g of objects.countries.geometries) {
    const shape = shapes[g.properties?.name];
    if (!shape || !polygons(g).flat(2).every(collapsed)) continue;
    const [i] = polygons(g)[0][0];
    const points = (i < 0 ? shape.toReversed() : shape).map(([x, y]) => [Math.round((x - tx) / kx), Math.round((y - ty) / ky)]);
    arcs[index(i)] = points.map(([x, y], j) => (j ? [x - points[j - 1][0], y - points[j - 1][1]] : [x, y]));
  }

  // Remove the collapsed arcs from the rings, and the rings and polygons left empty.
  function fixRings(rings) {
    rings = rings.map((ring) => ring.filter((i) => !collapsed(i)));
    return rings[0].length ? rings.filter((ring) => ring.length) : null;
  }
  function fix(g) {
    if (g.type === "GeometryCollection") return g.geometries.forEach(fix);
    if (g.type === "Polygon") g.arcs = fixRings(g.arcs);
    else if (g.type === "MultiPolygon") g.arcs = g.arcs.map(fixRings).filter((p) => p);
    else return;
    if (!g.arcs?.length) throw new Error(`${file}: ${g.properties?.name ?? g.id} has no ring left`);
  }
  Object.values(objects).forEach(fix);

  // Remove the arcs that are no longer used, and renumber the others.
  const used = new Set();
  const walk = (g, f) => (g.type === "GeometryCollection" ? g.geometries.forEach((h) => walk(h, f)) : polygons(g).flat().forEach(f));
  Object.values(objects).forEach((g) => walk(g, (ring) => ring.forEach((i) => used.add(index(i)))));
  const renumber = new Map();
  for (let i = 0; i < arcs.length; ++i) if (used.has(i)) renumber.set(i, renumber.size);
  topology.arcs = arcs.filter((arc, i) => used.has(i));
  Object.values(objects).forEach((g) => walk(g, (ring) => ring.forEach((i, j) => (ring[j] = i < 0 ? ~renumber.get(~i) : renumber.get(i)))));

  writeFileSync(file, JSON.stringify(topology));
  console.log(`${file}: ${arcs.length - topology.arcs.length} arcs removed`);
}
