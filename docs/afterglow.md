# Native film output and performance controls

The guided review page contains **Resolusi video** and **Penutup film**. HD remains the default. Both sizes preserve the project ratio and the 30 fps frame clock.

| Layout | HD | Full HD |
|---|---|---|
| Portrait | 720 × 1280 | 1080 × 1920 |
| Landscape | 1280 × 720 | 1920 × 1080 |
| Square | 720 × 720 | 1080 × 1080 |

The graph is drawn at the requested size. The original centered 1280 × 720 coordinate system stays in place for captions. The 3D camera uses the output aspect. The frame cache includes the surface dimensions. A change of size requires drawing new frames. The browser preview is a composition reference. During rendering, close unused applications and keep room for the 768 MiB frame cache plus intermediate files. The Advanced Workshop and legacy non-graph scenes retain their previous presets.

## Endings

Open a completed self-contained film. Choose **Penutup film** and **Simpan shot terakhir** to download the final shot as a single-shot .tarfilm. On another completed film, choose **Tambahkan ke salinan**. Supply a one-shot archive of the same aspect. Workbench validates the combined film using the regular import path and opens a new independent production. The original remains available. The new copy does not inherit local revision history, provider settings or external narration. Select audio again. Up to 300 seconds, 160 shots and 12 MiB total apply. The ending is appended at a cut. Design the previous shot's fade separately. No private branding or recorded music is included in this distribution.

## Actor and material controls

Set person.sculpted to true for a shaped face with a moving jaw, lips, cheeks and layered fringe. Pitch ranges from -0.45 to 0.45 radians. Positive values lift the gaze. The person.gesture setting drives delayed arm and wrist motion. The actor.orbit option places a human on a level circle around the actor's placement with the torso facing toward its center. Start is an angle in radians. Use a stride no greater than 0.48. Orbit does not combine with travel, act, layout, heading overrides, a grade or a custom path.

```json
{"id":"observer","kind":"actor","person":{"sculpted":true,"expression":"thoughtful","pitch":0.1},"orbit":{"radius":2.5,"start":0.2}}
```

For a star field, put a single node of type nebula and a six-digit color in the intent backdrop. The graph seed determines the cloud pattern. New procedural texture types include dermis, filament, crater and oceanic. Only two high-resolution atlases are allowed per graph. They are synthetic illustrations. They have no surveyed positions, verified geography, live atmosphere or scientifically accurate lighting. Graphs cannot supply shader programs.

New ScenePack requirements are nebula-v1, surface-light-v1 and orbit-gait-v1 when used. These graphs need Alpha.8B. Existing packed rigs keep their original joints. Rebuild a source intent to obtain the new ones. Run npm test for geometry and motion tests and npm run test:fullhd to exercise Chromium, FFmpeg and archive reuse.

