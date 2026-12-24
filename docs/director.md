# Direct a short production

The version 1 request dispatcher extends the same intent compiler and project renderer. The local runtime accepts structured beats and literal captions. It has no prose interpreter. Use Node 22.24 or 24 and the binaries in [setup](standalone.md). Work in a fresh directory.

Save this request as study.json and run `node tools/visual.mjs studio study.json`.

```json
{"version":1,"op":"plan","id":"study","story":{
  "shared":{"subjects":[{"id":"orb","kind":"shape","shape":"sphere","props":{"color":"#ffcc55"}}]},
  "script":["Approach","Orbit"],
  "beats":[{"seconds":2,"camera":{"distance":7,"push":2},"watch":["orb"]},
           {"seconds":2,"camera":{"distance":5,"sweep":1},"watch":["orb"]}]}}
```

Change plan to direct to save. The returned cut identifies one immutable timeline in this project. The public SDK uses `const run=createRuntime({project:'studio'})` and `await run(request)` with createRuntime from taranoxa-local-scenes. For a portable project, save just the returned timeline, export each shot ref as a ScenePack, import them in another project and run `node tools/project.mjs replay render timeline.json replay.mp4`. Cut history stays in the original project.

## Authoring

- Begin with `{"version":1,"op":"schema"}`. Request topic director, intent, components, actions or graph when needed. Use [intent](intent.md) for material, character, geometry and motion controls.
- The shared intent fixes cast, world, palette, seed, lighting and motion. Each beat can add subjects, replace the camera, override named nodes, require capabilities, or supply a line instead of a script. Use local normalized u for camera moves and global seconds t for continuous action. An optional reset restarts t for that shot. An overlap in frames starts the next shot early. The previous shot must have enough solo frames.
- Limits include 32 beats, whole seconds from 1 through 10 per beat, 1800 output frames, 1800000 node frames, 4 MiB of scene descriptions and a 64 MiB asset estimate. Lower the first three production cost ceilings with story.budget fields frames, nodeFrames and bytes. Frame validation runs before saving. An interrupted save may leave unused library revisions.
- Rank with `{"version":1,"op":"rank","criteria":{"kind":"character","query":"fox","style":["amber"],"requires":["walk","skinning"],"limit":1}}`. The first 60 candidates of that kind in a granted catalog are considered. Terms match whole words, style is a preference. Space, reachable capabilities, numeric control ranges, license allowlist, excluded digests and asset counts constrain matches. The budget field limits summary bytes. License strings are metadata.
- A slot binds a selected digest to a piece alias for all beats. Specify an explicit fallback subject to allow generation when no candidate matches. A fallback cannot infer values for a missing component. Pin explicit imports for exact replay across library changes. Use new story choices to recast, and a shot revision for local edits.
- Graph/1 gains optional nonnegative integer startFrame for the production clock. Packs with this extension request clock-v1. Old packs retain local time. Unaware readers should reject unknown required capabilities.

## Review and edit

Use diagnose with a ref or a cut and zero-based shot plus optional watch of up to twelve node IDs. Technical graph errors are separate from up to 33 sampled frames of review hints. Projected anchors approximate framing. Text widths, overlap, lighting power, large steps and density are heuristics. Check silhouettes, contact, typography, transitions, occlusion and intent by eye. Plan and direct also compare watched screen positions across edit points.

```json
{"version":1,"op":"revise","cut":"replace-with-digest","shot":0,"dryRun":true,"patch":{"nodes":{"caption":{"size":28}}}}
```

Inspect affected range, unchanged frame upper bound and hints. Remove dryRun to save a child. Use rollback with the child cut to select its parent. Pass the selected cut explicitly to each job. Timing is locked and each branch has a five-edit depth limit. A cache hit still requires decoding, encoding and quality checks. The host may set cacheMiB from 16 to 2048 in renderProject. Default 512. Budget additional disk space for outputs.

## External client exercise

Use a fresh synthetic directory. Run `node tests/prepare-live.mjs lab`. Register a stdio server with command node, arguments consisting of absolute paths to tests/live-host.mjs and lab. Keep client approval enabled and send only [the creative brief](../tests/live-brief.txt) to an authorized client. The fixture logs requests, control responses and artifact sizes to lab/calls.jsonl. Keep this log private. Inspect the client's image event, issues, child references, render status, video and promotion digest. A request trace alone cannot establish that a model looked at an image.

For routine use launch `node tools/agent-server.mjs mcp studio`. For a job submit a cut, revision ref or timeline, mode preview with frame or mode render. Poll job with its ticket. Use picture for an MCP preview, artifact with successive offsets for binary retrieval, or cancel while running. No external client is required for local tests. For manual chat, share the synthetic brief, the schema response and only the relevant summaries, ask for a single JSON request per step and review before executing locally. Never send directories, passwords or tokens.

## Reproduction and evaluation

- `npm run demo:director` makes the six-shot beacon film, revision, warm replay, alternate ending and packs. Run `node tests/reframe.mjs output/director-ID` once on that result to lift the light clear of the face in two shots. Allow several minutes and about 2 GiB of free space.
- `npm run test:context` uses the in-process MCP dispatcher and real session jobs. A full graph, a recalled actor and a patch must match at 60 bone poses and one rendered PNG. Transcripts include discovery, search where used, validation or adaptation, diagnostic responses, submission and polls. Poll counts vary. Setup, verification reads and binary images are excluded. To estimate tokens optionally apply tiktoken o200k_base to the complete UTF-8 text of each A.json, B.json and C.json. Provider usage is separate.
- `npm run test:heldout` replays already revealed tasks. Its frozen flag checks the original implementation, which predates subsequent changes. Use `node tools/freeze.mjs next.json` before requesting fresh briefs from an independent evaluator. Preserve that tree, fixtures, lockfile and environment. Verify with `node tools/freeze.mjs verify next.json`. Supply new JSON fixtures only. Record retries and interventions, compare empty and populated results, grade both criteria by human review and retain failures. Never count a rerun on known tasks as a fresh blind score.
