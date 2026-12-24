# Contributing to TARANOXA

Open a GitHub issue for a reproducible bug or a workflow you want to improve. Include your OS and tool versions and the smallest example that shows the problem. For a pull request, explain the user-facing change, list the checks you ran and add screenshots for visual changes. Use sample material you are authorized to contribute under the [project license](LICENSE), with provenance and attribution where applicable.


## Local checks

Fork and clone the repository, then create a branch for your change. Install the pinned dependencies with `npm ci --ignore-scripts --no-audit --no-fund`. Follow the [setup guide](docs/workbench.md). Keep personal projects, machine paths, generated files and credentials out of issues and patches.

Run `npm run audit:alpha`, `npm test` and `npm run test:agent`. For editing or rendering changes run `npm run test:workbench` and the relevant test:graph, test:motion, test:scenepack, test:canvas and test:project scripts. Report OS and tool versions, offline behavior and any missing coverage. Review screenshots for subject visibility and errors. Keep third-party notices byte-identical. Include provenance for any new fixture and explain changes to the media hashes.

See the [code of conduct](CODE_OF_CONDUCT.md) and [private reporting procedure](SECURITY.md).
