# Ara cast

The studio loads rigged GLBs on demand from `src/realm/`. Each has embedded textures, a skeleton, face controls and three motion clips (Idle, Walk and Run). It works offline and needs no Blender installation. Each JPEG in `workbench/press/realm/` is a portrait from its matching rig. The roster in `src/realm/roster.js` maps the permanent asset IDs to names, costumes, eye heights and locations.

| ID | Wardrobe | Default setting |
| --- | --- | --- |
| raka | Field jacket, shirt and jeans | Container yard at dusk |
| naya | Double-breasted suit and loafers | Morning café |
| bimo | Football jersey, shorts and socks, age 12 | Park with a goal |
| dimas | Relaxed button-down, baggy denim, headphones and sunglasses | Street market at dusk |
| jati | Maroon hoodie with lined hood, laces and pocket | Rooftop at night |
| surya | Worn overcoat and shirt | Residential lane at dusk |
| dita | Athletic tee, denim and sneakers | Morning promenade |

![Seven full-body walk previews](Koleksi-Ara.jpg)

## City scenes

![The six new locations in the renderer](Kota.jpg)

In the studio, open the actor panel and choose **Tempat**. The script reader also recognises *pasar malam*, *tepi sungai*, *halte bus*, *lapangan basket*, *depo peti kemas* and *pelataran rusun*. Time, weather, palette and building seed are independent. The new locations can be mixed with any member of the cast.

In the Ara style, **Warga latar** is available on the six new sets, streets, alleys, parks, stations, shopping arcades and sakura lanes. **Otomatis** uses the place and time for Ara scenes. **Sepi** turns off pedestrians, **Sedikit** adds four, and **Ramai** fills the walking paths and gathering spots. Other styles keep their own backgrounds and crowd behavior. Saved settings use the optional field `scenery.crowd` with values `off`, `light` or `busy`. Omit it to use automatic mode.

A single background mesh has 1,968 triangles per person including optional accessories. The vertex shader selects hairstyles, garment cuts, shoulder bags, glasses and hand props. Clothes, facial details, skin tone and build vary independently. Vendors and buyers face each other across counters. People in transit can wait, use a phone, carry shopping or hold a drink. These figures are intended for medium and wide shots. Use a named Ara actor in the foreground.

The location seed and absolute animation time determine the crowd. Background people share a mesh and a gait shader. A second batch draws soft foot shadows. They use no additional GLBs or shadow passes. The viewer only assembles the current location and caches up to three sets. The three full-detail actor slots stay available for close shots and dialogue. Background figures follow predefined lanes and have no dialogue, navigation or collision solver.

Run `node tools/ara/benchmark.mjs` from the repository root to compare an empty and a busy night market. The benchmark alternates the same 18 time codes at 832 × 468 after warm-up and reports median draw calls and milliseconds per exported PNG frame. Pass a new, empty directory as an argument to save both views. Timing includes readback, PNG encoding and transfer to Node. Results depend on the device.

## Sources

[Ara CLI](https://github.com/olatunde85/3d-gen) 0.34.0 generated the base characters from the matching JSON files here. Raka uses the Getaway Driver preset. The other six use explicit parameters. Additional clothing geometry, the jersey and hoodie prints and fitting adjustments are in `wardrobe.mjs`. Ara credits CC0 MakeHuman data and the CMU Graphics Lab Motion Capture Database. The motion data used in this project was obtained from [mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/) through Ara. The database was created with funding from NSF EIA-0196217. Use these clips with the character and avoid reselling motion capture data separately.

## Build or customize a character

Copy the JSON recipe, `wardrobe.mjs` and `pack.mjs` to a separate working directory. The following example builds Dimas.

```sh
npm init -y
npm install --ignore-scripts ara3d@0.34.0 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 three@0.187.0 sharp@0.35.6
npx ara3d export --params dimas.json --animations walk,idle,run --formats glb --out actor --detail high
node pack.mjs actor/dimas.glb dimas.glb
```

Use the name in the recipe for the raw file, including the capital R in `actor/Raka.glb`. The first export downloads the generator's data. The packer separates facial morphs from clothing, keeps 20 controls, compacts the vertex buffers and attaches the extra garments in bind space. The custom fit and lettering depend on the source mesh. Check the fit again after changing body proportions.

To add a new character, give it a unique lowercase ID, add the packed GLB, portrait and recipe, then register its entry in the roster. Use the bind pose eye height in metres. Check the close shot, walking and running in the editor and use `npm test` and `npm run test:realm` for regression testing. Imported files continue to use the normal model validator.

## Integrity

[SHA256SUMS](SHA256SUMS) lists the bundled models and portraits relative to the project root.
