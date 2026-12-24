# Visual intent and agent API v1

Every call is one JSON object with version 1 and an op. In a clean directory, run `node tools/visual.mjs studio examples/intent.json`. Replace the second argument with any request file. Use `--library archive DIR` to grant another local library, `--asset FILE` for an approved PNG or model, `--pack incoming FILE` for an import, and `--out DIR` for artifacts. Use new artifact names. JSON cannot grant paths. The special request word capabilities returns the full original API.

```js
import {createRuntime} from './src/graph/runtime.js';
const run = createRuntime({project:'studio'});
const ask = (op,args={}) => run({version:1,op,...args});
const {example} = await ask('schema');
const {schema} = await ask('schema',{topic:'intent'});
const check = await ask('validate',{intent:example.intent});
if (!check.valid) throw Error(JSON.stringify(check.issues));
const scene = await run(example);
const {ref} = scene;
const spec = {kind:'geometry',name:'bead ring',select:{id:'beads'},tags:['orbit']};
const part = await ask('promote',{ref,spec});
const newScene = await ask('compose',{id:'twin',intent:{
  imports:[{as:'band',kind:'geometry',digest:part.digest}],
  subjects:[{id:'a1',kind:'piece',from:'band',at:[-2,0,0],scale:.65},
    {id:'a2',kind:'piece',from:'band',relative:{to:'a1',offset:[4,0,0]},scale:.65}]
}});
```

## Discovery and authoring

Request `{"version":1,"op":"schema"}` first. Then supply topic actions, intent, components, repair, graph or character. Compact schema pages describe options and examples. Runtime validation remains authoritative. The author supplies structured decisions. There is no natural language interpreter or remote model in the compiler.

- generate accepts id and one of intent, character or [scene](graph.md). The existing createCompiler accepts a graph directly. Its intent method lowers a structured plan, then uses the same validated graph path. Trusted primitive extensions are supplied as host functions at construction, never loaded from JSON. Run only host code you trust. A registered callback is not sandboxed.
- compose takes id and intent. Imports resolve by exact digest or unique kind and text query. The receipt records resolved hashes. Pin them for reproducibility. Strategy names identify the requested workflow, not a creative originality score.
- reuse retrieves a stored revision or first matching scene. adapt takes ref and a versioned [patch](scenepack.md) bound to its hash, optionally including nodes keyed by id. extend takes id, pinned ref and intent. It appends to the first world or creates one, adds foreground planes and preserves the original as parent. Supply a target layer explicitly through low-level editing if the first world is unsuitable.
- validate takes intent or scene, plus optional pinned ref for intent extensions. It checks every frame and returns valid, base and usage or issues. repair takes id, the same input including any ref, the returned base, and 1–16 edits. For example `[{"path":["subjects",0,"shape"],"value":"sphere"}]`. Replacement or addition of a named field is permitted. Array indices must exist. The base binds to the serialized input in its original key order. Repair requires an explicit edit, then validates again. It does not guess missing content.
- search and inspect return scenes. components supports library, query, kind, digest and offset. promote requires a pinned source and spec. extract takes digest, optional library and destination id. It saves a stand-alone projection and returns a spec for optional re-promotion after transfer. Use export with ref and name, then import with pack set to the operator-granted alias. Passing a pack never auto-promotes it.
- preview, render, interactive and export take ref and a new name in the direct SDK or CLI. Preview accepts a zero-based frame. The session transports use submit for preview and rendering.

## Spatial and temporal model

Each subject has a unique id, kind and optional space. Use explicit 2d for pixel layers and 3d for Y-up worlds. Use shape with a native shape and props, raw with nodes, or group with children. land samples a height field. actor produces a walk rig. Set travel true to advance along heading. For an inclined path use the same grade and heading as the terrain, set road wide enough for the feet and place the actor on that plane. The slope solver assumes an infinite planar grade. Arbitrary changing terrain is outside this model.

Use at for a local vector, relative for a previous sibling and optional offset, layout for repeated instances, actions for transforms, and window for normalized fade gates. These gates do not retime local clocks. Camera focus tracks a named world subject. Camera target is a local offset from that anchor. An explicit graph camera bypasses the automatic rig. sky is a vertical gradient. Graph materials, motion and bindings retain their native format. Intent controls use [initial,min,max,step]. Final overrides address named nodes. More precise edits can be made by inspecting the compiled graph.

A promoted component can select a named graph component with name and space, a layer with optional index, or a placed node by id. Camera and lighting use layer. Motion behaviors and named materials or textures use name. A path captures local position expressions. Attach it to a subject via drive set to the import alias. A behavior exposes namespaced motion values such as bounce_track. A clip selects a model node with clipTime and travels with that model. Skeleton extraction strips attachments and surface assignments. Reusable node groups load through piece. IDs, controls, bindings, motion and materials are prefixed by placement ID or import alias. Extracting a nested node preserves local coordinates. Ancestor transforms, parent repeat indices and the original random stream are not reconstructed. Repeat and procedural randomness follow the host graph.

The opt-in SQLite index references immutable revisions. Changing source review to rejected blocks new resolutions. Existing independent snapshots remain playable. Credits store author and license assertions with source and component digests. Default NOASSERTION confers no rights. Hashes describe integrity only. The host must review content, including tokens in text, before sharing.

## Agent transports

Run `node tools/agent-server.mjs mcp PROJECT` for the limited [MCP stdio transport](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports). It supports the [initialization lifecycle](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle), ping, and [tools/list and tools/call](https://modelcontextprotocol.io/specification/2025-06-18/server/tools) with the single taranoxa tool. Send the runtime request as arguments. This implementation targets revision 2025-06-18. It is not a conformance certification.

For HTTP set TARANOXA_LOCAL_TOKEN in the server environment to 32 random bytes encoded as hex. Do not paste it in chat. Start `node tools/agent-server.mjs http PROJECT`. POST JSON with Content-Type application/json and Bearer authentication at the printed loopback URL. Browser Origin headers are denied. Both modes accept optional --library and --pack grants. Use an isolated, trusted project. Anyone with access to this session can read and mutate granted project content. No multi-tenant isolation, TLS service, uploads or public interface is provided.

Call submit with mode preview and frame, or mode render, plus either a pinned ref or a [timeline](phase4.md). Poll job with ticket, call cancel with ticket to abort, and fetch artifact with ticket and optional byte offset. Decode each base64 chunk independently and continue at next until null. Export and interactive also return tickets. One active job, 64 tickets per session, 160 KiB per request, 48 KiB per artifact chunk, ten-minute job deadline. Shutdown loses tickets but completed files remain local. The persistent SDK entry point is createSession from src/graph/session.js. Restrict allowed operations via allow. File grants and callbacks are host privileges.

## Owner-run live chat check

Use a fresh project with synthetic data only. Request the summary and the intent page via CLI. Give an external model those two responses and this brief.

> Return only JSON for version 1, op generate and id sundial. Build a slowly rotating ring of 18 warm markers around a cool central object. Add an editable speed control, a heading label and a gently moving camera. Use no assets, scripts, networking or undeclared capabilities. If impossible, state the missing capability.

Save the untouched reply locally. Run validate on the returned intent. If invalid, give the model only its input and the bounded issues plus repair schema and ask for a repair request. Keep both attempts. Run the accepted request and export an interactive preview. Then use the existing manual [External Chat Bridge](scenepack.md) to request one tempo change. Record model, date, attempts, request bytes, validation issues, actual image and reviewer notes. Never send project files, secrets or private library listings. A locally authored fixture is not evidence of a live model test.
