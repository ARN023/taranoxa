# Universal visual engine · graph/1

The [visual intent front end](intent.md) supports high-level generation, explicit promotion, component linking, repair and the session API. The graph below remains the portable execution format.

This local evaluation runtime accepts original, data-only compositions. It uses existing Canvas 2D drawing and the installed Three.js 0.187.0 for depth, lit geometry, projections, and glTF loading. The [Community Workbench](workbench.md) runs this same graph runtime locally.

A layer accepts an optional `pixel` integer from 2 to 40. It draws that layer as square blocks of that many plane units, so the block grid is the same at every output size. A layer accepts `blur` from 0 to 40 instead, as a number or an expression, which softens it by that many plane units. `shade` models a drawn silhouette with a lit side and a shadow side, and `mix` blends a whole layer with multiply, screen, overlay, soft-light, color or saturation. A camera accepts `roll` in radians. Text accepts `stroke` and `lineWidth` for an outline.

## Run locally

Use the [standalone prerequisites](standalone.md) and Chromium with WebGL 2 for world layers. Commands run in the application directory. Use a fresh directory and output names. No API credentials or AI provider are required.

```sh
node tools/visual.mjs lab capabilities
node tools/scene.mjs library lab add wave examples/graph/geometry.json
node tools/scene.mjs library lab interactive wave wave.html
node tools/scene.mjs library lab preview wave wave.png
node tools/scene.mjs library lab export wave wave.tscene
node tools/scene.mjs library other import wave.tscene
node tools/scene.mjs library other render wave wave.mp4
```

Open wave.html locally. Play, seek, change Phase or Rate and save graph.patch.json. Use the actual path of that download.

```sh
node tools/scene.mjs library other adapt wave graph.patch.json
node tools/scene.mjs library other search
```

Use the full id@revision from search when multiple revisions share a name. An interactive HTML is a trusted, locally generated player. Import data via .tscene only. Never run someone else's HTML as a pack.

## Agent interface

```sh
node tools/visual.mjs lab examples/graph/crystal.request.json --asset examples/graph/model.glb --asset examples/graph/model.gltf
node tools/visual.mjs lab examples/graph/search.request.json
node tools/visual.mjs lab examples/graph/preview.request.json
```

The [generation request](../examples/graph/crystal.request.json) combines two local model encodings with procedural animation, lighting, particles and labels. The operator grants files by CLI argument. Model and image nodes use their byte SHA-256. No URL or path may be supplied by a graph. The host chooses the destination directory with --out and can opt into a second library with --library catalog DIRECTORY.

The CLI takes one UTF-8 JSON request up to 160 KiB. All requests use version 1 and op. The same operations are exposed by the SDK, so a future HTTP or MCP adapter can restrict actions and pass request objects through the existing dispatcher.

```js
import {createRuntime} from './src/graph/runtime.js';
const run = createRuntime({project:'lab', libraries:new Map([['catalog','other']])});
const {minimal} = await run({version:1,op:'capabilities'});
const dot = await run({version:1,op:'generate',id:'orbit',scene:minimal});
const {scene,context} = await run({version:1,op:'inspect',ref:dot.ref});
const patch = {version:1,base:context.example.base,nodes:{
  dot:{radius:35,y:['+',360,['*',140,['sin',['*',6,'t']]]]}
}};
const edit = await run({version:1,op:'adapt',ref:dot.ref,patch});
await run({version:1,op:'preview',ref:edit.ref,frame:18,name:'orbit-study'});
await run({version:1,op:'export',ref:edit.ref,name:'orbit-copy'});
```

| Operation | Data |
| --- | --- |
| capabilities | Returns registry, syntax, budgets, supported operations, visible library aliases and a minimal scene |
| search | Optional library alias, query for ID, kind, tone, tags or description, capabilities array requiring every item, offset. Up to 50 results, approved first, rejected excluded |
| inspect / history | ref. Inspect also accepts a library alias. Returns the validated scene and patch context or revision events |
| generate | id and new scene. Validates, resolves approved asset bytes and saves an immutable revision. Repeat with identical data is idempotent |
| reuse | ref or query and/or capabilities. Takes the first compatible result. Optional library alias copies the complete pack into the host project without copying private review metadata |
| adapt | ref and patch with version, base digest and set for control values and/or nodes keyed by unique node ID. No asset replacement through patches |
| preview / interactive / render / export | ref and a lowercase slug name. Preview accepts frame. Outputs PNG, self-contained HTML, silent MP4 or .tscene respectively. Existing files are preserved |

