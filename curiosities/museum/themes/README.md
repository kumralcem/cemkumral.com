# Museum themes

The gallery uses the Paintings collection and a separate content cache. From the deployment checkout on Perkele, start it with

```sh
node /home/dev/.t3/projects/gewolbetour/bin/gewolbetour.mjs dev --config curiosities/museum/gallery.config.mjs --port 5199
```

For a browser on your computer, run the tunnel below, keep the terminal open, and visit [localhost:5199](http://localhost:5199).

```sh
ssh -N -L 5199:127.0.0.1:5199 dev@perkele
```

Edit the module named in [gallery.config.mjs](../gallery.config.mjs) and reload. To regenerate the gallery manifest after changing tags or wall text, run the same engine command with `content` in place of `dev`.

```sh
node curiosities/museum/scripts/shoot.mjs cat --fps
node curiosities/museum/scripts/shoot.mjs salon --views down --fps
node curiosities/museum/scripts/shoot.mjs ottoman --out /tmp/ottoman --views entrance,wall,detail --width 1440 --height 900
```

The shooter uses the running gallery on port 5199 and writes to `/tmp/museum-shots/<theme>/` by default. It accepts a wing title, wing id, or theme name. Views are `entrance`, `down`, `wall`, `up`, `end` (back toward the entrance), `detail`, and `next` when a second room exists. `salon` uses the same Cats floor plan and hang for comparison. `--fps` measures the mid-room view in SwiftShader and reports scene passes including the floor reflection. Use matching viewport sizes and views for comparisons. Runs share a browser lock and fail on page errors.

## Kit

Import from `./kit/index.js`. Shell helpers use room coordinates and UV metres by default. Set `metres` to the real-world size of a texture repeat.

| Exports | Use |
| --- | --- |
| `RoomBuilder`, `cached` | Own a group, three batches (ordinary, floors, pass-through), separately added objects and update callbacks. `finish()` emits meshes and returns the engine lifecycle object. `cached(key, factory)` keeps reusable materials, textures and geometry for the page. |
| `Batch`, `Builder`, `at` | Batch per material with `of(material).add(geometry, matrix, shade)` or `.quad(a,b,c,d,normal,{uvs,normals,shade})`. `meshes()` emits one draw mesh per material. `add` copies the geometry. `at(x,y,z,ry,rx)` builds its transform. |
| `smooth`, `wallShade` | Smoothstep and a room-space vertex shading callback that darkens wall edges. Set `vertexColors: true` on the material. |
| `shellHeight`, `sideWalls`, `endWalls`, `walls` | Resolve the wall height and build metric walls with door cutouts. Options include `height`, `from`, `to`, `inset`, `metres`, and `shade`. |
| `floor`, `reveal` | Walkable floor quad and entrance passage with jambs, soffit and a walkable sill. |
| `ceilingProfile`, `ceiling`, `gables`, `ribs` | Flat, barrel, pointed or custom `points: [[x,y], …]` profiles. Add the surface, end fills and ribs independently. Custom points run left to right from wall edge to wall edge at or above the wall height. |
| `canvasTexture`, `surfaceTextures`, `normalFromHeight` | Make a canvas texture, a repeating surface with optional matching normals, or a tangent-space normal map from a height canvas. |
| `seedOf`, `rng`, `valueNoise`, `fbm` | Hash a stable seed, generate repeatable random values, or sample tileable noise at normalized UVs. |
| `speckle`, `fibres`, `paintCloth`, `paintAshlar`, `paintPlaster`, `paintPlanks` | Paint flecks, curled fibres, woven cloth or felt, stone with mortar, plaster or wood on a canvas. |
| `lit`, `glow`, `softDisc`, `scallop`, `windowPatch`, `edgeFalloff` | Multiplicative or additive paint materials and reusable light masks. Add light through `room.passThrough(material)` or `room.add(mesh, { passThrough: true })`. |
| `hangWorks` | Frame, optional mat, wash, floor pool, falloff and engine label. Options include `profile` (`flat`, `bevelled`, `deep cove`, `float`), `barWidth`, `frameMaterial`, `mat`, `washColor`, `washGain`, `labelTint` and an `ornament(spot, layout)` callback. |
| `slabBenches`, `wallText` | Furnish the engine's bench footprints and place engine-rendered wall text in the first room. |
| `air`, `airRecipes` | Deterministic dust, snow, embers, petals, fireflies and mist. Pass a recipe name or override a recipe. Supports custom spawn positions and skips low power. |

For felt at close range, `paintCloth` accepts `nap: 'fine'` for shorter fibres and finer tonal detail. In that mode `threads` sets the density of the nap. Set `variation` low for an even cloth. For timber, `paintPlanks` accepts `boardVariation` to set the total range of board tones (default `0.28`) and `fineGrain: true` for narrower longitudinal grain. Both painters keep their previous appearance with their original options.

```js
import { MeshStandardMaterial } from 'three';
import { RoomBuilder, cached, floor, hangWorks, reveal, walls, wallText } from './kit/index.js';

export default {
  build(ctx) {
    const room = new RoomBuilder();
    const plaster = cached('my-theme/plaster', () => new MeshStandardMaterial({
      color: 0xc6bca9, roughness: 0.95, vertexColors: true,
    }));
    floor(room, ctx.shape, plaster);
    walls(room, ctx.shape, plaster);
    reveal(room, ctx.shape, plaster);
    hangWorks(room, ctx);
    wallText(room, ctx);
    return room.finish();
  },
};
```

## Contract

- Follow the engine README’s **Themes** section and the types in `src/api.ts`. Import from `three`, `three/addons/…`, `gewolbetour`, and deployment-local files.
- In room metres, x is across, y is up and z runs from the entrance at 0 to `shape.length`. Walls reach `shape.minHeight`. Leave the centre door open at the entrance and at the far end when `shape.exit`. The current engine door is taller than `minHeight`. Dress the entrance passage from `-shape.reveal` to 0 when it exists, and show `ctx.wing.wallText` in the first room.
- Mark walkable meshes with `userData.floor` and light and air with `userData.passThrough`. The museum owns `spot.picture`. Move it along `spot.normal` when needed for the frame. Keep it out of your group and disposal tree.
- Leave the paintings, frames and labels clear. Keep ornament outside their rectangles plus a margin, or above or below the hang. Use near-neutral light on works.
- Use `shape.rhythm` for repeated details and account for variable room lengths, work counts and work sizes. Furnish `ctx.benches` inside their 0.50 m by 1.90 m footprints. Keep other props against the walls, at bay boundaries, and clear of doors.
- Merge static geometry by material. Cache shared resources with bounded, theme-prefixed keys. Include the low-power variant in the key when it uses different assets. Keep textures at 1024 px or less, 512 px on low power. Use `room.own(resource)` for disposable per-room resources outside the scene tree. Prefer painted light and measure the cost of any added scene lights. Skip air or reduce props on low power and allocate nothing in frame callbacks.
- Seed room-specific variation from the wing id and room index so a rebuilt room looks the same.
- The engine’s optional floor reflection sits 4 mm above the plan. An opaque floor above it reads matte and still accepts walk clicks when marked.
