# TARANOXA Community Workbench

TARANOXA is a local-first, programmable animation and video workbench for educators, independent creators and developers. Build a procedural 2D diagram or 3D scene, arrange it into a short film, and render it on your own machine. Keep the source editable so a collaborator can revise a label, reuse a shot or render a new cut.

**Version 0.4.0-alpha.10** · [Apache-2.0](LICENSE) · [Panduan Bahasa Indonesia](docs/mulai.md)

[![Windows and Linux CI](https://github.com/ARN023/taranoxa/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ARN023/taranoxa/actions/workflows/ci.yml?query=branch%3Amain)

![The Workshop with the Meridian procedural scene, storyboard, timeline and inspector](docs/workbench-demo.jpg)

See the [release page](https://github.com/ARN023/taranoxa/releases/tag/v0.4.0-alpha.10) for a two-second silent render of Meridian.

## Try an editable scene

Install **Node.js 24 with npm** and use a desktop Chrome, Edge or Chromium with WebGL 2. To render MP4, put FFmpeg with libx264 and FFprobe on PATH. See the [setup guide](docs/workbench.md#setup) for executable overrides.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

On Windows you can also double-click **Start TARANOXA.cmd**. Keep the terminal running while you work and stop it with Ctrl+C when finished.

The launcher opens the [studio](docs/studio.md), where a few sentences become an editable vertical video. For the walkthrough below, choose **Studio klasik** at the top right.

1. Open **The Workshop** and choose **Meridian**. The [example source](examples/meridian.json) is included.
2. Play the two-second scene. Change a setting in **Inspector**, then choose **Save version** to keep the edit as a new revision.
3. Choose **Render**, set **Generated audio** to **silent**, and select **Start render**. When **Queue** shows **done**, choose **Save MP4**. A default Meridian render is 1280 × 720 at 30 fps.
4. To keep an editable copy, choose **Export → ScenePack** and import the pack in another local Workbench project.

After installation, this workflow runs offline. The guided film interface is in Indonesian. For a longer offline example, choose **Coba contoh 12 detik**, pick an art direction and select **Mulai film**. See the [guided film walkthrough](docs/film.md).

If Workbench shows **Setup required**, open it to see which tool is missing. If you cannot finish the Meridian walkthrough, [share what happened](https://github.com/ARN023/taranoxa/issues/new?template=idea.md) with your OS and the step where you stopped. The bundled example is enough to report a problem.

## Why this project exists

A rendered clip is hard to revise once it is separated from the scene that produced it. TARANOXA makes scenes inspectable as JSON and editable in a browser workbench. A developer can review a scene change in Git, an educator can adapt a diagram for another lesson, and a creator can revise part of a film and reuse its assets. The editor, local library and render pipeline share that scene model.

| [Meridian](examples/meridian.json) | [The keeper](examples/sentinel.json) | [Angular speed](examples/wind.json) |
| --- | --- | --- |
| ![Parametric sculpture](docs/gallery/meridian.jpg) | ![Character performance](docs/gallery/sentinel.jpg) | ![Two mechanisms](docs/gallery/wind.jpg) |
| [Solar system](examples/graph/solar.json) | [Double helix](examples/graph/helix.json) | [Tidal](examples/intent.json) |
| ![Orbital study](docs/gallery/solar.jpg) | ![Stylized geometry](docs/gallery/helix.jpg) | ![Motion design](docs/gallery/intent.jpg) |

## Workflows

- **Edit and render.** Use the storyboard, timeline and inspector to arrange clips, revise a shot and render MP4. The local revision library keeps earlier scene versions available. [Workbench guide](docs/workbench.md)
- **Build with code.** Use the CLI or runtime dispatcher with procedural 2D scenes, 3D scene graphs, reusable components and recipes. [Runtime API](docs/intent.md) · [Scene graphs](docs/graph.md) · [Recipes](docs/recipes.md)
- **Reuse scenes.** Use ScenePack to move supported editable scenes between local projects. [ScenePack format and limits](docs/scenepack.md)
- **Bring your own assistant.** Copy a prompt, review the response and import structured JSON. Advanced users can attach an authorized provider or connect the read-only MCP profile to a selected project. [Optional chat and MCP](docs/workbench.md#manual-bridge-and-optional-chat)

### CLI quick check

```sh
node tools/scene.mjs validate examples/triangle.scene.json
node tools/scene.mjs preview examples/triangle.scene.json triangle.png
node tools/scene.mjs render examples/triangle.scene.json triangle.mp4
```

The validator runs with Node.js. The preview and render use the installed browser, and MP4 encoding uses FFmpeg. Use fresh output filenames.

## Development and maintenance

Run `npm run audit:alpha` and `npm test` from the checkout. The [CI workflow](.github/workflows/ci.yml) declares Windows and Linux jobs. Report setup friction or a reproducible scene issue through GitHub. Contributions are welcome for example scenes, documentation, accessibility, and import and render regressions.

- [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security reporting](SECURITY.md)
- [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)

This alpha is intended for one trusted desktop user per local library. The inspector supports a subset of scene controls, and preview playback can pause between scenes. Review imported data and keep the service on your own machine. See the [security policy](SECURITY.md) for runtime and import boundaries.

## License and assets

Original TARANOXA source, documentation and samples are licensed under [Apache-2.0](LICENSE). See [asset provenance](docs/ASSETS.md) and [third-party notices](THIRD_PARTY_NOTICES.md) for the included fixtures, fonts and dependency terms.
