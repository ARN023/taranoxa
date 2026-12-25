# MakeHuman body data

`src/realm/bodies.bin` holds data from MakeHuman, released under CC0 1.0 Universal in September 2020.

- Source: https://github.com/makehumancommunity/makehuman, folder `makehuman/data`
- Files used: `3dobjs/base.obj`, `rigs/default.mhskel`, `rigs/default_weights.mhw`, the 17 shapes in `targets/macrodetails` that `src/realm/people.js` names, and the 17 face shapes in `targets/expression/units/asian` that it lists
- License text: [CC0.md](CC0.md), copied from `LICENSE.ASSETS.md`, SHA-256 `f6089cba01cb570a24712b41ab8a586ccd3cc5ef53dc266ca50b95c288956d2c`
- Changes: rounded to a thirtieth of a millimetre and packed by `tools/realm-data.mjs`. Bones inside the head and unused parts were left out
- Packed file SHA-256: `e6688c4726cf989d10b9eaf3311fef7dd8f3eb4010e6bd7c838e6b9bdc3478d2`

No MakeHuman program code is used or included. Clothes, hair, places, materials and movement are TARANOXA's own.