Use the SDK allow array to grant only needed operations. Resources is a Map keyed by digest with Buffer values. Use dedicated projects. A host that exposes these operations to other users still needs authentication, filesystem isolation, resource quotas, review of exported content and error redaction. This release has no listening server.

## Authoring reference

For a non-diagram example, [Night crossing](../examples/graph/crossing.json) uses eight 2D layers, depth-dependent camera offsets, procedural forests, water reflections and animated cubic curves. Run `node tools/scene.mjs interactive examples/graph/crossing.json crossing.html`. The reusable data for a linear gradient is `{"line":[x1,y1,x2,y2],"stops":[[0,"#112233"],[1,"#445566"]]}` in the shape's local coordinate system. Use the gradient field on a rect, circle or path.

Read [solar](../examples/graph/solar.json), [slider crank](../examples/graph/assembly.json), [circle and sine](../examples/graph/geometry.json), [Gaussian density](../examples/graph/distribution.json), [double helix](../examples/graph/helix.json), [wave surface](../examples/graph/surface.json) and [flow](../examples/graph/flow.json). [The authoring helper](../tests/author-graphs.mjs) makes the compact data files easier to inspect. The renderer contains no branches for these subjects. No generator script travels inside a pack.

- A scene has version 1, kind graph, params with seconds 1–10 and optional numeric controls, and graph with version 1, unsigned 32-bit seed, background #rrggbb, and ordered layers. The canonical tone is custom. A 2d layer uses 1280 × 720 pixels from top left. A 3d layer has a camera in world units with Y up. All layers use one 30 fps clock. Use opacity, order, scaling and parallax for 2.5D. Each world has its own depth buffer.
- Camera type perspective uses fov in degrees. Orthographic uses span in vertical units. Both use x y z and target tx ty tz. Euler rotations use radians. Transform nodes with x y z, rx ry rz, sx sy sz, opacity, and group children. 2D accepts only x y rz sx sy. Colors use #rrggbb. Use color none on 2D paths for stroke only. Path points are XY pairs or cubic segments [cx1,cy1,cx2,cy2,x,y] following a starting pair.
- In numeric positions use constants, a variable name, prefix arrays such as ["*",120,["sin","t"]], or {"keys":[[0,0],[1,4]],"ease":"smooth"}. t is seconds and u runs from zero to one over the scene. Keyframe times use u. ease is linear (default), smooth, in, out, step, backIn, backOut, backInOut, elasticOut, bounceOut, spring or a CSS style curve such as ["bezier",0.25,0.1,0.25,1]. The back, elastic and spring curves pass beyond their keys. On bounded properties such as opacity, radius or fov the overshoot is held at the limit. The intent grow action accepts the same ease. Ordered bindings are [name,expression] pairs referencing earlier bindings, controls, pi, seconds, t or u. Use these for constraints such as fixed rod length. Invalid arithmetic aborts. Text interpolates {name} to at most two decimals.
- graph.controls maps parameter names to [min,max,sliderStep]. Each has an initial value in params. repeat on any node supplies i, n and deterministic rand per instance. Nested repeats establish their own indices. A surface accepts row-major XYZ points with columns, or grid with rows, columns and a point expression triplet using a and b as normalized grid coordinates.
- graph.components maps a name to a list of nodes. A use node references component by name. For cross-project reuse, generate may include parts such as [{"library":"catalog","ref":"id@FULL_DIGEST","component":"pin","as":"joint"}]. A copy is embedded in the new graph. Supply needed bindings, child components and approved assets separately. The local library tracks review, description, tags, hashes, parent revisions and history. Capability lists and dependency counts are derived from validated SQLite bodies on search. No global index or background scans.
- Trusted embedders can pass primitives as a Map of name to a lowering function into createRuntime. Each function receives a host-defined primitive and emits a built-in graph node. The compiler validates the lowered result and stores only portable data. Browser embedders can call createGraphRenderer with a Map of overrides for 2d and 3d. Untrusted graph data cannot override either registry.

