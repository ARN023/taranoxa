// Timeline rules shared by the studio and the classic Workshop. Trim and transitions
// are stored beside each shot's notes, so they follow a shot when it moves.
import {createProject} from '../src/scene/project.js';
import {transitions} from '../src/scene/transition.js';
import {validateScene, video, fields} from '../src/scene/spec.js';
import {artDirection} from '../src/graph/direction.js';
import {validEase} from '../src/graph/expression.js';
import {sampleGraph} from '../src/graph/sample.js';
import {districtSpot} from './ara.mjs';
import {compose} from './narration.mjs';
import {isSpot, spotOfKind, spotOfPlace, standIn, worldOf} from './spots.mjs';
import {styleOf} from './styles.mjs';
import {kinds} from './wardrobe.mjs';

export const ratios = ['9:16', '1:1', '16:9'];

// Saved cuts are clamped, so a shortened scene or a moved shot stays renderable.
export function planProject(lib, refs, book) {
  const spec = createProject(lib, refs);
  if (book?.studio?.finish) spec.finish = book.studio.finish;
  spec.shots.forEach((shot, i) => {
    const cut = book?.shots[i]?.cut;
    if (!cut) return;
    shot.out = Math.max(1, Math.min(cut.out, shot.out));
    shot.in = Math.max(0, Math.min(cut.in, shot.out - 1));
    const before = spec.shots[i - 1];
    if (!before || !cut.dissolve) return;
    const room = Math.min(cut.dissolve, shot.out - shot.in, before.out - before.in - (before.dissolve ?? 0));
    if (room > 0) { shot.dissolve = room; if (cut.via) shot.via = cut.via; }
  });
  return spec;
}

const note = (value, max) => {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > max) throw Error('Teks klip terlalu panjang.');
  return value.trim();
};

// The whole timeline as the studio sends it. Invalid cuts are refused, not repaired.
export function readClips(value) {
  if (!Array.isArray(value) || value.length > 32) throw Error('Lini masa maksimal 32 klip.');
  const refs = [], shots = [], spec = {version: 1, shots: []};
  for (const clip of value) {
    fields(clip, ['ref', 'in', 'out', 'dissolve', 'via', 'caption', 'purpose', 'notes'], 'clip');
    if (clip.via !== undefined && clip.via !== null && !transitions.includes(clip.via)) throw Error('Pilih transisi yang tersedia.');
    // A camera move may be longer than a plain dissolve, so one that lost its name is shortened.
    const long = !clip.via && [13, 14, 15].includes(clip.dissolve), cut = {in: clip.in, out: clip.out, dissolve: long ? 12 : clip.dissolve ?? 0, ...(clip.dissolve && clip.via ? {via: clip.via} : {})};
    if (![cut.in, cut.out, cut.dissolve].every(Number.isInteger)) throw Error('Potongan klip tidak valid.');
    refs.push(clip.ref);
    shots.push({caption: note(clip.caption, 64), purpose: note(clip.purpose, 100), notes: note(clip.notes, 480), cut});
    spec.shots.push({ref: clip.ref, in: cut.in, out: cut.out, overlap: 0, ...(cut.dissolve ? {dissolve: cut.dissolve, ...(cut.via ? {via: cut.via} : {})} : {})});
  }
  return {refs, shots, spec};
}

// Lens and entrance easing are not ordinary inspector fields.
export function restyle(item, {lens, ease}) {
  const scene = structuredClone(item.scene);
  if (!scene.graph) throw Error('Adegan ini tidak mendukung pengaturan tersebut.');
  const matte = scene.graph.layers.find(l => l.space === 'matte');
  if (lens !== undefined && matte) {
    const chosen = lens === null ? {} : artDirection({lens}).lens, grade = {...matte.grade}, view = {...matte.view};
    for (const key of ['bloom', 'grain', 'vignette', 'saturation', 'contrast', 'warmth']) { delete grade[key]; if (chosen[key] !== undefined) grade[key] = key === 'bloom' ? +(chosen.bloom * 1.2).toFixed(3) : key === 'contrast' ? Math.max(.6, chosen.contrast) : chosen[key]; }
    delete view.aperture; if (chosen.focus) view.aperture = +(chosen.focus * .9).toFixed(3);
    matte.grade = grade; matte.view = view;
  } else if (lens !== undefined) {
    if (lens === null) delete scene.graph.direction?.lens;
    else {
      scene.graph.direction ??= artDirection({haze: 0, quality: 'draft'});
      scene.graph.direction.lens = artDirection({lens}).lens;
    }
  }
  if (ease !== undefined) {
    const enter = scene.graph.bindings?.find(([name]) => name === 'enter');
    if (!enter?.[1]?.keys || !validEase(ease)) throw Error('Adegan ini tidak punya gerak masuk yang bisa diubah.');
    enter[1].ease = ease;
  }
  scene.parent = item.revision;
  const next = validateScene(scene);
  for (let i = 0; i < next.params.seconds * video.fps; i++) sampleGraph(next, i);
  return next;
}

