# ScenePack and persistent scene memory

[Recipe v1](recipes.md) adds an optional graph.recipes dictionary and the recipe-v1 manifest requirement. The validated construction rules travel alongside the lowered runtime nodes. Promotion is explicit in each receiving project.

The [component workflow](intent.md) adds optional graph.credits records to graph/1 and declares credits-v1 on those packs. A record carries origin and digest as 64-character lowercase hexadecimal hashes plus kind, author and license strings. Up to 32 records are accepted. They participate in the graph hash. Older packs keep their original encoding. The local pieces index is created on first promotion and is never embedded as a database. Use extract to make a standalone scene containing only the selected dependencies and a small preview harness. Retain the returned spec to promote the imported revision in another library. Always review the extracted graph before distribution.

The newer [graph/1 profile](graph.md) supports compositional scenes and up to four PNG or model resources. This page retains the original procedural contract.

This page describes `procedural/1`. For the separate `png-card/1` profile with one embedded PNG, project timelines and output caching, see [Phase 4](phase4.md).

**Local evaluation only.** This profile exchanges one editable procedural `gear-pair` or `triangle-angles` scene at a time. The triangle uses `triangle-angles@1` and the [triangle parameter contract](standalone.md). Older readers reject that kind. Gear packs keep their original representation. A .tscene contains no code, voice, image, project configuration or video. Use Node 24.18.0 as tested, with the dependencies from the current package-lock. The ZIP libraries are required for library commands. See [setup and rendering prerequisites](scene.md). The library uses Node's built-in SQLite. No provider credentials, model, Python or external database are required.

## Reuse an animation in a second project

Run this PowerShell example from the application root. It creates fresh project directories each time. Run the commands sequentially and stop if a command fails. All CLI path arguments are operator-controlled. Relative paths resolve from the shell's working directory.

```powershell
$demo = Join-Path 'output' ('library-' + [guid]::NewGuid().ToString('N'))
$a = Join-Path $demo 'A'
$b = Join-Path $demo 'B'
node tools/scene.mjs library $a add speed examples/gears.scene.json
node tools/scene.mjs library $a review speed examples/gears.review.json
node tools/scene.mjs library $a search education antique approved
node tools/scene.mjs library $a render speed "$a/original.mp4"
node tools/scene.mjs library $a export speed "$demo/speed.tscene"

$original = node tools/scene.mjs library $b import "$demo/speed.tscene" | ConvertFrom-Json
node tools/scene.mjs library $b render $original.ref "$b/imported.mp4"
$variant = node tools/scene.mjs library $b adapt $original.ref examples/reduction.patch.json | ConvertFrom-Json
node tools/scene.mjs library $b preview $variant.ref "$b/variant.png"
node tools/scene.mjs library $b render $variant.ref "$b/variant.mp4"
node tools/scene.mjs library $b export $variant.ref "$demo/reduction.tscene"
node tools/scene.mjs library $b checkout $variant.ref "$b/variant.json"
node tools/scene.mjs library $b search
node tools/scene.mjs library $b history $original.ref
node tools/scene.mjs library $b stats
```

A and B can be on different filesystems. Only the .tscene file needs to travel. The receiver must have the matching runtime installed. A successful import returns a full `ref`. Store that value for subsequent edits. A short ID such as `speed` resolves only while exactly one revision exists for that ID. If a search returns several, select the full reference. The sample patch applies only to the bundled original.

For a new edit, use `library PROJECT context REF`. Copy the `context.example` object, leave its version and base unchanged, edit only `set`, then pass the saved JSON to `adapt`. No chat is necessary. A stale base, unknown parameter or no-op fails. Each distinct child carries the previous revision's fingerprint. The parent remains addressable. A child may be imported on its own. Its `parentAvailable` becomes true when the corresponding revision arrives in that library.

## CLI and SDK

Use `node tools/scene.mjs library PROJECT COMMAND ...` or `npm run scene -- library PROJECT COMMAND ...`. The direct Node command prints JSON on stdout, or an error on stderr with nonzero exit. New artifact paths must have an existing parent directory. Existing outputs are never overwritten.

| Command | Result |
| --- | --- |
| `add ID FILE.json` | Validate and store a scene. IDs start with a lowercase ASCII letter, followed by lowercase letters, digits or hyphens, 48 characters total. |
| `export REF NEW.tscene` / `import FILE.tscene` | Write a portable pack or validate it before opening the target project. Repeating an import returns inserted=false without duplicating history or replacing reviews. |
| `get REF` / `checkout REF NEW.json` | Verify the stored hashes and return the record or save an editable scene JSON. |
| `context REF` / `adapt REF PATCH.json` | Obtain editable ranges or fork an immutable revision using the [patch contract](scene.md). |
| `review REF METADATA.json` | Update local description (240 characters), tags (up to 12 lowercase ASCII slugs, 32 characters each) or human review (pending, approved, rejected). See [example](../examples/gears.review.json). |
| `search [TEXT [TONE [REVIEW [OFFSET]]]]` | Literal substring of ID, kind, tone, tags or description with optional exact filters. SQLite lower() folds ASCII. Returns up to 50, approved first and rejected last, newest first within a group. No automatic reuse. |
| `history REF` / `stats` | Last 100 recorded events, newest first in UTC, or project counts. Successful add/import, review, adaptation, export, preview, interactive output and render create events. Reads do not. |
| `preview REF NEW.png` / `render REF NEW.mp4` / `interactive REF NEW.html` | Use the same renderer as standalone JSON. Audit metadata is kept locally. |

