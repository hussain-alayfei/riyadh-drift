# How Riyadh Drift works

Plain JavaScript modules, no build step, three.js for the picture and Rapier for solid things. Everything is loaded from this folder: no internet.

| Part | Where |
|---|---|
| Start, menu, one picture after another | `game/js/main.js` |
| Car: tyres, engine, gears, steering help | `game/js/car-physics.js` (pure numbers, tested in Node) |
| Walls, poles, hits | `game/js/physics-world.js` |
| Streets come and go around the car, 400 m blocks | `game/js/stream.js`, shapes in `cellgeo.js` (in a worker) |
| Traffic, police, judging | `game/js/traffic.js`, `police.js`, `offences.js` |
| People, shops, metro | `game/js/people.js`, `shops/`, `metro.js` |
| Towers | `game/js/landmarks/`, one file each, with sources and what is a guess |
| Light by day and night | `game/js/light.js`, `sky.js` |
| 60 pictures a second | `game/js/pace.js` (size of the picture from the measured chip time), `prime.js` (everything prepared on the loading screen) |
| Building a level from OpenStreetMap | `game/tools/map/` |

**Steering at speed.** Without the handbrake the car stays tidy: a key turns the wheels at once, but only by a share that shrinks with speed and
grows while the key is held; stability control and ABS hold the line. Only the handbrake starts a drift; gas, braking or a flick keep it going.

## Coordinates and budgets
- Map metres: x east, y north. three.js: `(x, height, -y)`. Yaw is counter-clockwise from +x; forward = `(cos yaw, 0, -sin yaw)`.
- Budget for the whole frame at 1920x1080 on this chip, 60 frames a second: 1.0 M triangles, 220 draw calls. Shares: hero car 120k;
  one tower near 60k, far 1.5k; traffic 80k in all; people 60k in all; one 3D shop 8k.
- No per-frame allocations in hot loops. Use InstancedMesh for repeated things. No extra shadow-casting lights, no extra passes.

## Shared code
- `js/shared.js`: `NIGHT` (a uniform-like `{ value }`, 0 day, 1 night), `onNight(fn)`, `setNight(v)`, `rng(seed)`.
  Anything that glows at night multiplies by `NIGHT.value`. In a shader patch use `shader.uniforms.uNight = NIGHT`.
- `js/buf.js`: `Buf`, a geometry collector: `quad, oquad, box, cyl, tri, v, geo()`. Pure numbers until `geo()`, so it also runs in Node.
- `js/landmarks/kit.js`: `curtain({...})` makes glass and stone facades with lit windows at night; `solid({...})` plain materials.
- `viewer.html`: shows one piece alone. `http://localhost:8778/viewer.html?m=js/people.js&night=1&cam=az,el,dist&t=x,y,z`.
  It calls `preview(ctx)` exported by that module (`ctx = { THREE, scene, camera, params, Buf, NIGHT, env, sunDir, onFrame }`).
  For a landmark: `viewer.html?landmark=faisaliah&lod=0`. Degrees and metres. `__APP__.set({ night, cam, t })` changes it live.
- Pictures: `node tools/check.mjs steps.mjs outDir 1600x900 "viewer.html?m=..."` with a steps file
  `export default async ({ js, shot, wait, key }) => { await js("__APP__.set({ cam: [40, 12, 60] })"); await wait(300); await shot('a') }`.
  The server must run on port 8778 for this: `node tools/serve.mjs 8778`.

- **Geometry code runs in a Web Worker** (a second CPU core), where `import 'three'` does not work. So `js/buf.js`, every `build()` of a landmark, `js/kits/**` and
  `buildShop` must load without three. Materials need three: load it at the top of the file like this:
  `const inPage = typeof document !== 'undefined'; const THREE = inPage ? await import('three') : null, kit = inPage ? await import('./kit.js') : null`.
- Near versions (lod 0) use at most 6 materials, far versions (lod 1) at most 2: each material is one more draw call.

## Contracts

### Level data
`levels/<id>/level.json`:
```
{ id, name_ar, name_en, origin: [lon, lat], kx, ky, sun: [azimuth, elevation],
  cell: 400, cells: [[i, j], ...],                       // cell i,j covers x in [i*400, (i+1)*400), y the same
  play: [ring, ...],                                     // where the car may drive; ring = [x, y, x, y, ...]
  start: { x, y, yaw },
  roads: [{ ar, en, k, layer, p: [x, y, ...] }],         // for the street name on screen; k as in OSM
  lanes: [{ p: [x, y, ...], z: [z, ...] | absent, v, road, layer, next: [laneIndex, ...], light: lightIndex | -1 }],   // driving direction, v in km/h
  lights: [{ x, y, a, cross, phase }],                   // traffic lights; same cross = same junction
  places: [{ ar, en, x, y }],                            // names for the map
  landmarks: [{ id, x, y, rot }],                        // which js/landmarks/<id>.js stand here
  sources: [...] }
```
`levels/<id>/cells/<i>_<j>.json`, all clipped to the cell, in map metres:
`road, walk, pave, soil, sand` (polygons as [outer, hole, ...]; `road` leaves out the places where a cut is open to the sky),
`curbs` as open polylines `[x, y, ...]` with the road on the **left** (never along the cell border), `dash, solid, zebra, wear, jersey, fence, hedge,
buildings, trees, palms, lamps, cars, signs, walls`, plus `shops: [{ x, y, a, w, kind, b }]` (centre of a straight shop front, a = angle pointing
out of the building, w = width, kind = `workshop | market | tyres | cafe`, b = index of the building in this cell) and `walks: [[x, y, ...], ...]`
(lines people can walk on). A building that crosses a border belongs to the cell of its centre, whole.

