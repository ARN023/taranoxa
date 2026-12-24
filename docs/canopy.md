# Canopy | Local rendering in Alpha.8

Generate the [oxbow sample](../examples/oxbow.json) from the package root after installation.

```sh
node tools/visual.mjs studio examples/oxbow.json
```

The request generates a saved scene. For video production use the [guided Workbench](workbench.md). A scene request and a complete .tarfilm archive have different formats.

## Characters

An actor with person settings gets the human skeleton. The options.species choices are fox, hare and bear. These are stylized bipeds. Use travel for a walk and act for an approach on flat ground. New skeletons vary neck position, shoulder swing, calf, foot roll, step height and weight transfer. Human hands have additional finger joints. This is procedural animation with a two-segment leg solver. It has no retargeting from arbitrary imported rigs, full-body dynamics or ground detection on arbitrary meshes.

Existing baked rigs remain as authored. Recompile a source intent to get a new rig. A walk motion channel can specify proportions between 0.85 and 1.15. Its upper segment is length times proportions and the lower is the remaining distance out of twice length. The default is 1.

## Vegetation and water

Use art.world with biome forest or river. The seed controls tree and fern placement. Detail trades density for rendering cost. A small wind keeps vegetation in motion. Leave finish unset for the least expensive water. Standard finish adds a 320 square planar reflection. Cinematic uses 512. This is independent of shadow quality. The reflection is disabled near or below water level. This technique cannot model submerged refraction or currents. Ripples are visual responses to foot placement.

In a river, choose bend from 0 to 4 or supply channels. Each of up to three channels contains a full width from 0.6 to 5 and a path of 2 to 18 XZ points. Coordinates range from -22 to 22. Consecutive points must be more than 0.05 apart. Smooth paths share a distance field with the banks and vegetation. A static path can illustrate a stage in a process. It does not simulate erosion.

## Compatibility

ScenePack keeps the same container. New optional requirements include watercourse-v1, proportional-gait-v1 and gradient-alpha-v1. Read these with Alpha.8 or later. Gradient stops may include two trailing hexadecimal alpha digits. Use the old runtime to reproduce the original procedural appearance of a historical graph. An upgraded shader can change the pixels without changing the source archive.

A direct drawFrame call now covers the target canvas from a centered 1280 by 720 layout for 2D overlays. Keep titles in the center for narrow output. The Alpha.8 example used a separate master for portrait Full HD. [Alpha.8B](afterglow.md) adds native Full HD to guided films.

