# Taranoxa local Canvas runtime

The [motion guide](motion.md) covers rigged characters, procedural materials, PNG maps, animated GLB assets and offline verification. Use `npm run test:motion` for the short test or `npm run demo:motion` to render the full examples.

The [graph/1 runtime](graph.md) adds a declarative scene graph with local Three.js and Canvas layers. A WebGL 2 capable Chromium is needed for 3D. Run `npm run test:graph` for offline interactive and render coverage or `npm run demo:atlas` to build the educational video.

The standalone tree also includes the [Phase 4 project CLI](phase4.md), example timeline and offline integration test. Run `npm run test:project` after installation.

This package ships the TARANOXA drawing engine, ScenePack code and their runtime dependencies. See the [project license](../LICENSE) and [third-party notices](../THIRD_PARTY_NOTICES.md). Install in a fresh checkout.

## Quick start

Use Node 24 or tested Node 22.24, npm, an installed Chromium build, FFmpeg with libx264 and FFprobe. Set TARANOXA_CHROMIUM to the full browser executable path. Set TARANOXA_FFMPEG and TARANOXA_FFPROBE if they are outside PATH. Do not set TARANOXA_RENDERER to remotion in the standalone build. Browser downloads and private credentials are unnecessary. With the npm cache populated, add --offline to the installation command.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run scene -- interactive examples/triangle.scene.json triangle.html
npm run scene -- preview examples/triangle.scene.json triangle.png
npm run scene -- render examples/triangle.scene.json triangle.mp4
npm run scene -- adapt examples/triangle.scene.json examples/triangle.patch.json changed.json
npm run scene -- render changed.json changed.mp4
npm run test:canvas
```

Open triangle.html locally. Drag C or use the sliders, scrub the timeline or replay the construction. Save changes as patch creates a JSON download. Apply it to the same source using adapt, replacing examples/triangle.patch.json in the example above. The original stays unchanged. Gears support the same HTML export with sliders for tooth counts and driver speed. An interactive HTML file is executable content for local viewing. Only open trusted HTML. The ScenePack importer never accepts HTML.

## Triangle contract

[Triangle example](../examples/triangle.scene.json) · [Example patch](../examples/triangle.patch.json) · [ScenePack library](scenepack.md)

The version 1 kind is triangle-angles with integer apexX (88–750), apexY (162–350), seconds (2–10), and tone (midnight or slate). Coordinates use a 1280 × 720 canvas with a top-left origin. Vertices A and B are fixed at (122,552) and (716,552). C is movable within the safe bounds. Each interior angle comes from the directions of incident edges. The model returns unrounded degrees. Labels share the rounding remainder so the displayed tenths sum to 180°. Video animates the three interior arcs and assembles them into a straight angle. A saved edit fixes C at its new position. Pointer movements are not recorded as motion paths.

Call triangleState(scene, frame) in src/scene/triangle.js for numeric output or drawFrame(canvas, scene, frame) in src/scene/draw.js for either scene. In Node, renderScene(scene, newPath, 'preview', {frame: 0}) in tools/scene-render.mjs samples an explicit frame. Without a frame override preview uses the midpoint. The library CLI also accepts interactive REF NEW.html.

PNG and MP4 commands use a local browser with an offline page, a fixed JS bundle, and no public asset directory. MP4 streams PNG frames in order through a bounded queue into FFmpeg. The standalone lock pins esbuild, playwright-core, yauzl and yazl. Browser, fonts, OS and codecs are external inputs. Cross-platform pixels can differ. Use matching installations when comparing renders. The HTML controls and animation use the same validated parameters as the CLI.
