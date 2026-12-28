# Third-party notices

The source release pins npm packages in `package-lock.json`. Installed package notices are preserved under `notices/`. Run `npm run audit:alpha` after `npm ci` to compare installed versions, license declarations and notice digests.

| Dependency | Declared license | Notice directory |
| --- | --- | --- |
| cannon-es 0.20.0 (authoring solver) | MIT | [cannon-es](notices/cannon-es/LICENSE) |
| Three.js | MIT | [three](notices/three/) |
| esbuild and optional platform packages | MIT | [esbuild](notices/esbuild/) |
| playwright-core | Apache-2.0 | [playwright-core](notices/playwright-core/) |
| yauzl | MIT | [yauzl](notices/yauzl/) |
| yazl | MIT | [yazl](notices/yazl/) |
| buffer-crc32 | MIT | [buffer-crc32](notices/buffer-crc32/) |
| pend | MIT | [pend](notices/pend/) |

Only the installed platform is checked against local manifests. Node, Chromium, FFmpeg and FFprobe are operator-provided. Review each build's license, codec options and notices before any bundling or redistribution. Separately review embedded code in exported HTML and generated examples. This inventory grants no rights to the project or sample assets.


## Package boundaries

No node_modules, browser builds, codecs or generated player bundles are shipped in this tree. The standalone module imports Three.js and its add-ons from the pinned package. Graph HTML exports include a bundled player with the Three.js MIT notice under Third-party license. The Workbench serves a transient bundle locally. Review any embedded helpers and notices separately before distributing derived players. The [Playwright notice](notices/playwright-core/NOTICE) and [bundled dependency notices](notices/playwright-core/ThirdPartyNotices.txt) accompany its license. Platform-specific esbuild packages are selected on installation. Only installed variants receive a local check.

Keep [Node.js and its notices](https://github.com/nodejs/node/blob/main/LICENSE), [Chromium](https://chromium.googlesource.com/chromium/src/+/main/LICENSE), [FFmpeg and FFprobe](https://www.ffmpeg.org/legal.html) external. Check the exact FFmpeg build and libx264 configuration before any binary distribution. The [project license](LICENSE) covers the original project materials described in [the asset record](docs/ASSETS.md).

## Body data in the realm style

The people of Negeri Kabut are mixed from the open body shapes, skeleton and skin weights of [MakeHuman](https://github.com/makehumancommunity/makehuman), released under CC0 1.0. The data is packed in `src/realm/bodies.bin`. No MakeHuman program code is included. See [the source record](notices/makehuman/SOURCE.md) and [CC0](notices/makehuman/CC0.md).

## Typography in Community Workbench

The following Latin WOFF2 files were copied unmodified from the indicated Fontsource packages. Each runs locally under SIL Open Font License 1.1. Both the package notice and the upstream OFL text are retained. [Source versions, integrity, license hashes and upstream links](docs/fonts.json) are tracked independently from npm runtime dependencies. No external font requests are made.

| Face | Package | Purpose | Notices |
| --- | --- | --- | --- |
| Cormorant Garamond 700 | @fontsource/cormorant-garamond 5.3.1 | Editorial titles | [Copyright and OFL](notices/cormorant-garamond/OFL.txt) |
| Caveat 600 | @fontsource/caveat 5.3.1 | Handwritten captions | [Copyright and OFL](notices/caveat/OFL.txt) |
| IBM Plex Mono 500 | @fontsource/ibm-plex-mono 5.3.2 | Shot numbers, typewritten labels | [Copyright and OFL](notices/ibm-plex-mono/OFL.txt) |
| Source Sans 3 500 | @fontsource/source-sans-3 5.3.2 | Control labels and reading | [Adobe copyright and OFL](notices/source-sans-3/OFL.txt) |
| Space Grotesk variable | @fontsource-variable/space-grotesk 5.3.1 | Studio headings and timecodes | [Copyright and OFL](notices/space-grotesk/LICENSE) |
| Plus Jakarta Sans variable | @fontsource-variable/plus-jakarta-sans 5.3.1 | Studio text and controls | [Copyright and OFL](notices/plus-jakarta-sans/LICENSE) |

Source Sans 3's package LICENSE has a generic attribution. The accompanying upstream OFL.txt identifies Adobe and the reserved name. The font files retain their SIL OFL 1.1 terms.
