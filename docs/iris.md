# AI documentaries

Use **Dokumenter AI · topik bebas** with a question in Indonesian. The editor defaults to 48 seconds and a vertical frame. Choose 12–60 seconds after selecting this mode. Check factual claims and verify what is shown before releasing a film.

## Connected or manual

For a connected session, choose **Pengaturan AI**. Configure an Ollama model or an existing supported Vikey connection and test the model list. After **Mulai film**, check the request and approve it once. An accepted reply is sent directly to the local shot planner. A refusal, unsupported model or malformed response ends that attempt. No automatic retry. Review an external provider's current rates separately. Generation is optional. The engine does not download research or send project images.

For manual interchange, copy the prepared instructions into your own external chat. Paste the complete response or import the response file and choose **Susun film**. To try this route without any provider, use the question “Bagaimana membandingkan curah hujan?” and choose 18 seconds. Import [a sample response](../examples/rainfall.json) with explicitly illustrative data. There is no live conversation sync.

## Director contract

This mode consumes a Workbench response with version 3, title, objects and shots. The exact prompt lists all accepted values. Keep the UTF-8 response under 48 KB. Objects are named 3D assemblies in a local unit frame. Shots refer to them or to host, landscape or chart. The director builds standard version 2 story data and assigns integer seconds, including a three-second signature. The runtime still validates each graph. Other guided modes retain their own contracts. Unsupported concepts may need another authoring pass.

- Provide the narrative beat and spoken line. The director prefers a wide establishing view for place, close framing for reaction and a readable hold for evidence. Omit view, size and move for automatic choices. Explicit choices win. Transition pairs preserve shot lengths. Do not assume an illustration is a simulation.
- The review flags similar framings and possible axis changes using metadata. It cannot assess retention or guarantee visibility. Review the whole sequence. For a retake select one or more original 3D shots, choose **Arahkan kamera**, inspect the cut and undo if needed. Imported films from this version carry compact framing metadata. Reframing preserves current objects, captions, action and audio. Further story-level edits to reframed shots require rewriting or the Studio.
- Archive using **Catatan sutradara**. A .tarfilm contains the graphs, speech lines and score cues. Reopen it with **Buka arsip**. The voice recording is not included. Earlier builds cannot read the new Essay provider. Existing films remain readable in this build.

## Camera and cuts

New documentary tracking shots accelerate once, cruise and decelerate once. The trajectory is stored as graph arithmetic. In an older project, **Perhalus kamera lama** appears for matching five-key camera curves. Select shots before using it to restrict the change. This recognizer matches the numeric pattern. Inspect the result and undo if an intentionally hand-authored curve happened to match.

The director can mark an incoming 3D shot for a centered dissolve. It composites 9 frames on each side of the edit, holding the adjacent endpoints outside the source ranges. At 30 fps this lasts 0.6 seconds and does not shorten speech. The storyboard identifies these shots with **baur**. The renderer keeps a direct cut across separate render segments, which are at most 12 seconds here. Other cues may use an angled sweep, a dip to dark or a direct cut. A single exported scene does not include frames from a neighbor. Open the whole film for those transitions.

For a project version 1 shot, optional `dissolve` is an integer half-width of 0–12 frames at the incoming boundary. It is incompatible with a positive overlap on either adjacent shot. Handles cannot intersect. Existing overlap still shortens a composition and retains its original behavior.

Live playback uses a smaller working canvas and limits frame skipping. It may run slower than the movie on complex scenes. Scrubbing restores the full preview. After rendering, choose **Putar hasil dengan suara** for native playback of the actual MP4. This reads the local artifact into memory. The browser must support H.264/AAC.

## Optional ElevenLabs narration

Choose **ElevenLabs** in review, then **Buat video MP4**. Check the exact text, character count and account terms. Enter a permitted Voice ID and restricted API key in the local dialog. Explicit approval submits one request when the job runs. A character count is not a price quote. Cancellation cannot reverse credits already spent. No key is saved in the archive or library. Only use this on a trusted host.

The adapter uses [Create speech with timing](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps) with eleven_multilingual_v2. It requests MP3 and aligns the original characters to spoken lines. Timing mismatch, a missing segment or audio needing more than 1.6× speed fails the job. A retry needs new approval. If no online voice is selected, use the existing optional Piper setup, a local WAV or just music. The automated adapter tests use synthetic responses. No credentials are needed for the tests.

Run npm test and node tests/eleven-audio.mjs for the local contract and MP3 alignment tests. The latter needs FFmpeg and FFprobe. No speech service is contacted by either test.

## Alpha.9C camera and editing

The optional final part field after count is a pivot in object coordinates. For example, `["box","brass",0.2,0.3,0.1,0.01,0.06,0.02,0,0,0,"spin",12,[0.2,-0.1,0]]` makes twelve marks around an offset hub. Give the same pivot to the pointer. Old lists still rotate about zero. Reopen a corrected archive or recompile an updated response to change an old pivot.

- Use set values studio, observatory, horizon or orbit for a layered backdrop without a world. The lunar and solar finishes use illustrative textures.
- For a circular match, place two different objects on consecutive shots. Their first part must be a centered, static sphere of diameter at least 0.1. Set `"match":true` on the second shot, with no world or focus on either. The editor overrides both cameras with a continuous projected magnification. Check the silhouette for protruding parts. Retaking one angle can break the match.
- **Arahkan kamera** offers automatic, off, 90, 144 and 180 degree shutter. A camera can carry integer shutter 0–180. Automatic uses 144 for studio arcs and slides. Enabled shots composite two subframe WebGL samples, keeping text at frame time. Fast movement can double an edge. Baked poses remain frame-quantized. Rendering can take longer. This is a two-sample approximation in display space.
- The local score follows a 120 BPM grid at 30 fps. Each full second is a two-beat boundary. Highlight cues start at the cut. User-supplied music is not beat tracked. Old film archives preserve cue metadata, but scoring and shader changes can alter a fresh render. Retain original masters for exact playback.

## Alpha.10 portraits and captions

In Essay mode, host shots use an original anime face. Choose "portrait":"natural" on a host shot to use the previous face. The manual 3D story mode offers Anime 3D in the Face menu. This preset uses one bob, a fixed star hair pin and adult skeleton. It ignores hair shape, glasses and beard switches. Eyes, expression and gaze are procedural. A shot using the observatory set can request "skyCue":"meteor".

Workbench renders use a bounded amplitude envelope for speaking anime hosts when built-in narration is enabled. Silence reduces mouth opening. This does not recover phonemes or words. The live preview and exported scenes use a time-based fallback. The source scene stays immutable.

New documentary captions carry a six-digit plate color on a centered text node. The browser measures glyph bounds, balances a second line if needed and draws text and background around one anchor. Existing projects preserve earlier layouts. Recompile the production response to adopt these changes.
