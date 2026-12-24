# Living worlds and physical motion

Workbench uses a living environment with the local Stage for cinematic directions above Light. A request for richer scenery increases cover and wind within fixed limits. The [two-scene Studio example](../examples/living-film.json) is a 10 second, 16:9 Director v2 reply tested through the guided workflow. It is a local contract test. No external model was called.

## Try it locally

From an installed checkout with Node 24, each command below submits a structured request to the same engine used by the SDK and local adapters.

```sh
node tools/visual.mjs output/field examples/meadow.json
node tools/visual.mjs output/field examples/playground.json
node tools/visual.mjs output/field examples/portrait.json
node --test tests/living.test.mjs
```

Use schema topics art and intent for supported keys. The three example files include cameras, palettes and bounded shots. Use the film example above with the production bridge.

## Art direction

Supply a 3D subject and an art object like this one.

```json
{"world":{"biome":"forest","seed":31,"light":"morning","weather":"mist","wind":1.2,"direction":0.3,"detail":0.8,"level":0,"clearance":0.65},"quality":"draft","finish":"standard"}
```

- The path runs along X at Z zero. Aim towards negative Z. Keep the main action within about eight units of the origin. Choose either a landscape subject or a world. Set clearance to the half width of a dry corridor, up to 6 units. It keeps larger vegetation away from the path. It cannot guarantee visibility or flatten water.
- Choose meadow, forest, river, snow or dunes. Weather accepts clear, mist, rain or snow. Wind ranges from 0 to 2, direction uses radians, detail runs from 0 to 1, level from -4 to 4. Use integer seeds from 0 to 65535. The river surface is about 0.205 above level in the center.
- Select morning, noon, golden, cloud, night or studio. Light also works as art.light without scenery. Authored light nodes take precedence. Draft omits finish and sets quality to draft. Set finish to standard or cinematic for a probe and filtered shadows. Exposure ranges from 0.4 to 2 with a finish. Cinematic increases terrain sampling, leaf density and shadow resolution. The older quality flag remains available independently.
- Ground uses multiscale procedural noise, slope-weighted projections, normals and roughness. Fixed local shaders bend curved leaf fans and grass. Trunks use tapered segments, roots, joints and bark. Seeded weather uses bounded point buffers. Static scatter is cached across frames. Two recent world draws can reuse resources. See [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html) and [standard materials](https://threejs.org/docs/pages/MeshStandardMaterial.html).
- Shadow maps follow the camera target, with 1024 or 1536 pixels per side. Reflections use a shared prefiltered studio probe. Water combines surface displacement, changing normals, grazing highlights and animated ripples. The first rig root or baked body drives a grass and water proximity field. These effects are illustrative. There is no fluid coupling, persistent footprint, automatic tree collision, real-time mirror, glass refraction or volumetric light pass.
- Set person.sculpted to true for a lofted face surface. Eye movement, hair, cuffs, fingers and lip contours use existing graph geometry. Expressions, gaze and speech envelopes are stylized. There is no automatic full-body contact solve or arbitrary terrain IK. Imported rigs retain the existing restricted glTF support.

## Simulation and storage

Use one top-level subject of kind simulation. Its options specify 1–18 boxes or spheres, up to 8 connections and up to 32 timed impulses. The [example](../examples/playground.json) uses full box extents, radius, at, velocity, friction, mass and bounce. XYZ turns use radians. Omitted mass is static, positive mass dynamic. For a constant-velocity platform supply kinematic true and zero mass. A hinge uses a shared local axis and two local pivots pa and pb. Lock preserves relative placement. Spring accepts length, stiffness and damping. The impulse field force is a momentum impulse with an optional world-axis offset from the center.

The MIT cannon-es solver fits the synchronous compiler without a separate WASM initialization step such as that in [Rapier's JavaScript integration](https://rapier.rs/docs/user_guides/javascript/getting_started_js/). It uses 120 Hz fixed steps, twelve solver iterations, sleeping and stable input order. Authoring stores absolute positions and quaternions at 30 Hz with repeated poses elided. The player uses binary search, holding the last pose. Director beats use the global clock unless reset. Allow enough simulation time for later beats. The limits are 20 seconds, 2600 changed samples and 128 KiB per graph. Build slopes and platforms as explicit static boxes. Very small or fast objects may tunnel. The solver does not handle biome heightfields, buoyancy, automatic character contact or cross-machine bitwise determinism.

The graph stores an inert simulation recipe alongside the baked transforms. Playback uses the poses. Regenerate from the recipe to change the movement. Promote kind simulation or direction with select {} and explicit provenance. Import under an alias and use a simulation subject with from set to that alias instead of options. For direction omit conflicting art. Fragments can also preserve baked groups. ScenePack v1 declares world-v1, simulation-v1 and baked-motion-v1 when needed. New readers retain earlier packs. Older readers may reject scenes using the new fields.

Technical validation rejects conflicting or unbounded instructions. Review hints include landscape bounds, still vegetation and draft grounding. Examine rendered frames for occlusion and continuity. The heuristics cannot infer artistic quality. Follow the [security guidance](../SECURITY.md) when handling external files.
