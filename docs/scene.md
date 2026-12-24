# Local scene prototype

For triangle geometry, interactive HTML and the renderer, see [standalone Canvas](standalone.md). For reusable scenes and local ZIP exchange, see [ScenePack](scenepack.md).

Use a small JSON file to animate a pair of external gears. Changing tooth counts changes the sizes, directions, speed readouts and rotation counters together. The example uses the same Canvas gear drawing code as the documentary engine. It is a schematic illustration of speed, with simplified teeth. It does not simulate tooth contact, load or friction.

TARANOXA source and original samples are available under the [Apache License 2.0](../LICENSE).

## Run locally

Use Node 24 and the project root. The first three commands work with Node alone. Use new output names for each run. Existing files are protected.

```sh
node tools/scene.mjs validate examples/gears.scene.json
node tools/scene.mjs context examples/gears.scene.json
node tools/scene.mjs adapt examples/gears.scene.json examples/reduction.patch.json slower.json
```

The default Canvas renderer uses a locally installed Chrome or Chromium and FFmpeg with libx264 for MP4. Install from the current lock with `npm ci --ignore-scripts` only in a fresh checkout or staged directory. Use `--offline` with a populated npm cache. Set `TARANOXA_CHROMIUM` to the browser executable and `TARANOXA_FFMPEG` to the encoder when needed. The scene CLI does not load a private .env file. Use the standalone Canvas backend here.

```sh
npm run scene -- preview examples/gears.scene.json midpoint.png
npm run scene -- render examples/gears.scene.json faster.mp4
npm run scene -- render slower.json slower.mp4
ffprobe -v error -count_frames -show_streams faster.mp4
```

Expect a 1280 × 720 midpoint PNG and silent 30 fps H.264 videos. Both examples last four seconds (120 frames). At two seconds the 36-tooth driver has turned half a revolution at 15 rpm. Its 18-tooth follower has turned once in the opposite direction. The variant swaps counts and changes the finish. Its follower runs at 7.5 rpm. Sampling covers frames 0 through 119, so the last sample precedes the four-second boundary.

## Input and API

[Example scene](../examples/gears.scene.json) · [Example response](../examples/reduction.patch.json)

| Field | Allowed values |
| --- | --- |
| version, kind | Integer 1 and string `gear-pair` |
| params.driver, params.follower | Integer tooth counts from 16 through 48 |
| params.rpm | Integer driver speed from 1 through 30 |
| params.seconds | Integer duration from 1 through 10 |
| params.tone | `antique`, `patina` or `xray` |
| parent | Optional 64 lowercase hexadecimal characters identifying the previous scene |

All parameters are required. Each CLI input is a local UTF-8 JSON file up to 8192 bytes. Supply unique field names. The native JSON parser keeps the last occurrence of a duplicate key. Unknown fields and unsupported versions fail. Use the Node CLI directly for JSON stdout. A failed command reports an error on stderr and returns a nonzero exit status. Paths and executables are chosen by the local operator. Never let a model choose CLI arguments or filesystem locations.

- `src/scene/spec.js` exports `validateScene(value)` returning a normalized copy and `video` with output dimensions and frame rate.
- `src/scene/gears.js` exports `gearState(scene, frame)` for the numeric model and `drawFrame(canvas, scene, frame)` for a browser canvas. Use a 16:9 canvas. The drawing API samples an absolute frame.
- `src/scene/bridge.js` (Node) exports `fingerprint(scene)`, `context(scene)`, and `adapt(scene, patch)`. The digest is SHA-256 of the normalized object's UTF-8 JSON in validator field order including the parent if present. It identifies this revision. It cannot certify authorship, licensing or matching pixels.
- `tools/scene-render.mjs` exports asynchronous `renderScene(scene, newPath, mode)` for `preview` or `render`. The output directory must exist. The Canvas adapter bundles the local drawing code in memory. The CLI never activates an episode or requests a voice.

## Manual chat bridge

Copy the one-line output from `node tools/scene.mjs context examples/gears.scene.json` into a chat of your choice after reviewing it. Add your change request, for example “Make the follower turn at half the driver's speed and use the xray finish.” Save just the returned JSON in a new file. Run `adapt` with that file in place of the sample patch, inspect the new JSON and preview it before rendering. There is no automatic transmission or history sync.

The reply must contain exactly `version`, `base`, and `set`. Copy version and base from the exported example. Set at least one changed parameter. Remove code fences or ask for a corrected reply on parse errors. On a base mismatch, export fresh context and re-evaluate the changes. Never edit the fingerprint just to force acceptance. The supplied fixture tests the local round trip independently of any provider.

## Checks and troubleshooting

Run `node --test tests/scene.test.mjs` for the contract alone. In the full workspace `npm test` also checks two production geometry models. The full workspace also has `npm run check` for TypeScript. A missing browser stops the scene command before downloading. If encoding fails, check `ffmpeg -encoders` for libx264, available scratch space, and file permissions. Motion is frame-based. Local font substitution, browser and codec versions can affect pixels and bytes.