## Boundaries and tests

graph/1 extends [ScenePack](scenepack.md) with a canonical graph scene up to 128 KiB and at most four assets at 2 MiB each. STORE entries use fixed digest filenames with .bin for models and .png for images. Models use a bounded glTF 2.0 subset with TRS transforms, triangle meshes, material factors and one embedded buffer. The [motion extension](motion.md) also supports a single skin and an optional joint animation, procedural skeletons, and named materials with graph-managed textures. External resources, images inside glTF, extensions, scripts and shaders are rejected. Node transforms, materials and cameras can be animated by graph expressions. The [PNG limits and project CLI](phase4.md) remain applicable. Archive hashes check integrity, not publisher identity. Review model names, copyright fields and embedded content before local export.

Limits include ten layers, eight lights, 1,000 expanded nodes, 4,096 path or grid points, 5,000 particles, depth 12, 400,000 expanded expression operations per frame and 250,000 imported triangles per scene. The library samples all local frames before saving. Slider edits are sampled on demand. Browser, driver, OS and fonts can affect output. These illustrative diagrams do not claim calibrated physical or biological simulation.

Run npm test, npm run test:graph, npm run test:project and npm run demo:atlas. The last command creates a fresh output directory, generates seven packs in library A, imports them into B, exports seven interactive HTML files and renders a 792-frame project with six eight-frame crossfades. See tests/graph-e2e.mjs for executable examples of interactive patches, multi-asset exchange and cross-project reuse.

## Realm

A layer with `space: "realm"` shows human actors in a fantasy town. A scene names people, marks, gestures and a camera. It never carries models, shapes or code. One realm layer is allowed in a scene, with at most three actors.

```json
{"space": "realm", "place": "gate",
 "cast": [{"who": "guard", "at": [-0.3, 1.15, 0.04], "prop": "spear",
           "left": [[-2, "hang"], [0.4, "stop"], [1.9, "hips"]],
           "look": [[-2, 0.1, 0]], "mood": [[-2, "stern"], [0.4, "angry"]]}],
 "camera": [{"t": 0, "of": 0, "eye": [0.5, -0.02, 2.3], "look": [0, -0.2, 0], "fov": 30, "focus": 0}],
 "words": [[0, 0.5, 1.0, "Berhenti!"]]}
```

- `place` is `forest`, `home`, `gate`, `market` or `shop`. `who` is `hero`, `mother`, `seller`, `guard`, `elder`, `farmer` or `woman`.
- `at` is x, z and a turn in radians, in metres. `walk` takes a start, a pace (`stroll`, `hurry`, `run`, `trot`, `skip`, `drag` or `sneak`), and optionally `t`, when it begins, and `to`, where it stops.
- Hands, looks, moods and bows are lists of moments in seconds. Springs carry each one into the next.
- A camera cut measures `eye` and `look` from the eyes of actor `of`, or from the ground without it. `push` moves it slowly until the next cut. `aim` names an actor to follow with the lens while the camera itself stays where it is, and `roll` tilts it. `over` names somebody else whose shoulder the camera looks over: it slides sideways until they take only the edge of the picture, wherever they lean.
- `words` hold an actor, a start, an end and the word. Lips follow the letters.
- `drawn: true` on the layer draws cute figures like an animated film. Shade falls in soft steps, warm in the light and cool in the shadow, and every material answers light in its own way: skin, hair, cotton, wool, silk, leather, plastic and metal. A face takes its shade from a map that is worked out in code, eyes are drawn in layers, tufts of hair swing on their own, and a fine line in the colour of the material follows every edge. The place behind them looks painted. Without `drawn` they are lit softly like the other people.
- `finish` on the layer sets how finely it is drawn, and `shades` whose shadow falls where. Both are described below.

### Finish and shadows

```json
{"space": "realm", "drawn": true, "finish": {"level": "ultra", "outline": 0.8, "bloom": 1.4, "aa": "fine"},
 "shades": {"ao": true}, "cast": [{"person": {}, "shades": {"cast": false, "receive": true, "contact": false}}]}
```

