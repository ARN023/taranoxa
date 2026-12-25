// Who they are. Bodies are mixes of open MakeHuman shapes. Their clothes are cut in tailor.js.
// Only these face shapes are used, so only these are packed.
export const faces = ['eye-left-closure', 'eye-right-closure', 'eye-left-opened-up', 'eye-right-opened-up', 'eyebrows-left-up', 'eyebrows-right-up', 'eyebrows-left-inner-up', 'eyebrows-right-inner-up', 'eyebrows-left-down', 'eyebrows-right-down', 'mouth-open', 'mouth-retraction', 'mouth-pursing', 'mouth-protusion', 'mouth-corner-puller', 'mouth-depression', 'mouth-compression'];
export const heroRecipe = {'asian-male-young': .5, 'asian-male-old': .22, 'caucasian-male-young': .18, 'caucasian-male-old': .10, 'universal-male-young-averagemuscle-averageweight': .3, 'universal-male-young-maxmuscle-averageweight': .38, 'universal-male-old-averagemuscle-averageweight': .32};
export const people = {
  hero: {recipe: heroRecipe, tone: '#a3806a', build: {}, hair: ['brow', 'beard', 'scalp']},
  mother: {recipe: {'asian-female-old': .78, 'asian-female-young': .22, 'universal-female-old-averagemuscle-maxweight': .45}, tone: '#a07a60', female: true, build: {head: .92, thigh: 1.10, shin: 1.08, arm: 1.04, fore: 1.05, shoulder: 1.02}, hair: ['thinbrow'],
    tweak: [{at: [.030, 1.500, .120], r: .022, move: [0, 0, .003]}, {at: [0, 1.500, .150], r: .016, move: [0, 0, -.003], grow: [.12, 0, 0]}]},
  seller: {recipe: {'asian-female-old': .30, 'asian-female-young': .55, 'caucasian-female-young': .15, 'universal-female-old-averagemuscle-maxweight': .6, 'universal-female-young-averagemuscle-maxweight': .65}, tone: '#94694e', female: true, build: {head: .93, thigh: 1.08, shin: 1.06, arm: 1.03, fore: 1.04, shoulder: 1.03}, hair: ['thinbrow', 'tied'],
    tweak: [{at: [.040, 1.480, .100], r: .030, move: [.004, -.001, .003]}, {at: [0, 1.506, .150], r: .015, grow: [.22, 0, 0]}]},
  guard: {recipe: {'asian-male-young': .50, 'caucasian-male-young': .25, 'african-male-young': .25, 'universal-male-young-maxmuscle-averageweight': .95, 'universal-male-young-averagemuscle-maxweight': .35}, tone: '#87614a', build: {head: .90, thigh: 1.15, shin: 1.18, arm: 1.10, fore: 1.12, shoulder: 1.14}, hair: ['brow', 'moustache', 'stubble'],
    tweak: [{at: [.050, 1.440, .070], r: .030, move: [.005, -.002, .002]}, {at: [0, 1.415, .110], r: .020, move: [0, -.003, .005]}, {at: [0, 1.560, .130], r: .030, move: [0, 0, .003]}]},
  elder: {recipe: {'asian-male-old': .85, 'caucasian-male-old': .15, 'universal-male-old-averagemuscle-minweight': .75}, tone: '#9c7a62', build: {head: .94, thigh: 1.08, shin: 1.10, arm: 1.08, fore: 1.10, shoulder: 1.02}, hair: ['whitebrow', 'longbeard', 'sidehair'],
    tweak: [{at: [0, 1.510, .150], r: .018, move: [0, -.002, .005]}, {at: [.044, 1.500, .100], r: .024, move: [-.003, 0, -.004]}]},
  farmer: {recipe: {'asian-male-young': .9, 'african-male-young': .1, 'universal-male-young-averagemuscle-minweight': .55}, tone: '#8a6349', build: {head: .93, thigh: 1.12, shin: 1.14, arm: 1.08, fore: 1.10, shoulder: 1.06}, hair: ['brow', 'scalp']},
  woman: {recipe: {'asian-female-young': .85, 'caucasian-female-young': .15, 'universal-female-young-averagemuscle-averageweight': 1}, tone: '#a98468', female: true, build: {head: .95, thigh: 1.12, shin: 1.13, arm: 1.06, fore: 1.07, shoulder: 1.02}, hair: ['thinbrow']},
};
