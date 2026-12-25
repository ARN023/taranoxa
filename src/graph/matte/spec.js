// Matte plates: subjects painted per pixel with height, light and depth. A scene picks a
// plate and its numbers. The painting itself is trusted source, never scene data.
// Fields are numbers or expressions, listed with their default and allowed range.
const f = (value, lo, hi) => ({value, lo, hi});
const common = {x: f(640, -4000, 4000), y: f(360, -4000, 4000), z: f(0, -20, 60), size: f(200, 1, 4000), rz: f(0, -100, 100), opacity: f(1, 0, 1), blur: f(0, 0, 60), seed: f(1, 0, 999)};
export const shared = Object.keys(common);
const plate = (about, fields, colors, more = {}) => ({about, fields: {...common, ...(more.full ? {size: f(360, 1, 4000)} : {}), ...fields}, colors, ...more});

export const plates = {
  cosmos: plate('Deep space: lit nebula, dark dust, a band of the Milky Way and stars of many temperatures', {density: f(.5, 0, 2), dust: f(.5, 0, 2), band: f(0, 0, 2), stars: f(1, 0, 3), drift: f(.01, -1, 1), scale: f(1, .2, 6)},
    {color: '#050913', accent: '#2c6a9a', warm: '#c98a55', glow: '#7fb6d8'}, {full: true}),
  galaxy: plate('A spiral disc with depth: old stars, young arms, dust that absorbs light, nebulae and a bulge', {tilt: f(1, -1.55, 1.55), spin: f(0, -1000, 1000), arms: f(2, 1, 6), wind: f(3.1, .5, 9), dust: f(1, 0, 3), density: f(1, 0, 3), core: f(1, 0, 4), bar: f(.35, 0, 1)},
    {color: '#ffd9a6', accent: '#8fbcff', warm: '#ffb066', glow: '#ff6f8e'}, {reach: 1.25}),
  star: plate('A star with granulation, spots, limb darkening, prominences and a streaming corona', {spin: f(0, -1000, 1000), activity: f(.5, 0, 1), corona: f(1, 0, 3), heat: f(.35, 0, 1), grain: f(1, 0, 2)},
    {color: '#ff9a2e', accent: '#ffd98a'}, {reach: 3}),
  planet: plate('A lit globe with terrain, clouds, an atmosphere and optional rings', {spin: f(0, -1000, 1000), tilt: f(.41, -1.6, 1.6), sun: f(.6, -7, 7), rise: f(.25, -1.6, 1.6), clouds: f(.55, 0, 1), air: f(1, 0, 3), ring: f(0, 0, 1), lights: f(1, 0, 2), lean: f(.42, -1.5, 1.5)},
    {color: '#c9a06a', accent: '#8a5a3a', warm: '#ffe6c0', glow: '#6fb6ff'}, {reach: 2.5, kinds: ['earth', 'moon', 'mars', 'gas', 'ice', 'molten']}),
  hole: plate('A black hole that bends the light of its own disc', {tilt: f(.16, -1.5, 1.5), spin: f(0, -1000, 1000), density: f(1, 0, 3)}, {color: '#ffb066', accent: '#fff1d6'}, {reach: 3.4}),
  rock: plate('A tumbling rock or comet with cratered relief', {stretch: f(1, .5, 6), spin: f(0, -1000, 1000), pitch: f(.3, -7, 7), sun: f(-.7, -7, 7), rough: f(1, 0, 2), ice: f(0, 0, 1), tail: f(0, 0, 2), lean: f(.5, -7, 7)},
    {color: '#6b5a4c', accent: '#8fd0e8'}, {reach: 5}),
  bear: plate('A water bear with folds, claws and translucent skin, able to dry into a tun', {yaw: f(.5, -7, 7), pitch: f(.2, -1.6, 1.6), dry: f(0, 0, 1), walk: f(0, -1000, 1000), bend: f(0, -1, 1), sun: f(-.6, -7, 7), wet: f(.6, 0, 1), clear: f(.4, 0, 1), floor: f(0, 0, 1)},
    {color: '#d2b387', accent: '#7c5a36', glow: '#7fd4c4'}, {reach: 1.5}),
  cell: plate('A living cell: membrane, organelles, nucleus and a mesh of protective protein', {guard: f(0, 0, 1), wobble: f(1, 0, 3), detail: f(1, 0, 1)}, {color: '#2f7f78', accent: '#d9c98a', warm: '#e8a05a', glow: '#9fe8d0'}, {reach: 1.35}),
  drop: plate('A water drop that bends what lies behind it', {bend: f(.75, 0, 1.5), sun: f(-.7, -7, 7), ripple: f(.4, 0, 2)}, {color: '#cfeee8', accent: '#ffffff'}, {reach: 1.12, looks: true}),
  moss: plate('Stems of moss with veined, translucent leaves', {count: f(9, 1, 16), spread: f(2.2, .2, 8), sway: f(1, 0, 4), focus: f(.6, -1, 3), soft: f(1, 0, 3), sun: f(-.6, -7, 7)}, {color: '#4f8f3a', accent: '#c5e07a', warm: '#6a4a2e'}, {leaves: true}),
  probe: plate('A research capsule in metal and gold foil with a hatch that opens over its samples', {yaw: f(.4, -7, 7), pitch: f(.3, -1.6, 1.6), open: f(0, 0, 1), sun: f(-.7, -7, 7)}, {color: '#8f8574', accent: '#d8a03a', glow: '#4f8fd8'}, {reach: 2.05}),
  dish: plate('A glass dish with a film of water', {tilt: f(.95, 0, 1.5), water: f(1, 0, 1), ripple: f(.5, 0, 2)}, {color: '#9fc4cc', accent: '#ffffff'}, {reach: 1.15}),
  fluid: plate('Water under a lens: caustics, light shafts and drifting matter', {shafts: f(.5, 0, 2), web: f(.4, 0, 2), matter: f(.6, 0, 2), drift: f(.05, -1, 1)}, {color: '#03110f', accent: '#1f6a5c', warm: '#8a7a3a', glow: '#9fe8d0'}, {full: true}),
  helix: plate('A strand of DNA with paired bases', {spin: f(0, -1000, 1000), turns: f(2.2, .5, 6), sun: f(-.6, -7, 7)}, {color: '#5fb8c8', accent: '#e8b46a'}, {reach: 1.6}),
  dust: plate('Points of light out of focus in front of the lens', {count: f(26, 1, 60), drift: f(.05, -1, 1), spark: f(.4, 0, 1)}, {color: '#ffe2b0', accent: '#9fd8ff'}, {full: true}),
};
export const plateFields = [...new Set(Object.values(plates).flatMap(p => Object.keys(p.fields)))];
export const viewFields = {x: f(0, -4000, 4000), y: f(0, -4000, 4000), zoom: f(1, .2, 8), roll: f(0, -7, 7), focus: f(0, -20, 60), aperture: f(0, 0, 12)};
export const gradeFields = {exposure: f(1, .1, 4), bloom: f(.5, 0, 2), contrast: f(1.06, .6, 1.8), saturation: f(1, 0, 2), vignette: f(.35, 0, 1), grain: f(.25, 0, 1), warmth: f(0, -1, 1)};
