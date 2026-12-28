// A look is a person written down: a body, a face, hair and a list of clothes. It names parts
// and numbers from the lists here and never carries shapes or code, so it can come from a
// person, a shuffle or a language model and still be checked before anything is sewn.
const slots = ['top', 'over', 'legs', 'skirt', 'feet', 'hands', 'waist', 'neck', 'hat', 'face', 'back', 'ears', 'wrist'];
export const cuts = {
  bald: 'No hair', buzz: 'Very short all over', crop: 'Short sides, textured top', slick: 'Short sides, long top swept back', part: 'Short sides, long top to one side', curtain: 'Middle part falling beside the eyes', messy: 'Loose layers with a fringe', curls: 'Short curls',
  shoulder: 'Layers to the shoulder', bob: 'Straight to the chin', fringe: 'Long with a straight fringe', long: 'Long and straight', waves: 'Long waves', pony: 'High ponytail', twin: 'Two tails', bun: 'Knot at the back', pixie: 'Short and soft',
};
export const beards = ['none', 'stubble', 'short', 'moustache', 'full', 'long'];
export const motifs = ['plain', 'stripe', 'check', 'block', 'star', 'wave', 'kawung', 'parang', 'dots', 'letter'];
export const fabrics = ['cotton', 'jersey', 'denim', 'fleece', 'knit', 'wool', 'satin', 'nylon', 'leather', 'linen'];
// Every piece of clothing: where it sits, what it is, and which choices it has.
export const items = {
  tee: {slot: 'top', about: 'T-shirt', loose: 1}, longsleeve: {slot: 'top', about: 'Long-sleeved top', loose: 1}, shirt: {slot: 'top', about: 'Shirt with a collar and buttons', loose: 1, short: 1}, sweater: {slot: 'top', about: 'Knitted sweater', loose: 1}, hoodie: {slot: 'top', about: 'Hoodie with a pocket', loose: 1}, turtleneck: {slot: 'top', about: 'Fitted top with a high collar'}, kebaya: {slot: 'top', about: 'Fitted kebaya'}, tunic: {slot: 'top', about: 'Old tunic', long: 1},
  jacket: {slot: 'over', about: 'Short open jacket', loose: 1}, blazer: {slot: 'over', about: 'Open blazer', loose: 1}, coat: {slot: 'over', about: 'Long open coat', loose: 1}, vest: {slot: 'over', about: 'Open vest'}, robe: {slot: 'over', about: 'Long robe with woven borders, tied with a sash', loose: 1}, cuirass: {slot: 'over', about: 'Leather armour with shoulder pads'},
  jeans: {slot: 'legs', about: 'Jeans', loose: 1}, trousers: {slot: 'legs', about: 'Straight trousers', loose: 1}, wide: {slot: 'legs', about: 'Wide trousers'}, joggers: {slot: 'legs', about: 'Joggers with cuffs', loose: 1}, cargo: {slot: 'legs', about: 'Cargo trousers', loose: 1}, shorts: {slot: 'legs', about: 'Shorts', loose: 1}, leggings: {slot: 'legs', about: 'Leggings'},
  pleats: {slot: 'skirt', about: 'Pleated skirt', long: 1}, skirt: {slot: 'skirt', about: 'Plain skirt', long: 1}, sarong: {slot: 'skirt', about: 'Wrapped batik cloth'}, dress: {slot: 'skirt', about: 'Skirt of a dress, matching the top', long: 1},
  sneakers: {slot: 'feet', about: 'Sneakers'}, hightops: {slot: 'feet', about: 'High-top sneakers'}, boots: {slot: 'feet', about: 'Leather boots'}, shoes: {slot: 'feet', about: 'Leather shoes'},
  gloves: {slot: 'hands', about: 'Leather gloves'}, belt: {slot: 'waist', about: 'Leather belt'}, sash: {slot: 'waist', about: 'Cloth sash'},
  scarf: {slot: 'neck', about: 'Scarf around the neck'}, hijab: {slot: 'hat', about: 'Headscarf'}, cap: {slot: 'hat', about: 'Baseball cap'}, beanie: {slot: 'hat', about: 'Knitted beanie'}, blangkon: {slot: 'hat', about: 'Blangkon'}, caping: {slot: 'hat', about: 'Farmer\'s cone hat'}, helm: {slot: 'hat', about: 'Iron hat'}, hood: {slot: 'hat', about: 'Raised woollen hood'},
  glasses: {slot: 'face', about: 'Glasses'}, shades: {slot: 'face', about: 'Sunglasses'}, headphones: {slot: 'ears', about: 'Headphones'}, earrings: {slot: 'ears', about: 'Earrings'}, backpack: {slot: 'back', about: 'Backpack'}, cloak: {slot: 'back', about: 'Woollen cloak over the shoulders'}, necklace: {slot: 'neck', about: 'Necklace'}, watch: {slot: 'wrist', about: 'Watch'},
};
export const figures = {
  // Leads are tall with long legs, about eight heads high. The others keep everyday proportions.
  lead: {m: {head: .960, thigh: 1.20, shin: 1.235, arm: 1.10, fore: 1.11, shoulder: 1.06}, f: {head: .950, thigh: 1.215, shin: 1.225, arm: 1.07, fore: 1.09, shoulder: .955}},
  plain: {m: {head: .965, thigh: 1.12, shin: 1.13, arm: 1.08, fore: 1.09, shoulder: 1.06}, f: {head: .945, thigh: 1.11, shin: 1.12, arm: 1.05, fore: 1.06, shoulder: 1.02}},
  // Large eyes, a small nose and mouth, round cheeks: a figure from a gentle animated film.
  cute: {m: {head: 1.31, thigh: 1.12, shin: 1.16, arm: 1.0, fore: .99, shoulder: .965, neck: [1.14, .95], chest: [.86, .95, .84], hips: [.80, 1, .84], legs: [.86, .84], arms: [.88, .86], hand: .88, foot: .94}, f: {head: 1.35, thigh: 1.13, shin: 1.17, arm: .95, fore: .94, shoulder: .85, neck: [1.18, .80], chest: [.77, .93, .80], hips: [.86, 1, .86], legs: [.84, .80], arms: [.78, .76], hand: .80, foot: .86}},
  small: {m: {head: .985, thigh: 1.05, shin: 1.05, arm: 1.04, fore: 1.05, shoulder: 1.0}, f: {head: .985, thigh: 1.04, shin: 1.04, arm: 1.02, fore: 1.03, shoulder: .99}},
};
// Four ways to be built. Every number is a share of the usual body, so a frame suits any figure.
export const frames = {
  slim: {shoulder: .972, neck: .95, chest: [.94, 1, .93], hips: [.94, 1, .93], legs: [.93, .94], arms: [.92, .93], heft: -.35, muscle: -.06}, usual: {},
  firm: {shoulder: 1.036, neck: 1.07, chest: [1.05, 1, 1.02], hips: [.99, 1, 1.0], legs: [1.04, 1.03], arms: [1.09, 1.07], heft: 0, muscle: .32}, full: {shoulder: 1.012, neck: 1.06, chest: [1.07, 1, 1.09], hips: [1.09, 1, 1.10], legs: [1.09, 1.06], arms: [1.10, 1.08], heft: .50, muscle: 0},
};
const traits = ['eyes', 'tilt', 'nose', 'bridge', 'jaw', 'chin', 'lips', 'cheek', 'brow'], blood = ['asian', 'caucasian', 'african'];

