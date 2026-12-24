# Visual evaluation

After a full run, execute `node tests/review-novel.mjs OUTPUT` with the directory printed by the benchmark. It writes review.png and decoded.json, comparing first, middle and last frames and checking decoded hashes. Inter-frame compression can change decoded pixels outside a re-drawn shot. To verify the edit against a full encode use `node tools/project.mjs OUTPUT/linked render OUTPUT/edited.json OUTPUT/full-edit.mp4 --full` and compare its digest with edited.mp4.

Run npm run benchmark for eight structured briefs twice. Add -- --stills for quick visual review without video encoding. On Windows, run ./tools/measure-novel.ps1 instead of the npm command to include process-tree memory estimates. It starts a single benchmark, writes per-stage timings and samples Windows process metadata approximately every 350 ms plus collection time. The peak sampled working set sums the benchmark process and descendants, including browser and encoder. Shared pages can be counted more than once, short spikes can be missed and GPU memory is not separately measured. Private commit is a separate metric.

Each empty case starts in its own new library. Each populated case starts in a new destination with a separate explicitly populated archive. Local inputs are in tests/briefs.mjs. They were authored after the initial operator set, then reviewed and adjusted for composition. They are a fixed regression set, not a blind independent study. Do not tune a renderer to a case. For a fresh holdout, have another reviewer supply unseen goals after freezing the compiler, record the first attempt and retain failed results.

The harness writes JSON inputs, portable packs, frame references, two contact sheets, a standalone phase-control HTML, videos and benchmark.json. It verifies capability presence and all-frame validation, pack import, decoded video stream and contrast, slider change and reset, cache hits, identical warm output and a changed one-shot edit. Each video is an eight-shot timeline of 510 frames at 30 fps, without audio. Time includes project compilation, browser start, frame retrieval or drawing, encoding, decode checks and hashing. New projects start with an empty frame cache. The warm run launches a new browser with an existing frame cache. No claim is made about a cold OS cache.

| Task | Reviewer check |
| --- | --- |
| Coastal log | Beacon beam scans the water. Check horizon, edge clipping and label contrast. |
| Harmonic knot | Two frequencies interlace. Check phase continuity throughout the cycle. |
| Membrane | Crests propagate and gold samples follow the edge. Check wireframe shimmer. |
| Rainfall | Twelve illustrative totals rise from a common baseline. August peaks at 78. |
| Conifer valley | Trees and rolling terrain create depth under the camera sweep. Inspect intersections. |
| Uphill walk | Courier advances with planted feet and a visible trail. Compare the memory version with a pennant. |
| Meridian | Rotating rings fit inside a fixed compass. Check readability and depth ordering. |
| Wave interference | Slider changes the sum while preserving the first trace. Compare near zero and pi. |

The populated cases deliberately reuse small details such as particles, lighting, a tree and a textured pennant. They do not all exhibit large visual differences. The separate gallery demo combines four independent sources as main subjects. It is an integration demonstration, excluded from the eight-brief score.

For each reference compare the first, middle and last frames and watch at normal speed. Record 1–5 or unassessed separately for intent match, composition, camera, lighting, legibility, motion naturalness, consistency, editable controls and diversity across the set. Record timecodes for defects. No automatic aesthetic ratings are assigned. The examples use simplified surfaces, analytic motion, stylized lighting and a shared title treatment. There is no occlusion-aware camera planner or automatic typography repair.
