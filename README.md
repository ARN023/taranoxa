# TARANOXA

Write a few sentences and get an animated video you can still edit. TARANOXA is a local-first studio for creators, educators and developers. It casts the characters, builds the places, films each sentence in shots and adds the sound, all on your own machine.

**Version 0.4.0-alpha.10** · [Apache-2.0](LICENSE) · [Panduan Bahasa Indonesia](docs/mulai.md)

[![Windows and Linux CI](https://github.com/ARN023/taranoxa/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ARN023/taranoxa/actions/workflows/ci.yml?query=branch%3Amain)

![The studio editing a story about a five-minute change: script on the left, an old shopkeeper in the preview, the people of the clip on the right and the timeline below](docs/studio-editor.jpg)

## Make your first video

Install **Node.js 24 with npm** and use a desktop Chrome, Edge or Chromium with WebGL 2. To export MP4, put FFmpeg with libx264 and FFprobe on PATH. See the [setup guide](docs/workbench.md#setup) for executable overrides.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

On Windows you can also double-click **Start TARANOXA.cmd**. Keep the terminal running while you work and stop it with Ctrl+C when finished. The studio opens in your browser. Its interface is in Indonesian.

![The studio home screen with a story, a row of styles, three people the studio found in the story, its places and length, and story templates](docs/studio-home.jpg)

1. Type a short story, or pick one under **Template cerita**.
2. Choose a style, add characters with **+ Tambah pemeran**, and pick a ratio.
3. Click **Jadikan video**. Each sentence becomes one to three shots on a timeline.
4. Change what you like. **Klip** holds the text and the transition, **Tokoh** the cast and the place, and **Kamera** the shot. Undo is at the top.
5. Click **Ekspor MP4**, then **Mulai ekspor**. When it finishes, click **Unduh MP4**.

After installation this works offline, with no account or API key. If something stops you, [share what happened](https://github.com/ARN023/taranoxa/issues/new?template=idea.md) with your OS and the last step that worked. A built-in template is enough to report a problem.

These features are on `main` and are newer than the last tagged release. The [changelog](CHANGELOG.md) lists them.

## What the studio can do

![Six built-in stories: a galaxy, a toy classroom without gravity, a cat in the rain, a water bear in moss, a runner drawn as a comic, and a paper cut-out living room](docs/studio-styles.jpg)

- **26 styles** range from painted science documentary to stickman, comic, clay, pixel art and a block town. Five use 3D actors, including [Ara with seven reusable characters](docs/studio.md#ara-characters), a small town of cherry trees with large-eyed animated people, a modern city, a neon night and a misty fantasy town. Switch the whole story to another style at any time.
- **51 characters, 28 places and 62 story templates**, plus characters you save yourself. Twelve feelings change faces, movement, light and music.
- **32 transitions**, chosen to fit the story. Most keep the picture still, and camera moves are used sparingly.
- **Sound made on your computer**: a score, the air of each place and effects in time with the picture.
- **Your own voice.** Click **Buat dengan suara narator** and drop in a recording. The film is cut to it without a network. ElevenLabs is optional, needs your own key and asks before every paid request.
- **Vertical, square or wide**, up to 1080 × 1920, 1080 × 1080 or 1920 × 1080.

![Six frames from the built-in play Bayangan yang hilang: a girl in a beanie on a cherry lane, shocked, with a friend at a small shrine, crying in front of a bright little store, looking where he points, and her friend's answer at night](docs/studio-sakura.jpg)

The **Kota Sakura** style is drawn like a 3D animated film: light in soft steps, layered eyes, hair that swings in tufts, fine lines and painted backgrounds. After the rain the streets reflect people and lamps. Five quality levels and a slider for every part of the look are kept with the project. The style reads feelings from the words and lets people act them out: they gasp, cry, comfort each other, and really walk from one place to another. These frames come from a built-in template too. [How people move and react](docs/studio.md#how-people-move-and-react).

![Six frames from the built-in play Setengah kilo telur: a traveler with a lantern in a bamboo wood, a mother in batik, a guard with a spear at the town gate, a market street, an old man with a batik cap, and a basket of eggs at a bamboo stall](docs/studio-kabut.jpg)

The **Negeri Kabut** style plays a script with human actors in batik, robes and leather armour, in bamboo woods, markets and stone gates: `Ibu: Beli telur!` puts Ibu on screen and moves her lips. A script works the same way in every style. These frames come from a built-in template. [How to write a play](docs/studio.md#negeri-kabut).
The [studio guide](docs/studio.md) explains every panel.

## Scenes are data

A rendered clip is hard to revise once it is separated from the scene that produced it. Every TARANOXA scene is JSON you can read, validate and change. A developer can review a scene change in Git, an educator can adapt a diagram for another lesson, and a creator can reuse a shot in the next film.

| [Meridian](examples/meridian.json) | [The keeper](examples/sentinel.json) | [Angular speed](examples/wind.json) |
| --- | --- | --- |
| ![Parametric sculpture](docs/gallery/meridian.jpg) | ![Character performance](docs/gallery/sentinel.jpg) | ![Two mechanisms](docs/gallery/wind.jpg) |
| [Solar system](examples/graph/solar.json) | [Double helix](examples/graph/helix.json) | [Tidal](examples/intent.json) |
| ![Orbital study](docs/gallery/solar.jpg) | ![Stylized geometry](docs/gallery/helix.jpg) | ![Motion design](docs/gallery/intent.jpg) |

- **Build with code.** Use the CLI or runtime dispatcher with procedural 2D scenes, 3D scene graphs, reusable components and recipes. [Runtime API](docs/intent.md) · [Scene graphs](docs/graph.md) · [Recipes](docs/recipes.md)
- **Use Studio klasik.** The earlier Workshop is one click away at the top right of the studio. It has the storyboard, the inspector for every scene setting, guided films and ScenePack export. [Workbench guide](docs/workbench.md) · [Guided films](docs/film.md)
- **Reuse scenes.** Move supported editable scenes between local projects with ScenePack. [Format and limits](docs/scenepack.md)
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
