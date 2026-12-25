# MakeHuman body data

`src/realm/bodies.bin` holds data from MakeHuman, released under CC0 1.0 Universal in September 2020.

- Source: https://github.com/makehumancommunity/makehuman, folder `makehuman/data`
- Files used: `3dobjs/base.obj`, `rigs/default.mhskel`, `rigs/default_weights.mhw`, the 22 shapes in `targets/macrodetails` that `src/realm/people.js` and `src/realm/look.js` name, and the 17 face shapes in `targets/expression/units/asian` that it lists
- License text: [CC0.md](CC0.md), copied from `LICENSE.ASSETS.md`, SHA-256 `f6089cba01cb570a24712b41ab8a586ccd3cc5ef53dc266ca50b95c288956d2c`
- Changes: rounded to a thirtieth of a millimetre and packed by `tools/realm-data.mjs`. Bones inside the head and unused parts were left out
- Packed file SHA-256: `63a94e9dce37bc16538c2a877227c76265441b91600449daa02002f3b3203b0c`

No MakeHuman program code is used or included. Clothes, hair, places, materials and movement are TARANOXA's own.