const sorted = value => value && Object.entries(value).sort(([a], [b]) => a < b ? -1 : 1);
// Draw a narrated scene again. Its words, length, lens and entrance carry over.
// The story keeps its places when the world around it changes: a small shop in the city is a stall in
// the misty country and a drawn shop in a cartoon. A place chosen by hand becomes the story's place.
export function translate(made, change) {
  const film = styleOf(change.style ?? made.style), world = worldOf(film), was = worldOf(styleOf(made.style)), realm = !!film.realm, out = {...change};
  let spot = isSpot(made.spot) ? made.spot : made.scenery?.kind ? spotOfKind(made.scenery.kind) : made.place && made.place !== 'plain' ? spotOfPlace(made.place) : null;
  const leavingAra = made.style === 'ara' && film.id !== 'ara';
  if (made.style === 'ara' && districtSpot(made.scenery?.kind)) spot = made.spot ?? districtSpot(made.scenery.kind);
  else if (made.scenery?.kind && standIn(spot, was) !== made.scenery.kind) spot = spotOfKind(made.scenery.kind);
  if (change.scenery?.kind) { if (standIn(spot, world) !== change.scenery.kind) spot = districtSpot(change.scenery.kind) ?? spotOfKind(change.scenery.kind); }
  else if (change.place && change.place !== 'plain' && (!spot || standIn(spot, 'flat') !== change.place)) spot = spotOfPlace(change.place) ?? spot;
  // The first films of the misty country have no described place. They are drawn the way they were.
  const classic = world === 'kabut' && was === 'kabut' && !made.scenery && !change.scenery && !change.actors?.some(a => a.look);
  if (spot && spot !== made.spot && !classic) out.spot = spot;
  if (classic) return {...out, classic: true};
  if (leavingAra || world !== was || realm && !made.scenery || realm && change.place && !change.scenery) {
    if (realm && !change.scenery) { const kind = spot ? standIn(spot, world) : standIn(null, world), {kind: old, ...more} = made.scenery ?? {}; out.place = 'plain'; out.scenery = {...more, kind, seed: made.town !== undefined ? made.town + Object.keys(kinds).indexOf(kind) : more.seed ?? 1}; }
    if (!realm && was !== 'flat' && !change.place) { out.place = spot ? standIn(spot, 'flat') : 'park'; out.scenery = null; }
    if (made.card && world !== 'kabut') out.card = null;
  }
  if (leavingAra && out.scenery) {
    const {kind,seed} = out.scenery;
    out.scenery = {kind,seed};
  }
  return out;
}
export function recast(item, made, change) {
  const {graph, params} = item.scene;
  // A caption may be split into phrases that take turns. Together they are the line.
  const spoken = change.text ?? graph.layers.flatMap(l => l.nodes ?? []).filter(n => n.type === 'text' && n.reveal !== undefined).map(n => n.text).join(' ');
  const update = translate(made, change), style = change.style ?? made.style;
  // Keep a district's details in editing notes only while the story stays at that spot.
  const district = made.style === 'ara' ? made.scenery : made.araScenery;
  const saved = districtSpot(district?.kind);
  const keep = saved && saved === (update.spot ?? made.spot);
  if (keep && style === 'ara' && made.style !== 'ara' && !change.scenery) update.scenery = district;
  const next = compose(spoken, {...made, ...update, seconds: params.seconds, frames: Math.min(made.frames ?? params.seconds * 30, params.seconds * 30 - (made.inset ?? 0))});
  if (keep && style !== 'ara') next.made.araScenery = district;
  const scene = structuredClone(next.scene), old = graph.bindings?.find(([name]) => name === 'enter')?.[1];
  const lens = graph.direction?.lens, enter = scene.graph.bindings?.find(([name]) => name === 'enter')?.[1];
  if (old?.ease && enter) enter.ease = old.ease;
  // A lens that came with the old style leaves with it. One the user chose stays.
  const own = made.style === 'kosmik' && !made.actors.length && !made.lens || JSON.stringify(sorted(lens)) === JSON.stringify(sorted(made.lens));
  if (lens && scene.graph.direction && !own) scene.graph.direction.lens = lens;
  scene.parent = item.revision;
  return {scene: validateScene(scene), made: next.made};
}
