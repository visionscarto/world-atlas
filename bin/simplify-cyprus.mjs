// Simplifies the border between Cyprus and N. Cyprus in world/110m.json. Natural
// Earth draws it in its 110m file with the detail of its 50m file.
//
//   node bin/simplify-cyprus.mjs
//
// Visvalingam simplification: removes the point whose triangle with its two
// neighbours has the smallest area, until every triangle has an area of at least
// 0.01 square degrees. The border keeps 5 of its 10 points, one every 0.3°.
import {readFileSync, writeFileSync} from "node:fs";

const file = new URL("../world/110m.json", import.meta.url);
const minArea = 0.01;

const topology = JSON.parse(readFileSync(file, "utf8"));
const [kx, ky] = topology.transform.scale;
const countries = topology.objects.countries.geometries;
const arcs = (name) => countries.find((g) => g.properties.name === name).arcs.flat(2).map((i) => (i < 0 ? ~i : i));
const north = arcs("N. Cyprus");
const [k] = arcs("Cyprus").filter((i) => north.includes(i));

let x = 0, y = 0;
const points = topology.arcs[k].map(([dx, dy]) => [(x += dx), (y += dy)]);
const area = (a, b, c) => (Math.abs((a[0] - b[0]) * (c[1] - b[1]) - (c[0] - b[0]) * (a[1] - b[1])) * kx * ky) / 2;
for (;;) {
  let m, min = Infinity;
  for (let i = 1; i < points.length - 1; ++i) {
    const a = area(points[i - 1], points[i], points[i + 1]);
    if (a < min) (m = i), (min = a);
  }
  if (min >= minArea) break;
  points.splice(m, 1);
}
topology.arcs[k] = points.map(([x, y], i) => (i ? [x - points[i - 1][0], y - points[i - 1][1]] : [x, y]));

writeFileSync(file, JSON.stringify(topology));
console.log(`${file.pathname}: the border between Cyprus and N. Cyprus has ${points.length} points`);
