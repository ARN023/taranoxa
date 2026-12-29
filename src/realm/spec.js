// The realm: a fantasy town with human actors, drawn by its own renderer. A scene names a
// place, who stands where, what each hand and eye does and where the camera is. It never
// carries code, shapes or file names.
import {araItems, handNames, handling} from './ara-items.js';
import {araOf, roster} from './roster.js';
import {beatNames, faces as moods} from './feel.js';
import {checkLook, resolve} from './look.js';
import {checkSetting, inside} from './setting.js';
import {checkFinish, checkShades} from './finish.js';
export const places = {forest: 'A misty forest road with a ruined gate', home: 'A bamboo house with a porch', gate: 'The town gate, seen from outside', market: 'A street of houses and food stalls', shop: 'The inside of a small shop', photo: 'A plain room for portraits'};
export const actors = {...Object.fromEntries(roster.map(p => [p.id, p.name + ' · ' + p.outfit])), hero: 'A hooded traveler with a beard', mother: 'A mother in batik and a headscarf', seller: 'A shopkeeper with an apron', guard: 'A gate guard with a helmet', elder: 'An old man with a long beard', farmer: 'A young farmer in a straw hat', woman: 'A young woman in a headscarf'};
// A described place is flat. Cloth only needs to know whether there is wind.
const levels = ['indoors', 'outdoors'];
export const levelOf = place => place && typeof place === 'object' ? inside(place) ? 'indoors' : 'outdoors' : place;
// Someone new is described by a look instead of a name.
export const identity = a => a.person ? 'person-' + hash(JSON.stringify(a.person)) : a.who;
export const props = ['lantern', 'spear', 'cane'];
export const gestures = ['hang', 'hips', 'stop', 'point', 'aside', 'scold', 'offer', 'usher', 'chin', 'heart', 'carry', 'lift', 'wave', 'cup', 'cheek', 'cover', 'palm', 'wipe', 'cross', 'fist', 'clench', 'peace', 'pray', 'shrug', 'hold', 'raise', 'reach', 'clap', 'hug', 'read', 'serve', 'shelter', 'behold', 'turned'];
export const things = ['phone', 'umbrella', 'cup', 'letter', 'bag', 'book', 'onigiri', 'cloth', 'tray'];
// How people get from one place to another. fly is the part of a step with no foot on the ground.
export const paces = {stroll: {len: .705, time: .565}, hurry: {len: .86, time: .435}, run: {len: 1.02, time: .335, fly: 1}, trot: {len: .60, time: .270, fly: .75}, skip: {len: .66, time: .400, fly: .9}, drag: {len: .44, time: .800}, sneak: {len: .50, time: .720}};
// Faces are mixes of a few shapes, on both sides of the face.
export {faces as moods} from './feel.js';
// Small signs that pop up beside a head, as in comics.
export const signs = ['wow', 'what', 'sweat', 'vein', 'heart', 'note', 'spark', 'dots', 'gloom', 'steam', 'bulb', 'flowers'];
export const limits = {actors: 3, cuts: 6, marks: 24, words: 80, seconds: 60};

const fail = text => { throw Error('Graph realm: ' + text); }, finite = v => typeof v === 'number' && Number.isFinite(v);
const number = (v, lo, hi, what) => { if (!finite(v) || v < lo || v > hi) fail(what); return v; }, vector = (v, size, reach, what) => { if (!Array.isArray(v) || v.length !== size) fail(what); v.forEach(x => number(x, -reach, reach, what)); };
const only = (v, keys, what) => { if (!v || typeof v !== 'object' || Array.isArray(v)) fail(what); const extra = Object.keys(v).find(k => !keys.includes(k)); if (extra) fail(what + ' has an unknown field ' + extra); };
// A track is a list of moments in order. The first may lie before the scene begins.
const track = (list, check, what) => { if (!Array.isArray(list) || !list.length || list.length > limits.marks) fail(what); let last = -Infinity; for (const mark of list) { if (!Array.isArray(mark)) fail(what); number(mark[0], -10, limits.seconds, what + ' time'); if (mark[0] < last) fail(what + ' order'); last = mark[0]; check(mark); } };

