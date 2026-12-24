# Studio and rendering in 0.4.0-alpha.7

This local evaluation build retains graph version 1. Existing compiled graphs without a finish keep their original shading. New optional fields require this reader. Keep the original project and ZIP before opening older work. Never move a live SQLite file between versions.

## Try a presenter

Run this after installing the dependencies in the README.

```sh
node tools/visual.mjs study examples/presenter.json
node --test tests/fidelity.mjs
node tests/portraits.mjs
```

[Presenter](../examples/presenter.json) is a complete generate request. Use a different id for another production. The SDK, CLI, MCP and HTTP session use the shared intent compiler, subject to session permissions. Ask for version 1, op schema, topic intent or art. The one-scene character shortcut remains animal-only. Guided production exchange uses version 2 with scenes, shared and beats. Place the example intent inside shared without seconds, then put seconds on the beat. Use only supported fields. No custom scripts are loaded from an exchange.

## Cast

An actor subject can carry person instead of an animal species. A person accepts hair (crop, bob, curls, bun), face (oval, round, long), outfit (knit, shirt, jacket), booleans glasses and beard, hex skin, hairColor, eyes, coat, scarf, pants and shoes. Height ranges from 0.85 to 1.18 and build from 0.8 to 1.2. For reproducible identity, reuse that object and override only the performance properties per shot.

Expression accepts neutral, smile, thoughtful, concern or surprise. Gesture accepts rest, wave, point, explain or present. Gaze ranges from -1 to 1. Use act for approach, gaze targets and reach, or travel for continuous walking. Gesture and expression envelopes use shot-local time. Walk, breathing and blinks use production time unless reset. Explicit speech on the actor is a list of 2 to 32 evenly spaced weights between 0 and 1. It gates stylized mouth oscillation. Set person.speak for illustrative talking without audio. Imported WAV alone does not generate visemes. No phoneme system, hand IK, sitting solver, motion capture or exact touch constraints. Height variation and long strides can introduce sliding. Rehearse before export.

Named portraits in Studio use an additive SQLite table with content digests, preserving previous variants. Save a copy with a name. It includes the chosen appearance and performance defaults. The picker shows the latest 100. A ScenePack stores the compiled rig. Promote the rig by its qualified id (for example host_traveler) to reuse it as a character component. Portable films carry the compiled visuals, notes and cues. Source-level production revisions, external narration and named portrait history stay separate.

## Motion graphics

Add a label at [640,120] with options text, size, width, lines (1 to 6), weight, align, family (sans, serif or mono), color, highlight and accent. Use effect rise, slide, pop, fade, type (word reveal) or still. The width is measured in the native 1280 by 720 canvas. The first baseline is the supplied y coordinate. Lines wrap before animation and shrink in bounded steps. Long phrases can still exceed the desired line count. Manual line breaks and short captions are recommended. System font metrics can differ between operating systems. Use count with two values and a # in the label for a rounded counter. A connector animates toward its relative end [dx,dy] with width and color. Delay and duration are local seconds. Shapes, graphs, keyframes and deterministic expressions work alongside these subjects.

Use a central 404 by 720 composition for vertical films. The guided renderer covers a native 720 by 1280 or 1080 by 1920 canvas. Keep important content within x 469 to 811 and y 68 to 600. Check title and subtitle legibility on a phone. Preview is silent. Attach WAV at export and keep it alongside the project. Voice and music are mixed at render time. There is no automatic narration generation in Studio.

## Quality

- Draft uses art.quality draft without a finish. The lightest guided preset omits added scenery.
- Standard pairs draft geometry with art.finish standard. It adds a procedural prefiltered environment, hemisphere fill, filtered shadows, bevels on eligible boxes, ribbed tree crowns and interpolated ridges. The lighting can add a shadow to the first suitable key light.
- Cinematic pairs quality film and finish cinematic for denser landscapes, four ridge samples per interval and a 1536 shadow map instead of 1024. Set exposure from 0.4 to 2 when using a finish. Studio applies these finishes to cinematic art. Paper and diagram treatments have distinct lighting. Workshop encoding quality is a separate choice.

Materials in intent can use finish wood, paint, steel, glass, stone, soil, water, grass, fabric, leather, ceramic, paper, skin, hair or fur. For example set shared.materials.deck to {"finish":"wood","color":"#985a34"} and use material deck in a shape. Overrides are graph-validated. Glass is a glossy approximation. Set opacity on the mesh. Reflections use a procedural environment, so nearby objects will not be mirrored accurately. Shadows can clip outside the focus volume. No SSAO, lens blur, motion blur or physical fluid simulation. Use the original profile for exact scientific edges.

## Optional AI

The external bridge works by copy and paste. The optional connection check only lists models. A listed model may reject chat completion, token limits or the production format. Ollama must already run at its local address with the exact model installed. Vikey requires an allowed model, valid access, a positive budget and a separate confirmation. Listed prices are local estimates. Session limits survive disconnect within the same server process. The full reservation counts even on a failed request. No automatic retry. Never paste credentials into a story or archive.

## Technical reading

Frame-based animation is discussed in [Remotion's guide](https://www.remotion.dev/docs/animating-properties). See [animation layers](https://docs.unity3d.com/6000.0/Documentation/Manual/AnimationLayers.html) and [terrain settings](https://docs.unity3d.com/6000.0/Documentation/Manual/terrain-OtherSettings.html) for comparable design principles. This implementation uses the installed Three.js library including [RoundedBoxGeometry](https://threejs.org/docs/pages/RoundedBoxGeometry.html) and a generated lighting probe. It does not ship Unity, Remotion, voice models or a new font.