const fail = text => { throw Error('Look: ' + text); }, only = (v, keys, what) => { if (!v || typeof v !== 'object' || Array.isArray(v)) fail(what); const extra = Object.keys(v).find(k => !keys.includes(k)); if (extra) fail(what + ' has an unknown field ' + String(extra).slice(0, 30)); }, within = (v, lo, hi, what) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) fail(what); }, hex = (v, what) => { if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) fail(what + ' needs a colour like #aabbcc'); }, among = (v, list, what) => { if (!(Array.isArray(list) ? list.includes(v) : Object.hasOwn(list, v))) fail(what); };
export function checkLook(look) {
  only(look, ['sex', 'age', 'heft', 'muscle', 'frame', 'tall', 'figure', 'from', 'face', 'skin', 'iris', 'glam', 'lips', 'hair', 'beard', 'wear'], 'look');
  among(look.sex, ['m', 'f'], 'sex is m or f'); for (const k of ['age', 'muscle', 'glam']) if (look[k] !== undefined) within(look[k], 0, 1, k + ' is 0 to 1'); if (look.heft !== undefined) within(look.heft, -1, 1, 'heft is -1 to 1'); if (look.frame !== undefined) among(look.frame, frames, 'unknown frame'); if (look.tall !== undefined) within(look.tall, -1, 1, 'tall is -1 to 1');
  if (look.figure !== undefined) among(look.figure, figures, 'unknown figure'); if (look.from !== undefined) { only(look.from, blood, 'from'); for (const v of Object.values(look.from)) within(v, 0, 1, 'from is 0 to 1'); if (!Object.values(look.from).some(v => v > 0)) fail('from is empty'); }
  if (look.face !== undefined) { only(look.face, traits, 'face'); for (const [k, v] of Object.entries(look.face)) within(v, -1, 1, 'face ' + k + ' is -1 to 1'); }
  for (const k of ['skin', 'lips', 'iris']) if (look[k] !== undefined) hex(look[k], k); if (look.beard !== undefined) among(look.beard, beards, 'unknown beard');
  if (look.hair !== undefined) { only(look.hair, ['cut', 'color', 'tips', 'seed'], 'hair'); among(look.hair.cut, cuts, 'unknown haircut'); for (const k of ['color', 'tips']) if (look.hair[k] !== undefined) hex(look.hair[k], 'hair ' + k); if (look.hair.seed !== undefined) within(look.hair.seed, 0, 9999, 'hair seed'); }
  if (!Array.isArray(look.wear) || look.wear.length > 12) fail('wear is a list of up to 12 pieces'); const taken = new Set();
  for (const w of look.wear) {
    only(w, ['item', 'color', 'accent', 'deep', 'fabric', 'motif', 'loose', 'long', 'short', 'word'], 'piece'); among(w.item, items, 'unknown piece ' + String(w.item).slice(0, 30)); const {slot} = items[w.item]; if (taken.has(slot)) fail('two pieces in one place: ' + slot); taken.add(slot);
    for (const k of ['color', 'accent', 'deep']) if (w[k] !== undefined) hex(w[k], w.item + ' ' + k); if (w.fabric !== undefined) among(w.fabric, fabrics, 'unknown fabric'); if (w.motif !== undefined) among(w.motif, motifs, 'unknown motif'); for (const k of ['loose', 'long']) if (w[k] !== undefined) within(w[k], 0, 1, w.item + ' ' + k + ' is 0 to 1'); if (w.short !== undefined && typeof w.short !== 'boolean') fail('short is true or false'); if (w.word !== undefined && !(typeof w.word === 'string' && /^[A-Z0-9 ]{1,8}$/.test(w.word))) fail('a word has up to 8 capitals or digits');
  }
  if (!taken.has('top')) fail('wear needs a top'); if (!taken.has('legs') && !look.wear.some(w => items[w.item].slot === 'skirt')) fail('wear needs trousers or a skirt'); if (!taken.has('feet')) fail('wear needs shoes');
  return look;
}