export function checkRealm(layer) {
  only(layer, ['space', 'place', 'cast', 'camera', 'light', 'words', 'mix', 'draft', 'drawn', 'finish', 'shades'], 'layer');
  if (layer.finish !== undefined) checkFinish(layer.finish); if (layer.shades !== undefined) checkShades(layer.shades, 'shades');
  if (layer.place && typeof layer.place === 'object') checkSetting(layer.place); else if (!Object.hasOwn(places, layer.place) && !levels.includes(layer.place)) fail('place');
  for (const k of ['draft', 'drawn']) if (layer[k] !== undefined && layer[k] !== true) fail(k);
  if (!Array.isArray(layer.cast) || layer.cast.length > limits.actors) fail('at most ' + limits.actors + ' actors');
  for (const a of layer.cast) {
    only(a, ['who', 'person', 'at', 'walk', 'prop', 'hold', 'glow', 'left', 'right', 'look', 'bow', 'slant', 'mood', 'beats', 'blink', 'breeze', 'dye', 'seed', 'thing', 'shadow', 'shades', 'dusk', 'thin', 'lie', 'emote', 'aged', 'grips','ride','apron','loudness','stress','openAt'], 'actor'); if (a.aged !== undefined) number(a.aged, 0, 1, 'aged'); if (a.shades !== undefined) checkShades(a.shades, 'actor shades');
    if (a.person !== undefined) { if (a.who !== undefined) fail('an actor has a name or a description'); checkLook(a.person); } else if (!Object.hasOwn(actors, a.who)) fail('actor');
    vector(a.at, 3, 40, 'actor mark');
    if (a.walk !== undefined) { only(a.walk, ['from', 'to', 't', 'pace'], 'walk'); number(a.walk.from, -40, 10, 'walk start'); if (a.walk.to !== undefined) { number(a.walk.to, -40, 12, 'walk end'); if (a.walk.to - a.walk.from < .9) fail('walk is too short'); } if (a.walk.t !== undefined) number(a.walk.t, -6, limits.seconds, 'walk time'); if (!Object.hasOwn(paces, a.walk.pace)) fail('walk pace'); }
    if (a.prop !== undefined && !props.includes(a.prop)) fail('prop');
    if (a.hold !== undefined && a.hold !== 'eggs') fail('held thing');
    if (a.glow !== undefined && a.glow !== true) fail('glow');
    for (const side of ['left', 'right']) if (a[side] !== undefined) track(a[side], m => { if (m.length !== (m[1] === 'reach' ? 3 : 2) || !gestures.includes(m[1])) fail('gesture'); if (m[1] === 'reach') vector(m[2], 3, 40, 'reach'); }, 'hand');
    if (a.look !== undefined) track(a.look, m => { if (m.length !== 3) fail('look'); number(m[1], -1.2, 1.2, 'look'); number(m[2], -.8, .8, 'look'); }, 'look');
    for (const key of ['bow', 'slant']) if (a[key] !== undefined) track(a[key], m => { if (m.length !== 2) fail(key); number(m[1], -.6, .6, key); }, key);
    if (a.mood !== undefined) track(a.mood, m => { if (m.length !== 2 || !Object.hasOwn(moods, m[1])) fail('mood'); }, 'mood');
    if (a.beats !== undefined) track(a.beats, m => { if (m.length < 2 || m.length > 4 || !beatNames.includes(m[1])) fail('beat'); if (m[2] !== undefined) number(m[2], .1, 12, 'beat length'); if (m[3] !== undefined) number(m[3], -2, 2, 'beat strength'); }, 'beats');
    for(const key of ['stress','openAt']) if(a[key]!==undefined) {
      if(!araOf(a.who)) fail('Ara '+key);
      number(a[key],0,limits.seconds,'Ara '+key);
    }
    if (a.loudness !== undefined) {
      only(a.loudness,['offset','samples'],'speech dynamics');
      const {offset,samples}=a.loudness;
      if(!araOf(a.who)||!Number.isInteger(offset)||offset<0||!Array.isArray(samples)||!samples.length||
          samples.length+offset>limits.seconds*30)fail('Ara speech dynamics');
      for(const level of samples)number(level,0,1,'speech level');
    }
    if(a.apron!==undefined && (a.apron!==true || a.who!=='naya' || a.ride)) fail('Ara apron');
    if(a.ride!==undefined) {
      if(!araOf(a.who) || a.walk) fail('Ara rider');
      only(a.ride,['speed','signal'],'scooter');
      const {signal}=a.ride;
      if(signal!==undefined){
        only(signal,['at','duration','hand'],'scooter signal');
        if(!handNames.includes(signal.hand)||a.ride.speed!==0)fail('scooter signal');
        number(signal.at,0,limits.seconds,'signal time');
        number(signal.duration,.5,6,'signal duration');
      }
      number(a.ride.speed,0,18,'scooter speed');
    }
    if (a.grips !== undefined) {
      if (!araOf(a.who) || !Array.isArray(a.grips) || a.grips.length < 1 || a.grips.length > 2) fail('Ara hands');
      const used = new Set();
      for (const grip of a.grips) {
        only(grip, ['item','hand','use','motion','screen'], 'Ara grip');
        if(grip.screen!==undefined && (grip.item!=='phone'||!['order','message'].includes(grip.screen)))fail('phone screen');
        if (grip.motion!==undefined) {
          only(grip.motion,['start','lift','lower'],'phone motion');
          const {start,lift,lower}=grip.motion;
          if (grip.item!=='phone'||!['inspect','call','present'].includes(grip.use)||typeof lift!=='boolean') fail('phone motion');
          number(start,0,limits.seconds,'phone start');
          if(lower!==undefined) number(lower,0,limits.seconds,'phone lower');
        }
        if (!araItems.includes(grip.item) || !handNames.includes(grip.hand) || used.has(grip.hand) || !handling.includes(grip.use)) fail('Ara grip');
        used.add(grip.hand);
      }
    }
    if (a.thing !== undefined) { const {item, color} = typeof a.thing === 'string' ? {item: a.thing} : (only(a.thing, ['item', 'color', 'hand'], 'thing'), a.thing); if (!things.includes(item) || color !== undefined && !/^#[0-9a-f]{6}$/i.test(color) || ![undefined, 'left', 'right'].includes(a.thing.hand)) fail('thing'); } if (a.shadow !== undefined && typeof a.shadow !== 'boolean') fail('shadow'); for (const [key, low] of [['thin', .01], ['dusk', 0], ['lie', 0]]) if (a[key] !== undefined) track(a[key], m => { if (m.length !== 2) fail(key); number(m[1], low, 1, key); }, key); if (a.emote !== undefined) track(a.emote, m => { if (m.length < 2 || m.length > 3 || !signs.includes(m[1])) fail('emote'); if (m[2] !== undefined) number(m[2], .2, 12, 'emote length'); }, 'emote');
    if (a.blink !== undefined) { if (!Array.isArray(a.blink) || a.blink.length > limits.marks) fail('blink'); a.blink.forEach(v => number(v, 0, limits.seconds, 'blink')); }
    if (a.breeze !== undefined) number(a.breeze, 0, 4, 'breeze');
    if (a.dye !== undefined && !/^#[0-9a-f]{6}$/i.test(a.dye)) fail('dye');
    if (a.seed !== undefined) number(a.seed, 0, 999, 'seed');
  }
  // Cuts inside a scene. Places are measured from an actor's eyes, or from the ground.
  if (!Array.isArray(layer.camera) || !layer.camera.length || layer.camera.length > limits.cuts || layer.camera[0].t !== 0) fail('camera');
  let last = -1;
  for (const cut of layer.camera) {
    only(cut, ['t', 'of', 'over', 'aim', 'eye', 'look', 'push', 'fov', 'soft', 'focus', 'roll', 'hand'], 'camera'); if (cut.over !== undefined && !(Number.isInteger(cut.over) && cut.over >= 0 && cut.over < layer.cast.length && Number.isInteger(cut.of) && cut.over !== cut.of)) fail('camera shoulder'); if (cut.aim !== undefined && !(Number.isInteger(cut.aim) && cut.aim >= 0 && cut.aim < layer.cast.length)) fail('camera aim'); if (cut.roll !== undefined) number(cut.roll, -.5, .5, 'camera roll');
    if (number(cut.t, 0, limits.seconds, 'camera time') <= last) fail('camera order'); last = cut.t;
    if (cut.of !== undefined && !(Number.isInteger(cut.of) && cut.of >= 0 && cut.of < layer.cast.length)) fail('camera subject');
    if (cut.hand !== undefined && (!handNames.includes(cut.hand) || !layer.cast[cut.of]?.grips?.some(g => g.hand === cut.hand))) fail('camera hand');
    if (cut.focus !== undefined && !(Number.isInteger(cut.focus) && cut.focus >= 0 && cut.focus < layer.cast.length) && !(finite(cut.focus) && cut.focus > 0 && cut.focus <= 60)) fail('camera focus');
    vector(cut.eye, 3, 40, 'camera eye'); vector(cut.look, 3, 40, 'camera look'); if (cut.push !== undefined) vector(cut.push, 3, 16, 'camera push');
    number(cut.fov, 10, 80, 'camera fov'); if (cut.soft !== undefined) number(cut.soft, 0, 1.5, 'camera softness');
  }
  if (layer.light !== undefined) { only(layer.light, ['key', 'rim', 'power', 'rimPower', 'reach', 'back'], 'light'); if (layer.light.rimPower !== undefined) number(layer.light.rimPower, .2, 9, 'light rim'); for (const k of ['key', 'rim']) if (layer.light[k] !== undefined) vector(layer.light[k], 3, 12, 'light'); if (layer.light.power !== undefined) number(layer.light.power, .2, 8, 'light power'); if (layer.light.reach !== undefined) number(layer.light.reach, .8, 6, 'light reach'); if (layer.light.back !== undefined && layer.light.back !== true) fail('light back'); }
  if (layer.words !== undefined) { if (!Array.isArray(layer.words) || layer.words.length > limits.words) fail('words'); for (const w of layer.words) { if (!Array.isArray(w) || w.length !== 4 || !(Number.isInteger(w[0]) && w[0] >= 0 && w[0] < layer.cast.length) || typeof w[3] !== 'string' || w[3].length > 60) fail('word'); number(w[1], 0, limits.seconds, 'word time'); number(w[2], w[1], limits.seconds, 'word time'); } }
  return layer;
}

// What must be sewn or rehearsed before a scene can be drawn. Names are the same in the
// browser and in the workshop, so either side can ask.
const hash = text => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0'); };
const moves = ['at', 'walk', 'prop', 'left', 'right', 'look', 'bow', 'slant', 'mood', 'beats', 'breeze', 'seed'];
export function rehearsal(layer, index, seconds) {
  const a = layer.cast[index], act = Object.fromEntries(moves.filter(k => a[k] !== undefined && (a.person || k !== 'mood' && k !== 'beats')).map(k => [k, a[k]])), words = (layer.words ?? []).filter(w => w[0] === index).map(w => [0, w[1], w[2], '']);
  return {kind: 'drape', ...(a.person ? {person: a.person} : {who: a.who}), place: levelOf(layer.place), seconds, act, words};
}
export const nameOf = need => need.kind === 'body' ? 'body-' + identity(need) : 'drape-' + identity(need) + '-' + hash(JSON.stringify([need.place, need.seconds, need.act, need.words]));
export function needsOf(scene) {
  const layer = scene?.graph?.layers.find(l => l.space === 'realm'); if (!layer) return [];
  const seconds = scene.params.seconds, list = layer.cast.flatMap((a, i) => {
    const body = {kind: 'body', ...(a.person ? {person: a.person} : {who: a.who})};
    return araOf(a.who) ? [body] : [body, rehearsal(layer, i, seconds)];
  });
  return [...new Map(list.map(need => [nameOf(need), need])).values()];
}
// A request from a page is checked like a scene, because it is turned into work.
export function checkNeed(need) {
  only(need, ['kind', 'who', 'person', 'place', 'seconds', 'act', 'words'], 'request'); if (need.person !== undefined) { if (need.who !== undefined) fail('request'); checkLook(need.person); } else if (!Object.hasOwn(actors, need.who)) fail('actor');
  if (need.kind === 'body') { only(need, ['kind', 'who', 'person'], 'request'); return need; } if (araOf(need.who) || need.kind !== 'drape' || !Number.isInteger(need.seconds) || need.seconds < 1 || need.seconds > limits.seconds || !need.act || typeof need.act !== 'object') fail('request');
  checkRealm({space: 'realm', place: need.place, cast: [{...(need.person ? {person: need.person} : {who: need.who}), ...need.act}], camera: [{t: 0, eye: [0, 1, 3], look: [0, 1, 0], fov: 30}], words: need.words}); return need;
}
// How someone carries themselves: stoop, sway of the hips, and how tall they stand.
const stoops = {elder: .155}, still = {seller: .3, guard: .6, elder: .6}, sways = {mother: 1.4};
export const mannerOf = a => a.person ? resolve(a.person).manner : {stoop: stoops[a.who] ?? 0, hip: sways[a.who] ?? still[a.who] ?? 1, tall: a.who === 'elder' ? .98 : 1};
