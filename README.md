## Natural Earth vector data, modified & simplified

A modification of [topojson/world-atlas](https://github.com/topojson/world-atlas) 110m and 50m files, with various modifications intended for Visionscarto:

- fixes topology issues (border of Sudan; North Korea…)
- adds a few shapes (Kuril Islands; Gaza)
- better reflects the UN views (Ukraine; Western Sahara)
- adds names and ids (Norway; Kosovo; North Macedonia…)
- adds 3-letter codes (as properties.a3)
- quantized and optimized

[Full documentation and examples notebook](https://observablehq.com/@visionscarto/world-atlas-topojson).

## Usage

Consume these files with TopoJSON:

```{javascript}
const world = await fetch("https://cdn.jsdelivr.net/npm/visionscarto-world-atlas@1/world/110m.json").then(d => d.json());
const features = topojson.feature(world, world.objects.countries);
```

```{javascript}
const world = await fetch("https://cdn.jsdelivr.net/npm/visionscarto-world-atlas@1/world/50m.json").then(d => d.json());
const land = topojson.feature(world, world.objects.land);
```

<img src="img/land.png" width=480>

<img src="img/countries.png" width=480>

## Maintenance

The files in `world/` are the published files: edit them in this repository. Then run the tests:

```sh
npm test
```

The tests check that no arc has a segment of length zero, that every ring has an area and the winding order that d3 expects, and that no two segments cross or overlap.

If the files are rebuilt, simplification can collapse small rings to a single point. To remove them, run:

```sh
node bin/fix-collapsed-arcs.mjs world/110m.json world/50m.json
```

Natural Earth draws the border between Cyprus and N. Cyprus in its 110m file with the detail of its 50m file. To simplify it, run:

```sh
node bin/simplify-cyprus.mjs
```

To release a new version, run `npm version patch` (or `minor`, `major`), push the commit and the tag, then publish a GitHub release for the tag. The [publish workflow](.github/workflows/publish.yml) runs the tests and publishes the package to npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers), without a token.

## Credits

The hard work has been done by the team
at [Natural Earth](https://www.naturalearthdata.com/).

Mike Bostock has contributed all the necessary tooling
and examples in [world-atlas](https://github.com/topojson/world-atlas).
