# Guided films and Visual Director

See [art direction and portable films](artistry.md) for optional profile choices, connected providers and scope limits. Open **Mulai film** from the home page. The [Indonesian guide](mulai.md) walks through the controls.

## Make a first film

- **Kisah 3D tanpa AI** stages your text with a fox, bear or hare, a mechanical model, procedural scenery and automatically selected shots. Select 12 seconds and use three short sentences. This is one local performance with a configurable cast and setting. It does not infer an arbitrary story.
- **ChatGPT, Claude, Gemini, AI lokal** use manual interchange. Write a brief, choose a duration and copy the prepared instructions. Send them in the separate application. Paste the complete reply or load a file. Only send information you are comfortable sharing. There is no automatic synchronization or included language model.
- To try the external workflow without an account, select **Atur sendiri**, enter **14** seconds, set the aspect to 16:9 and select **AI lokal**. Enter “A wind farm on a lake” and click **Mulai film**. Choose **Pilih berkas jawaban**, select [film-wind.json](../examples/film-wind.json), then **Susun film**. This is a locally authored fixture. It builds a three-bladed turbine from primitives, repeats the assembly, changes camera and switches to an animated chart with a text overlay. The data are illustrative.
- **Teks bergerak tanpa AI** preserves the classic abstract typography mode. It uses the old fixed timing and literal script.

## Production exchange v2

A UTF-8 response up to 48,000 bytes has a version, title and ordered scenes. Each scene is a bounded [Director](director.md) story. A complete six-second example follows.

```json
{"version":2,"title":"A discovery","scenes":[{
  "shared":{"art":{"look":"jade","quality":"draft"},"seed":31,"subjects":[
    {"id":"shore","kind":"landscape","options":{"grove":"canopy","trees":12,"level":0,"water":false}},
    {"id":"hero","kind":"actor","at":[-1,0,0],"options":{"species":"hare"},"act":{"to":[0,0,0],"arrive":2.5,"look":[1,1.6,0]}},
    {"id":"light","kind":"shape","shape":"sphere","at":[1,1.6,0],"tint":"accent","props":{"radius":0.2},"actions":[{"type":"float","amount":0.1}]}
  ]},
  "beats":[
    {"seconds":4,"title":"Approach","camera":{"shot":"track","focus":"hero"}},
    {"seconds":2,"title":"Discovery","line":"A new light.","camera":{"shot":"close","focus":"hero"}}
  ]
}]}
```

The film may last 1–300 whole seconds. Each scene contains 1–32 shots totalling at most 60 seconds. A shot lasts 1–10 whole seconds. The shared clock t continues between shots in a scene, unless reset is true. The local fraction u restarts with each shot. A new scene starts a new clock. Use several camera angles for a long continuous action. The whole film is limited to 32 shots per started minute. Shots use hard cuts. Film v2 has no overlap field.

The shared block takes the local [intent](intent.md) grammar with [materials and procedural assemblies](recipes.md), [characters and motion](motion.md), [art and camera settings](art.md), charts, curves, 2D layers and graph nodes. Put seconds on beats. Supply shared subjects once and add unique subjects per beat. A beat also accepts title, camera, overrides, requires, watch, reset and an optional line up to 94 characters. Alternatively supply script on the scene. Default subtitles use a crop-aware overlay. Native captions settings use the Director's 16:9 layout. The engine validates scene complexity and the compiled frames. Unsupported work is rejected.

Responses cannot grant file access, supply executable code or choose a library. To include a saved recipe or part use **Pakai koleksi** before creating an external film. Choose one promoted entry from a project. The prompt includes the selected name, type and control names, without paths or file bytes. Use an assembly for a recipe or a piece for another compatible component, with from set to chosen. The host resolves the exact digest and includes credits and dependencies in the resulting scene. Keep the original available for future builds. Do not attach a component when using the sample file.

## Revision and delivery

Send the complete remaining duration or exactly 60 seconds when more than a minute remains. Reopen a partial project to continue. Completed batches are saved. An invalid reply never replaces the current timeline. A selected revision supplies one replacement for each checked shot in order with matching durations. A whole film rewrite can change count and timing. One-step rollback exchanges the latest two complete cuts. Previous scenes remain in the library. Revision prompts include original script context and subject summaries. Private notebook annotations are excluded.

**Periksa fokus** uses the Phase 8 pixel comparison at three sample times in the current 16:9 3D shot. It estimates changed pixel coverage and tries up to two moves of an eligible static occluder. Review the suggestion before applying. Undo restores the prior cut. These measurements do not assess aesthetics.

The browser plays the visual timeline. Optional generated pad audio is added on export. Choose HD or Full HD for a native 30 fps canvas in the project ratio. Render segments are bounded to 60 seconds for 2D and 12 seconds for 3D, with a ten-minute timeout per segment and a bounded frame cache. FFmpeg joins native segments without a second video encode. Check the preview for clipping, especially with 3D cameras and text. FFprobe checks frame count, dimensions, rate and duration before publishing to the local Exports folder. A local filesystem supporting hard links is required. Restarting the server clears download tickets and the job queue. Existing files remain available via **Buka folder hasil**.

The v1 illustrated reply remains supported for compatible durations on first import. Its 17 motifs and ten-second pacing remain specific to that workflow. Continue older productions in their original mode. Never open a v2 production for editing with an earlier Workbench. Back up your closed library before downgrading.

## Verification

Run npm test for contracts, timing, grants and rollback. Run npm run test:film for classic compatibility, cancellation, batching and restart. Run npm run test:cinema for the two 3D MP4s, preview seeking, partial revision, visibility repair and rollback. Browser tests require local Chromium with WebGL 2, FFmpeg and FFprobe. They do not use AI credentials.