// Every open shape a look can call for. These are packed with the rest of the body data.
export const shapes = [...['asian', 'caucasian'].flatMap(r => ['female', 'male'].flatMap(s => ['young', 'old'].map(a => `${r}-${s}-${a}`))), 'african-male-young', 'african-male-old', ...['young', 'old'].flatMap(a => [`universal-female-${a}-averagemuscle-averageweight`, `universal-female-${a}-averagemuscle-maxweight`, ...['averagemuscle-averageweight', 'averagemuscle-maxweight', 'averagemuscle-minweight', 'maxmuscle-averageweight'].map(b => `universal-male-${a}-${b}`)])];

// From words to the body data: which open shapes are mixed, and which places are pushed.
export function resolve(look) {
  const {sex, age = .15, figure = 'plain', frame = 'usual', tall = 0, heft: heft_ = figure === 'lead' ? sex === 'm' ? -.2 : -.35 : figure === 'cute' ? -.45 : 0, muscle: muscle_ = sex === 'm' ? figure === 'lead' ? .28 : figure === 'cute' ? .05 : .35 : 0, from = {asian: 1}, face = {}, skin = look.figure === 'cute' ? '#f4d2bd' : '#b98c6e', iris = '#6b4326', glam = figure === 'lead' ? .8 : figure === 'cute' ? 1 : .15, hair = {cut: 'crop'}, beard = 'none'} = look, K = frames[frame], span = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), heft = figure === 'cute' ? heft_ : span(heft_ + (K.heft ?? 0), -1, 1), muscle = span(muscle_ + (sex === 'm' ? K.muscle ?? 0 : 0), 0, 1), F = sex === 'f', word = F ? 'female' : 'male', recipe = {}, add = (n, k) => { if (Math.abs(k) > .004) recipe[n] = +((recipe[n] ?? 0) + k).toFixed(4); };
  // No open shape of an African woman is packed, so her features come from the others.
  const mix = {...from}; if (F && mix.african) { mix.asian = (mix.asian ?? 0) + mix.african * .5; mix.caucasian = (mix.caucasian ?? 0) + mix.african * .5; delete mix.african; } const sum = Object.values(mix).reduce((a, b) => a + b, 0);
  // The cute figure is slight for everyone: a girl's body is half way to a slim boy's.
  if (figure === 'cute') { for (const [sex_, k] of F ? [['female', .54], ['male', .46]] : [['male', 1]]) { add(`asian-${sex_}-young`, k); add(`universal-${sex_}-young-averagemuscle-averageweight`, k * (sex_ === 'female' ? 1.1 : .35)); if (sex_ === 'male') add('universal-male-young-averagemuscle-minweight', k * .65); else add('universal-female-young-averagemuscle-maxweight', -k * .1); } }
  else for (const [r, k] of Object.entries(mix)) { add(`${r}-${word}-young`, k / sum * (1 - age)); add(`${r}-${word}-old`, k / sum * age); }
  for (const [years, part] of figure === 'cute' ? [] : [['young', 1 - age], ['old', age]]) { if (part < .02) continue; const base = `universal-${word}-${years}-`, up = Math.max(0, heft), down = Math.max(0, -heft), m = F ? 0 : muscle * (1 - up * .5);
    if (F) { add(base + 'averagemuscle-averageweight', part * (1 - up + down * .35)); add(base + 'averagemuscle-maxweight', part * (up - down * .35)); }
    else { add(base + 'averagemuscle-averageweight', part * Math.max(0, 1 - up - down - m)); add(base + 'maxmuscle-averageweight', part * m); add(base + 'averagemuscle-maxweight', part * up); add(base + 'averagemuscle-minweight', part * down); } }
  const cute = figure === 'cute', lead = figure === 'lead', f = k => (face[k] ?? 0) + (lead ? ({eyes: F ? .55 : .25, tilt: F ? .4 : .2, nose: F ? .7 : .35, bridge: .35, jaw: F ? .75 : .15, chin: F ? .25 : .35, lips: F ? .55 : .2, cheek: F ? .35 : .25, brow: 0}[k] ?? 0) : 0), tweak = [];
  const push = (k, at, r, more) => { if (Math.abs(k) > .01) tweak.push({at, r, ...Object.fromEntries(Object.entries(more).map(([n, v]) => [n, v.map(x => +(x * k).toFixed(6))]))}); };
  push(f('eyes'), [.0293, 1.543, .128], .019, {grow: [.13, .24, .10]}); push(f('tilt'), [.046, 1.545, .112], .012, {move: [0, .0022, 0]});
  push(f('nose'), [.013, 1.497, .146], .013, {move: [-.0032, 0, 0]}); push(f('nose'), [0, 1.498, .156], .012, {grow: [-.12, -.05, 0]}); push(f('bridge'), [0, 1.522, .146], .013, {move: [0, 0, .0042]});
  push(f('jaw'), [.054, 1.452, .070], .034, {move: [-.0078, .001, .001]}); push(f('jaw'), [.038, 1.430, .106], .022, {move: [-.0034, 0, .001]}); push(f('chin'), [0, 1.424, .124], .017, {move: [0, -.0024, .0034]});
  push(f('lips'), [0, 1.4725, .142], .015, {grow: [-.02, .22, .04], move: [0, 0, .0010]}); push(f('cheek'), [.050, 1.507, .112], .020, {move: [.0012, .0012, .0032]}); push(f('brow'), [.030, 1.562, .128], .020, {move: [0, 0, .0036]});
  if (cute) {
    // A slight, flat body under a big head.
    if (F) push(1, [.078, 1.205, .085], .080, {move: [0, 0, -.033]}); push(1, [0, 1.04, 0], .12, {grow: [F ? -.12 : .02, 0, -.10]});
    // A boy's chest is one plain front that goes on into the belly, and his waist hardly goes in.
    if (!F) { push(1, [.074, 1.212, .100], .078, {move: [0, 0, -.0125]}); push(1, [0, 1.205, .118], .050, {move: [0, 0, -.0045]}); push(1, [.138, 1.045, .005], .105, {move: [.0135, 0, 0]}); push(1, [.150, .900, 0], .085, {move: [-.0085, 0, 0]}); }
    if (frame === 'full') push(1, [0, 1.045, .100], .125, {move: [0, 0, F ? .010 : .017]});
  }
  else if (!F) {
    // Grown men: a flat chest under the shirt, whatever the muscle below it.
    push(1, [.076, 1.215, .108], .080, {move: [0, 0, -.0110 - .010 * muscle]}); push(1, [0, 1.205, .122], .050, {move: [0, 0, -.0035]}); push(1, [.140, 1.045, .005], .105, {move: [.0060, 0, 0]}); if (frame === 'full') push(1, [0, 1.040, .110], .130, {move: [0, 0, .012]});
  } else push(1, [.078, 1.205, .100], .085, {move: [0, 0, -.0215]});
  if (lead && F) { push(1, [0, 1.055, .0], .105, {grow: [-.13, 0, -.10]}); push(1, [0, 1.585, .138], .030, {move: [0, .001, .003]}); } if (lead && !F) { push(1, [0, 1.03, .0], .11, {grow: [-.07, 0, -.07]}); push(1, [0, 1.30, .02], .12, {grow: [.05, 0, 0]}); }
  // Height is in the legs first, and a little in the trunk.
  const B = figures[figure][sex], up_ = 1 + .042 * tall, each = (own, more) => more ? own.map((v, i) => +(v * more[i]).toFixed(4)) : own, build = {...B, thigh: B.thigh * up_, shin: B.shin * up_, arm: B.arm * (1 + .026 * tall), fore: B.fore * (1 + .026 * tall), shoulder: B.shoulder * (K.shoulder ?? 1) * (1 + .012 * tall)}, usual = {neck: [1.10, .93], chest: [1.03, 1.03, .97], hips: [.95, 1, .95], legs: [.97, .95], arms: [.98, .95]};
  if (frame !== 'usual' || tall) { for (const k of ['chest', 'hips', 'legs', 'arms']) build[k] = each(B[k] ?? usual[k], K[k]); build.neck = [(B.neck ?? usual.neck)[0], (B.neck ?? usual.neck)[1] * (K.neck ?? 1)]; build.chest = [build.chest[0], +(build.chest[1] * (1 + .024 * tall)).toFixed(4), build.chest[2]]; }
  // A drawn face is a few numbers: jaw, chin and cheeks shape the head, the rest shape what is painted.
  const bent = v => Math.max(0, Math.min(1, (v - .60) / .30)), old = bent(age), F_ = k => span((face[k] ?? 0) + (cute ? F ? {jaw: -.20, brow: -.30, eyes: .10}[k] ?? 0 : {jaw: .42, chin: .28, eyes: -.32, brow: .45, cheek: -.25, tilt: .15}[k] ?? 0 : 0) + old * ({eyes: -.55, tilt: -.65, cheek: -.35, brow: .35, jaw: .15}[k] ?? 0), -1.3, 1.3);
  const drawn = cute ? {jaw: F_('jaw'), chin: F_('chin'), cheek: F_('cheek'), eyes: F_('eyes'), tilt: F_('tilt'), brow: F_('brow'), nose: F_('nose'), lips: F_('lips'), old: +old.toFixed(2), beard: {none: 0, stubble: 0, moustache: 1, short: 2, full: 2, long: 3}[beard]} : null;
  const color = hair.color ?? '#1c1411', brows = F || age > .7 ? 'thinbrow' : 'brow', extra = {none: [], stubble: ['stubble'], short: ['shortbeard'], moustache: ['trimtash', 'stubble'], full: ['beard'], long: ['longbeard']}[beard];
  return {recipe, tweak, build, tone: skin, female: F, age, glam, ...(cute ? {cute: 1, iris, drawn} : {}), ...(look.lips ? {lips: look.lips} : {}), hair: [brows, ...extra], tint: color, style: hair.cut === 'bald' ? null : {cut: hair.cut, color, tips: hair.tips ?? null, seed: hair.seed ?? 1}, wear: look.wear, manner: {stoop: +(old * (cute ? .15 : .13)).toFixed(3), hip: F ? 1.25 : .75, tall: 1}};
}
export {slots};
