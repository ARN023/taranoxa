# Raka

The studio reads `src/realm/raka.glb` locally. It needs no generator, remote
textures or Blender installation. The fixed outfit is skinned to the same
skeleton as the body. The studio thumbnail is a close-up of this model.

## Sources

The [Ara CLI](https://github.com/olatunde85/3d-gen) version 0.34.0 produced
the character from [raka.json](raka.json) using the Getaway Driver preset
with custom proportions, hair, clothing, colors and accessories. Ara credits
CC0 MakeHuman character data and the CMU Graphics Lab Motion Capture Database.
The motion data used in this project was obtained from
[mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/). The database was created with
funding from NSF EIA-0196217. The clips were supplied through Ara.

## Rebuilding the model

Copy `raka.json` and `pack.mjs` to an empty working folder. In that folder run

```sh
npm init -y
npm install --ignore-scripts ara3d@0.34.0 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1
npx ara3d export --params raka.json --animations walk,idle,run --formats glb --out actor --detail high
node pack.mjs actor/Raka.glb raka.glb
```

The generator fetches its character data on first use. The packer compacts
the vertex buffers, separates clothing from facial morphs, keeps 20 facial
controls for the studio and softens fabric normals. Inspect the new GLB
before replacing the bundled model. Run `npm test` and `npm run test:realm`
from the project root. A change in scale or stride may require adjusting
the camera and the distances in `src/realm/raka.js`.

## Bundled SHA-256 hashes

| File | SHA-256 |
| --- | --- |
| `src/realm/raka.glb` | `e1b693c75385bbb98fac9a1cf52e0172a57ba8dfe99a573d3222ddaefed3499b` |
| `workbench/press/realm/raka.jpg` | `d5ad323a32f2542437105d90f8207b0dece42edc7fcd9f9298fae9daa3270f54` |
