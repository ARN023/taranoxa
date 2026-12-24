# Art direction in the local runtime

Run from the standalone package root after [installation](standalone.md). All visual examples use the same graph compiler. No provider, speech service or downloadable model is needed. Use fresh project and output names.

```sh
node tools/visual.mjs studio examples/meridian.json
node tools/scene.mjs library studio render meridian-1 sculpture.mp4
node tools/scene.mjs library studio export meridian-1 sculpture.tscene
node tools/scene.mjs library copy import sculpture.tscene
node tools/scene.mjs library copy preview meridian-1 frame.png
```

Meridian uses a reusable assembly. Use concise intent where the objective allows it. For example, save this request and pass it to tools/visual.mjs in a new project.

```json
{"version":1,"op":"generate","id":"arrival","intent":{
  "seconds":5,"seed":81,"art":{"look":"jade","quality":"film","haze":0.7},
  "subjects":[
    {"id":"shore","kind":"landscape","options":{"grove":"canopy","water":false,"level":0}},
    {"id":"pilot","kind":"actor","at":[-2,0,0],"options":{"species":"hare"},
      "act":{"to":[0,0,0],"arrive":3,"look":[0.8,1.6,0.3],"reach":3.5}},
    {"id":"gem","kind":"shape","shape":"sphere","at":[0.8,1.6,0.3],"tint":"accent","props":{"radius":0.22}}],
  "camera":{"shot":"track","focus":"pilot","third":"left","distance":6}}}
```

## Reusable choices

Use art on a single intent or [shared story](director.md). Look options include twilight, jade, polar and ochre. Side selects -1 or 1. Override six-digit color roles zenith, horizon, mist, stone, leaf, water, key, rim, accent and ink. The compiler expands the lighting and gradients unless the author supplies explicit values. Backdrop accepts a short list of Canvas nodes behind the world. Draft reduces terrain samples, canopy detail, glints and default shadow cost. Film adds shadows to the default rig. Both use distance fog, pooled resources and instancing for matching opaque solids.

Landscape options support a seed, trees 0–64, grove pine, canopy or reed, relief 0–14, level -5 through 5, gap 2–15, water and glints booleans, and sun as a horizontal offset for the reflected highlights. Placement keeps a central corridor clear. The stylization uses moving geometry and highlights. It has no physical reflection pass or volumetric scattering. Lighting remains stylized. Check contact and shadows outside the central region.

For reusable art, promote a scene with spec {"kind":"direction","select":{},"name":"afterglow","tags":["warm"]}. Import it by digest with kind direction instead of supplying art. Use environment with a node ID to copy a specific arrangement. A direction transfers palette and quality, leaving the new arrangement and explicit shot settings to the recipient. Graph/1 adds direction and optional walk journey [startSeconds,arrivalSeconds,distance]. New packs request direction-v1 or journey-v1 when used. Old scenes use their previous defaults.

## Lens effects

Add lens to art for optional effects on 3D worlds. Without it, frames are drawn exactly as before.

```json
{"art":{"look":"twilight","lens":"film"}}
```

| Preset | Effects |
| --- | --- |
| clean | Supersampled edges |
| soft | clean, plus light bloom and vignette |
| film | soft, plus depth of field, grain and a mild grade |

Or give the values yourself, for example {"bloom":0.4,"focus":0.7,"smooth":true}. bloom, focus, vignette and grain are 0..1, saturation 0..2, contrast 0.5..1.5, warmth -1..1, and smooth is true or false. A preset is stored as explicit values, so a saved scene keeps its look. In a graph scene written by hand, set graph.direction.lens.

Focus keeps the camera target sharp and blurs nearer and farther geometry. Lower it for flat graphic scenes where every object should read. The effects apply to each 3D layer, not to 2D layers or text. Grain follows scene time and no frame depends on an earlier one. smooth draws the world at twice the size, so one pixel line3 strokes look fainter.

Preview, export and render all draw the same effects. Frames with film took about 1.7 to 3 times as long as without on one Windows laptop with integrated graphics. art also selects a look, haze and lighting, so adding art to a scene that had none changes more than the lens. Workshop has no lens control yet. New packs that use a lens request the lens capability, and earlier releases cannot open them.

## Movement and review

Use act on a single unscaled studio actor or a compatible character piece on level ground. Start, arrive, react and reach are global seconds. Use look for a world-space point, mood curious, calm or startled, and hand L or R. The planner ramps speed and fits complete strides to the distance. The actor ID prefixes cue, response and touch bindings so props can respond. The gesture is authored around the available arm length. Check placement visually. No object collision solver, grip physics or curved walking path is implied.

Camera shot options are establishing, medium, close, shoulder, track and reveal. Use third left, center or right with a focus ID. Target is an offset. Override azimuth, elevation, distance, push or sweep. Set story.captions.mode to compact, veil or panel and optionally window to a normalized interval. A cut remains editable through revise. Perspective projections can miss sleeve or silhouette overlaps. Critic tests the head joint where available, approximates occlusion of watched anchors against boxes and simple solids, and can suggest a local opacity edit for named blockers. Uniform background contrast is only estimated where the backing is known. Inspect repeated-solids and dense-frame hints manually, especially with intentionally modular structures.

## Clients, media and examples

Use schema topic art in a long-lived SDK, MCP or HTTP session. Submit op draft with id and story. Correct an invalid response with another draft using base and edits such as [{"path":["story","beats",0,"seconds"],"value":3}]. Only existing fields may be edited. Submit commit with a valid base. Each session holds eight drafts with up to six correction rounds per branch and 48 edits per request. Commit revalidates and checks slot choices. It requires the host direct grant. The stateless CLI continues to use plan and direct.

Run npm run demo:art to produce the four local studies and timings, or node tests/art.mjs --stills. The Windows helper tools/measure-novel.ps1 accepts -Suite art. For an optional soundtrack run node tools/art-score.mjs output/art-ID/mira.mp4 examples/beacon.score.json sound.mp4. Events specify at and length in 30 fps frames. Types air, pad and chime use deterministic local synthesis. Set pitch in Hz, gain, pan, fadeIn and fadeOut. Type clip references a host-provided alias via --wav ALIAS FILE for canonical PCM WAV, 48 kHz mono or stereo, 16 bit. Use trusted local files only. Audio is mastered separately and excluded from scene archives. No automatic narration or beat detection. Keep the score and authorized audio grants alongside production data.

The session comparison script tests/economy.mjs accepts an operator-supplied synthetic Phase 6 recording. No recording or private host data is bundled.
