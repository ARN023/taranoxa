# Construction and visibility in 0.4.0-alpha.6

Start with a clean standalone installation. Run `node tools/visual.mjs studio examples/wind.json` for a timed comparison of two instruments. Use `npm run demo:construction` for MP4s, contact sheets, revisions and packs in a fresh output directory. The test needs local Chromium, FFmpeg and FFprobe. Use PowerShell 7 with `./tools/measure-novel.ps1 -Suite construction` to sample the process tree on Windows. `npm run test:authoring` exercises the MCP dispatcher with four scripted clients and checks the preview and movie hashes. Timings include polling. No inference or model downloads are required.

The SDK exports createCompiler, createRuntime and createSession from the compiler, root and session entry points respectively. Across CLI, SDK, MCP and HTTP, request `{"version":1,"op":"schema","topic":"recipes"}`. A minimal complete request is

```json
{"version":1,"op":"generate","id":"stack","intent":{
  "art":{"look":"jade"},
  "recipes":{"tower":{"version":1,"params":{"tiers":[3,1,10]},"parts":[
    {"key":"foot","drum":[1.3,0.3,1.2],"paint":"stone"},
    {"on":["foot","top"],"row":["y","tiers",0.45],"box":[1.5,0.38,1.5],"paint":"accent"}
  ]}},
  "subjects":[{"kind":"assembly","id":"west","from":"tower"},
              {"kind":"assembly","id":"east","from":"tower","values":{"tiers":5}}],
  "stage":{"order":["west","east"],"gap":0.65,"floor":0,"view":"inspect"}
}}
```

## Recipe v1

A dictionary of 1 to 12 named rules travels in graph.recipes. Each rule uses version 1, optional params and nonempty parts. Names start with an ASCII letter, allow letters, digits and underscores, and stop at 32 characters. Avoid reserved object keys and id. Parameters are compile-time [default,min,max] numbers. Change assembly.values and compile again to change geometry. Live graph controls remain available on enclosing transforms. The baked graph remains authoritative for playback and node edits. A recipe alone does not store a subsequent patch, camera, whole source intent or the values used by each instance. Keep the authored JSON for full re-editing.

* A scalar is a bounded number, parameter name or binary prefix formula using +, -, * or /. Formula depth is at most six. No functions, arbitrary expressions, IO, scripts, imported assets or recursive references.
* Each part has one of box [width,height,depth], ball radius, drum [radius,height,optional topRadius], hoop [radius,tube] or nested parts. Drums follow Y. Hoops lie in XY. Optional paint accepts a palette role or hex RGB. Optional metal and matte map to metalness and roughness in [0,1]. Boolean glow sets emissive color.
* Use key and on [earlierSiblingKey,face] to center or join bounding boxes. Faces are top, bottom, left, right, front, back or center. Add displacement with at [x,y,z]. turn uses XYZ radians and spin [axis,radiansPerSecond] follows production time. row [axis,count,step] is centered. radial [count,radius] faces outward about local Y. A joint around a whole array belongs on its parent.
* Up to 16 parameters, 96 declared parts, 6 list levels, 64 copies per operation and 768 expanded nodes per assembly. Final graph depth, expression, geometry and byte limits still apply. Validate the selected parameter combination before promotion. A numeric range cannot encode all integer, size or coupled constraints.
* Stage an ordered list of at most 32 static root assemblies. The compiler grounds each object, reserves the swept bounds of spins, separates along X, centers depth and estimates a view from the union. Use still, reveal or inspect. A manual camera replaces this estimate. Use individual placements instead for moving subjects. Overrides can invalidate clearances. Bounds are conservative, especially for radial groups. Terrain collision, lighting, glass, mechanical dynamics and absolute framing are not solved by this planner.

## Promotion, retrieval and exchange

Pass the returned pinned ref to `promote` with `spec: {kind:"recipe",name:"Modular tower",select:{name:"tower"},author:"...",license:"..."}`. An explicit promotion writes a versioned digest under the existing SQLite component mechanism. Rank with `criteria:{kind:"recipe",query:"tower",values:{tiers:4},requires:["box"]}`. Only compatible candidates return parameter ranges. Cost is an expanded construction estimate. Search covers a bounded recent subset. In a new intent use `imports:[{as:"kit",kind:"recipe",digest:"..."}]` and assembly.from equal to kit. Director slots also accept recipe criteria. Pass a library alias only if the host granted it. Pin the digest for production.

The ScenePack graph/1 manifest adds recipe-v1 only when graph.recipes is present. Old packs remain readable. Earlier consumers may reject the new requirement. Export a whole scene or use extract with a pinned digest to generate an isolated preview scene, then export it. On import, promote using the returned spec, or select name part on an isolated recipe. Recipe imports retain originating credit, digest and license. Material roles are resolved in the receiving palette. Library membership, private reviews and grants do not travel.

## A bounded correction

Call `{"version":1,"op":"refine","cut":"...","shot":0,"subject":"hero","dryRun":true}`. Use a named root. The optional obstacle argument pins a different root. Otherwise a graph ray hint can identify one. Three samples near 10%, 50% and 90% compare the actual draw and a counterfactual draw with subject opacity zero. Every second pixel on each axis contributes. Coverage measures max absolute RGB difference of at least 16. Signal averages this thresholded difference divided by 255 across all sampled pixels. Border counts cover six pixels at each edge. Other statistics track luma, horizontal edges and extreme values.

For an eligible simple prop the runtime tries at most two X displacements. Require a 15% signal gain plus 0.0005 and 0.002 additional coverage. Individual frames have limits for lost signal, coverage, added border and clipping. With dryRun omitted, the first accepted change becomes a child cut using revise. Failure leaves the original cut. Rollback selects its parent. Render with submit on the returned cut. The normal frame cache can reuse unchanged shots. No automatic promotion occurs.

This visual proxy can include shadows, alpha, effects and indirect changes. It can miss thin geometry, a brief event or a new conflict elsewhere. Inspect the complete shot. It cannot score storytelling or artistic quality. Use diagnose for other hints. The synchronous refine operation occupies a session render slot and is not a cancellable render job. Grant it only to trusted clients and put a process deadline around automated services.
