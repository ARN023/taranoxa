# Community Workbench

For complete illustrated films see [guided production](film.md) or [the Indonesian walkthrough](mulai.md). The following manual workflows live in The Workshop.

## Setup

Use a desktop browser and a writable source folder. Windows users can double-click **Start TARANOXA.cmd** with [Node.js 24 and npm](https://nodejs.org/) installed. On Linux install Node and npm, FFmpeg, a Chromium browser and xdg-open. Run `npm ci --ignore-scripts --no-audit --no-fund` once in the package, then `npm start`. Windows opens a new Chrome or Edge window when installed in a standard location. Otherwise it tries the rendering browser or system handler. Linux uses xdg-open. Keep the console open. Press Enter in an interactive launch terminal to reopen the browser, or stop with Ctrl+C and restart.

The setup panel checks installed tools on startup. Install [FFmpeg](https://ffmpeg.org/download.html) with libx264 and FFprobe, and a browser with WebGL 2. Put their executables on PATH or set TARANOXA_FFMPEG, TARANOXA_FFPROBE and TARANOXA_CHROMIUM to full executable paths before launch. Browser discovery checks the Playwright location and common Chrome, Edge or Chromium locations. The setup panel checks browser presence. Actual WebGL support requires a successful preview and render. If installation was interrupted, run the npm ci command in a fresh source copy. The application needs no global npm package.

## A first render in Studio klasik

![The Workshop with the Meridian procedural scene, storyboard, timeline and inspector](workbench-demo.jpg)

1. Click **Studio klasik** at the top right of the studio. Open **The Workshop** and choose **Meridian**. The [example source](../examples/meridian.json) is included.
2. Play the two-second scene. Change a setting in **Inspector**, then choose **Save version** to keep the edit as a new revision.
3. Choose **Render**, set **Generated audio** to **silent**, and select **Start render**. When **Queue** shows **done**, choose **Save MP4**. A default Meridian render is 1280 × 720 at 30 fps.
4. To keep an editable copy, choose **Export → ScenePack** and import the pack in another local Workbench project.

If Workbench shows **Setup required**, open it to see which tool is missing.

## The Workshop journal and storyboard

Save the concept under Story notes. In the Inspector use Scene, Objects (when present) and Notes. Filter controls by name. Save notes stores a shot title, narrative purpose and production annotations separately from the scene. Duplicates can have independent notes. Drag a photograph to the intended position in the sideboard, All shots or timeline. Use Alt + Left or Right on a focused shot, or the board's movement buttons. The smaller layout moves navigation into Tools. The UI honors reduced motion. Fonts, drawings, paper and annotations do not enter the output player or canvas.

Stop earlier builds before changing versions. Existing projects acquire an empty journal automatically. The new workbench.sqlite table follows project revisions. The application ignores notes from a different cut to avoid mismatching a photograph if an older client changes the timeline. Use a single server and version per project store. Back up the entire closed library before downgrading.

## Editing

Choose The Workshop on the concept page, then open an example for a new project. The three storyboard cards start with the first beat. Use Add scene for the next shot or bring in a .tscene. The browser starts at the midpoint. Restart and play, drag the scrubber or use Play all across clips. Switching scenes can introduce loading pauses. The movie uses the runtime clock.

Use Inspector to search an object or property. Edit a field and leave it to preview. Save version replaces the selected timeline reference and keeps the previous revision in Scene library. Reset discards pending changes. The inspector exposes a bounded subset of numeric and text fields, colors and material properties. Expressions and animated channels can override static values. Use Recipes & parts to promote an eligible recipe or named part and build a fresh shot. PNG import creates a card. Bring embedded models via a reviewed ScenePack.

The library lists up to 60 recent matches across Workbench projects. Search filters those results locally. Use Edit tags to label a revision. Each project has an independent scene library. Copy the entire Taranoxa Workbench folder under your user home while the server is stopped for a local backup.

## Rendering

Use Render for MP4, Export for a single editable ScenePack or supported HTML player. Draft defaults to 360p at 15 fps, Balanced and Film to 720p at 30 fps. A generated sound bed is optional and heard in the encoded movie. Watch Queue for drawing progress, cache hits, final conversion, low-contrast counts, cancellation and retry. Frame reuse depends on revision, frame and cache availability. Low contrast can be intentional. Source frames are checked before conversion. Jobs end with this process. Completed files persist in each project's Exports folder. Runtime cache files and exports may grow on disk.

## Manual bridge and optional chat

Use Chat bridge without credentials. Copy instructions, add a brief in an external app and request a single JSON object. Import the response through Open JSON or paste it and Validate & preview. Use fresh instructions from the selected clip to request a revision. A new version-1 intent or scene appends a shot. A patch must target the current revision. Importing a valid reply updates the project. Try sample reply uses a fixed offline example. Never paste JavaScript, API keys or Markdown fences.

Integrated AI uses a single non-streaming chat-completions request, sent only when you click Send displayed prompt. Edit the prompt to add your task and enter your installed model's name. The default endpoint is [Ollama's compatibility interface](https://docs.ollama.com/api/openai-compatibility) at http://127.0.0.1:11434/v1/chat/completions. No model is bundled. Use a trusted local endpoint or explicitly set TARANOXA_CHAT_URL to an authorized HTTPS chat-completions URL before launch. Do not include query parameters or credentials in the URL. A host credential manager may inject TARANOXA_CHAT_KEY into the service process for that launch. The app has no stored account or built-in key vault. Avoid shell history, files, browser storage and permanent environment settings for provider keys. The endpoint operator can see the prompt, including any revision context. External requests may cost money.

[OpenAI](https://platform.openai.com/docs/api-reference/chat/create), [Gemini](https://ai.google.dev/gemini-api/docs/openai) and [Anthropic](https://platform.claude.com/docs/en/api/openai-sdk) document related interfaces. This build expects choices[0].message.content as plain text. Only the local mock transport was tested with Workbench. No live compatibility or billing behavior has been verified. Use manual interchange if your provider requires a different protocol.

## Developers

Open Developer inside a project. Copy MCP configuration into a trusted client's mcpServers section, keeping the generated absolute paths private. The generated command runs workbench/mcp.mjs with that project's directory. After restarting the client, ask for version 1, op schema and then op search. Reopen Developer to check recent session presence. It uses a local heartbeat after the stdio handshake, which can lag a disconnect by 12 seconds. It cannot see account or model status. The limited profile allows schema, capabilities, search, inspect, rank, components, validate and diagnose. It cannot import, generate, render or export. Use the separately configured [runtime API](intent.md) for trusted write operations. Keep local HTTP bearer secrets separate from provider credentials. See [security](../SECURITY.md).