**Three layers.** The car is always on one of: ground 0, under -1 (a road in a cutting or tunnel), over 1 (a flyover). Roads of the same layer
may join each other (ramp into main road) with equal heights. Per cell, already joined and clipped, z in metres relative to the ground:
- `strips: [{ layer, l: [x, y, z, ...], r: [x, y, z, ...] }]` road surface as left and right edge with the same number of points, a pair at least every 8 m on slopes;
- `deckwalls: [{ layer, p: [x, y, z0, z1, ...], kind: 'retaining' | 'parapet' | 'pier' }]` walls from z0 up to z1 with the road on the **left**, none across a joining ramp;
- `covers: [{ p: [ring, ...], z0, z1 }]` the slab of a bridge over the under road (z0 underside, z1 top, 0 = ground);
- `dash3, solid3, wear3: [[x, y, z, ...], ...]` paint on strips.
At ground level the edge of an open cut has a barrier (`jersey` or `deckwalls` with layer 0, kind `parapet`), so nobody drives into it.

Rasters per cell, north up:
- `<i>_<j>_surface.png`, 0.4 m, grey: 0 road, 128 raised, 255 soft;
- `<i>_<j>_ground.png`, 512 x 512 RGB: R = darkening next to buildings (255 none), G = light from street lamps at night, B = sun (0 in the shade of a building);
- `<i>_<j>_under.png` and `_over.png`, only where such a road exists, 500 x 500 RGB: height above or below ground in mm + 1 as R * 256 + G, 0 = no road there; B = 255 open sky, 0 under a cover.
  Heights go 2 m past the road edge, so that reading between pixels works at the edge.
One `minimap.png` for the level (2 m) and `minimap.json` (its box).

### A landmark
`js/landmarks/<id>.js`:
```
export default {
  id, name_ar, name_en, lat, lon, height, sources: [...],
  rot: 0,                         // radians, how the local x axis is turned from east
  replaces: [osmId, ...],         // OSM buildings to leave out
  footprint: [[x, y], ...],       // local metres, for the walls the car can hit
  materials: () => ({ 'faisaliah_glass': material, ... }),   // browser only; keys start with the id
  build(b, lod) {}                // b('faisaliah_glass') returns a Buf; local x right, y up, z = -north; lod 0 near, 1 far
}
```
`build` must be pure (no DOM, no THREE objects), because it also runs in Node. Test it: `node -e "import('./js/landmarks/x.js')..."`.

### Cars
`js/cars.js`: `export const CARS = [{ id, ar, en, kind, glb, low, far, dims: [l, w, h], wheels: { front, rear, track, r }, phys: {...}, sound: { cyl, idle, redline, deep, turbo },
paints: [[ar, hex], ...], hood: [x, y], tail: [x, y], plate: [[x, y], [x, y]] }]`. First is the Shas. `phys` is what `createCar(x, z, yaw, phys)` and `stepCar(c, inp, dt, surf)` take.
Each GLB has nodes `body`, `wheel`, `caliper` and material names `paint glass black trim chrome lampf lampr tire rim rimlip disc caliper plate amber seam`; x forward, y up,
wheel centre at its own origin. `createCarView(scene, env, sunDir, car)` returns `{ root, hull, wheels, M, st, paint(i), update(...), lights(on), dispose() }`.

### People and shops
`js/people.js`: `createPeople(scene, { max }) -> { set(list), update(dt, cam, car), count }`. `list` items:
`{ type, x, y, z, a, act, path, speed, seed }`, type = `thobe | thobe_shemagh | bisht | abaya | worker | youth | child`, act = `walk | stand | talk | sit | work | carry | film`.
A `path` is `[x, z, x, z, ...]` in three.js metres; a door is the name `'door'` inside a path step list: see the comment you write in the file.
People step aside when the car comes near, then go back.
`js/shops/index.js`: `buildShop(b, kind, { w, seed }) -> { depth, height, people: [...] }`, pure, local axes: x along the front, y up, z out towards the street,
front at z = 0, inside at z < 0; material keys start with `shop_`. `shopMaterials()` browser only.

### Traffic
`createTraffic(L, { cars, seed }) -> { list, step(dt, player), reset(x, z) }`, pure logic, no three.js. Each entry: `{ x, z, y, yaw, v, car, color, brake, layer, signal }`.
Drives on `L.lanes`, keeps distance, stops at lights and behind the player, spawns 150 to 500 m away from the player and out of sight, removes the far ones.

### Sound
`js/audio.js` keeps `prebuild()` and `createAudio(data, ctx?) -> { resume, fade, update(car, surface), hit(v), chime(big), mute(), setCar(sound), horn(), setMusic(0..1), setEffects(0..1) }`.
`js/music.js`: `TRACKS = [{ id, ar, file, bpm }]`, `createMusic(ctx, out) -> { play(i?), stop(), next(), title(), level(v), energy(0..1) }`. Any file listed in
`assets/music/tracks.json` appears in the game.