```js
import {SceneLibrary} from './src/scene/library.js';
import {readJSON} from './src/scene/files.js';

const original = await SceneLibrary.importPack('project-B', 'speed.tscene');
const lib = new SceneLibrary('project-B');
try {
  const variant = lib.adapt(original.ref, await readJSON('examples/reduction.patch.json'));
  console.log(lib.search('gear-pair', {tone: 'xray'}));
  await lib.render(variant.ref, 'project-B/variant.mp4');
  await lib.exportPack(variant.ref, 'project-B/reduction.tscene');
} finally {
  lib.close();
}
```

For a new project use `new SceneLibrary(path, {create:true})` and `lib.add(id, scene)`. Low-level APIs in `src/scene/pack.js` provide asynchronous encodePack(id, scene), decodePack(buffer), writePack(path, id, scene), and readPack(path). Only trusted local callers choose paths. Never let an AI response supply filesystem arguments.

## Wire format procedural/1

Archive ceiling 65,536 bytes. Exactly two ASCII file names, `manifest.json` (≤16,384 bytes) and `scene.json` (≤8,192 bytes). Each entry is a regular, unencrypted ZIP STORE file. Only the UTF-8 name flag may be set. Local and central entries must agree and appear in the same contiguous order. No ZIP64, data descriptors, extra fields, comments, links, executable files, attachments, hidden entries or path components. Use the exporter rather than a desktop compression utility.

Each document is canonical UTF-8 with no BOM, compact JSON in the field order produced by the SDK and one final LF. Reconstructing and comparing bytes rejects duplicate keys, unexpected properties, alternate ordering and whitespace. Edit a checked-out JSON and export a fresh pack. The revision hash uses the existing normalized scene without that LF. The scene byte checksum includes it. The following object shows the manifest field order for the example, formatted for reading.

```json
{
  "formatVersion": 1,
  "profile": "procedural/1",
  "sceneId": "speed",
  "kind": "gear-pair",
  "implementation": "gear-pair@1",
  "requires": ["canvas2d"],
  "revision": "3b5bca8431b34e65ec602a2a3c5c1d3a6e41788c3ff64c7b990061097709c425",
  "parent": null,
  "sceneSha256": "0a2b6c2919e4ae9916fd3600f17a291bdda2f30f7d162dee05425b48a91b20f5",
  "provenance": {"creator": null, "project": null},
  "license": "NOASSERTION",
  "distribution": "local-only"
}
```

An ID is a shareable label. Choose one that reveals no private information. Parent is either null or the full parent revision. The two fixed null provenance values intentionally withhold local identity. A pack cannot grant rights, mark itself approved, add dependencies or request downloads. This profile offers local exchange only. There is no publishing command. CRC and SHA-256 verify internal consistency. They do not authenticate an author or prevent deliberate repackaging. The implementation identifier is a compatibility version, not a full lock on browser, codec, platform or font versions.

The importer uses [yauzl](https://github.com/thejoshwolfe/yauzl) to enumerate entries and inspect local headers, with [yazl](https://github.com/thejoshwolfe/yazl) for output. Both direct packages and their two added transitive dependencies are MIT-labelled. Since STORE is mandatory, the importer validates bounded slices in memory and never inflates or extracts an entry. Invalid packs cannot create a project. This trades compression for a small validation surface on two short JSON documents.

## Local storage and recovery

Each project owns a private `.taranoxa.sqlite` database. A visual body is stored once per project, keyed by the SHA-256 of its normalized scene without parent. A revision is addressed by scene ID plus the full scene fingerprint including its parent. Equal visual bodies under different IDs or different parents share storage. Imports are transactional. Tags, reviews and event history stay with the project. An imported revision starts pending. Approval is a human decision, not a technical quality guarantee.

Close all writers before copying the database for a local backup. Use packs for interchange. A pack backup omits reviews and usage. If an integrity or schema error occurs, preserve the database and import known-good packs into a fresh directory. Do not accept raw SQLite files as portable input. Project directories, the runtime and executables must be trusted. Output creation and the follow-up history entry are separate operations, so check whether an output already exists after an interrupted export.

## Verification

Run `npm test` and `npm run check`. For a local integration test run `npm run test:scenepack`. It creates a new directory below output, runs each command in a fresh process, renders three silent MP4s, compares every decoded frame, checks SQLite integrity, restores a missing parent in C and writes report.json after all checks pass. The report includes versions, lock digest, process timings, file sizes, hashes and checks. Evidence is intentionally local.

Unimplemented in this profile are embedded assets, multi-shot projects, a global cross-project index, render caching, distribution permissions, signatures and cross-platform pixel guarantees.