- `level` is `low`, `medium`, `high`, `ultra` or `cinematic`. Without a finish a layer is drawn as `high`. A level sets the resolution people are drawn at, the size of the shadow picture, the number of samples for edges, creases, blur and lines, and whether the background is painted.
- Every other field turns one part of the look, and 1 is the usual amount: `face`, `skin`, `eyes`, `hair`, `sway` (how far hair swings), `cloth` (how far cloth swings), `outline`, `rim`, `ramp` (how soft the edge of shade is), `contact` (shade under the feet), `ao` (shade in creases), `bloom`, `dof`, `grade`. `exposure` goes from -1 to 1 stops around 0, and `scale` from 0.5 to 2 replaces the resolution of the level. `shadow` is `low`, `medium` or `high`, and `aa` is `off`, `fast` or `fine`. [finish.js](../src/realm/finish.js) holds the ranges.
- A project may carry one `finish` next to its `shots`. It is laid under every realm layer, and what a layer asks for itself wins.
- `shades` has four switches: `cast`, `receive`, `contact` and `ao`. On the layer they speak for everyone, on an actor for that person. Someone who casts no shadow leaves no mark under their feet either, unless `contact` asks for it. `"shadow": false` on an actor is the older way to write `"shades": {"cast": false}`, and still works. A shadow that walks on its own is an actor with `dusk`, as before.
- Lettering lies in its own layer above the lens, so blur, bloom, exposure and smoothing never reach it.

### People and places

An actor can have a `person` instead of a `who`, and `place` can be a setting instead of a name. Both are lists of choices and numbers, checked before anything is made, so a shuffle or a language model can write them.

```json
{"person": {"sex": "f", "age": 0.04, "figure": "lead", "from": {"asian": 0.8, "caucasian": 0.2}, "skin": "#c59c80",
            "hair": {"cut": "waves", "color": "#2a1a14"},
            "wear": [{"item": "tee", "color": "#e7e1d6"}, {"item": "jacket", "fabric": "denim", "color": "#31465e"},
                     {"item": "pleats", "motif": "check", "color": "#2e3440"}, {"item": "sneakers"}]}}
```

- `figure` is `lead`, `plain`, `small` or `cute`. The cute figure is slender, about five and a half heads tall, with a painted face, a small chin and moulded hair, and `iris` sets the colour of its eyes. `age` and `muscle` go from 0 to 1, `heft` from -1 to 1. `frame` is `slim`, `usual`, `firm` or `full`, and `tall` from -1 to 1 spreads heights over about a hand's width. `face` moves nine traits between -1 and 1. On a cute figure they shape the jaw, the chin and the cheeks, the eyes from narrow to round and from drooping to sharp, the brows, the nose and the mouth, and past the age of 0.6 fine wrinkles and a bent back come in.
- `wear` needs a top, trousers or a skirt, and shoes. Each piece takes one place on the body. `fabric`, `motif`, `loose`, `long` and a `word` of up to 8 capitals change it. Among the pieces are a `robe`, a `cloak`, a `hood` and leather armour, the `cuirass`. [look.js](../src/realm/look.js) lists every piece, haircut, fabric and motif.

```json
{"place": {"kind": "station", "hour": "dusk", "weather": "rain", "mood": "neon", "seed": 12, "signs": ["STASIUN SENJA"]}}
```

- The same setting always builds the same place. Change `seed` for other buildings and colours. `full` from 0 to 1 sets how many things stand around. Seven kinds belong to a misty country: `woods`, `hamlet`, `bazaar`, `gate`, `stall`, `hut` and `temple`, and the mood `haze` gives them their air. The weather `wet` is the time after the rain. [setting.js](../src/realm/setting.js) lists the kinds, hours, weathers and moods.
- Wet ground reflects the scene. It is drawn once more from below the ground, at a share of the size that the level allows, and the ground reads that picture: sharp in puddles, drawn out on damp stones. Shafts of sunlight are made from the bright sky that shows between branches and roofs. `low` leaves both out.
- The colours around the people are added up once for a place and tint the shade on them.
- Without `drawn`, the lamp of a close cut stands on the side the face is turned to and stays there until the next cut. A `key` in the layer's `light` fixes it.

Someone described by a `person` acts with the whole body:

```json
{"mood": [[-2, "calm"], [0.6, "shocked"]], "beats": [[1.4, "hop"], [2.2, "shake", 1.2]], "emote": [[0.7, "wow", 1.5]],
 "thing": {"item": "umbrella", "color": "#e98a9a"}, "right": [[-2, "shelter"]], "left": [[-2, "hang"], [1.0, "reach", [0.4, 0.9, -1.6]]]}
```

- A new `mood` changes face, posture, breathing and hands, and starts with its own reaction. `beats` add short movements at a moment, with an optional length and strength. [feel.js](../src/realm/feel.js) lists both.
- `thing` is a phone, umbrella, cup, letter, bag, book, onigiri, cloth or tray. The gestures `read`, `hold`, `serve` and `shelter` carry them. `reach` stretches a hand to a point in the place.
- `behold` holds a hand up before its owner's own eyes, palm first, and `turned` shows them the back of it. `aged` from 0 to 1 draws creases, spots and veins on the hands and a few lines on the face.
- `emote` shows a comic sign beside the head for some seconds.
- `shadow: false` leaves someone without a shadow. `dusk` turns a cute figure into a shadow with a glowing face, `thin` makes them flat as paper, and `lie` lays them on the ground. Each is a list of moments from 0 to 1, so a shadow can get up and walk away.

Bodies and hanging cloth are prepared before drawing. `needsOf(scene)` lists them, and `workshop(folder).get(need)` in `src/realm/workshop.js` makes and keeps them. The exporter does this by itself. To rebuild the packed body data, run `node tools/realm-data.mjs FOLDER` with MakeHuman's data folder.

## Matte plates

A layer with `space: "matte"` paints subjects per pixel on the GPU: height, light, translucency, dust and glass. A scene chooses a plate and its numbers. The shaders are part of the engine and a scene cannot supply its own.

```json
{"space": "matte",
 "view": {"zoom": ["+", 1, ["*", 0.2, "u"]], "aperture": 0.3},
 "grade": {"exposure": 1, "bloom": 0.5, "vignette": 0.35},
 "nodes": [
  {"type": "cosmos", "density": 0.5, "z": 40},
  {"type": "galaxy", "x": 640, "y": 280, "size": 240, "tilt": 0.9, "spin": ["*", 0.1, "t"]}]}
```

| Plate | Paints |
| --- | --- |
| `cosmos` | Lit nebula, dark dust, a band of the Milky Way and stars |
| `galaxy` | A disc with thickness: old stars, young arms, absorbing dust, a bulge |
| `star` | Granulation, spots, limb darkening, prominences and corona |
| `planet` | `kind` earth, moon, mars, gas, ice or molten, with clouds, air and rings |
| `hole` | A black hole that bends the light of its own disc |
| `rock` | An asteroid, or a comet with two tails |
| `bear` | A water bear that walks, or dries into a tun with `dry` |
| `cell`, `helix`, `drop`, `dish`, `fluid`, `moss` | Life and glass under a lens |
| `probe` | A research capsule in metal and foil with a hatch, `open` |
| `dust` | Points of light out of focus |

`x`, `y` and `size` describe a plate as a neutral camera sees it. `z` sets how much of each camera move reaches it, and `aperture` softens whatever is away from `focus`. A drop refracts the plates listed before it. Numbers may be expressions, and are held inside the range given in `src/graph/matte/spec.js`. A scene may hold one matte layer with up to 16 plates.

These are illustrations. The continents are rough outlines, and textures, spots and clouds are invented. Say so when the subject is real.

A 2D layer accepts `relief` with `depth`, `side`, `key`, `rim`, `shadow`, and optional `gloss` and `cast`. It raises the drawing from its own outline, lights it and lets it cast a shadow.

A 3D box takes `round`, the radius of its edges. A `panel` is a flat drawing in the world: `w` and `h` give its size, `pixels` the width of its sheet, and `art` a list of 2D nodes drawn from the top left. Use it for faces, signs and patterns, up to 64 in a scene. An ambient light with `ground` lights from the sky and the floor. A shadow light takes `softness`. The lens takes `occlusion`, which darkens corners and contact points.

A 2D layer with `overlay: true` holds lettering that stays with the frame. Camera transitions move every other layer and change the lettering separately.

Matte, relief and camera transitions need WebGL 2 with float render targets. A repeated frame looks the same, but a few colour values can differ by one level, because a graphics driver may replace a shader with a faster build while it runs. Another GPU may differ slightly more.
