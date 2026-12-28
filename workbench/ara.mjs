// Ara-specific locations refine the shared story without changing how another
// style reads a place. The fallback is a story spot, never a renderer ID.
import {roster, roleOf} from '../src/realm/roster.js';
import {spotIn} from './story.mjs';

const districts = [
  ['makam', 'street', /\b(kuburan|pemakaman|makam|tpu|cemetery|graveyard)\b/i],
  ['pasar', 'market', /\b(pasar malam|bazar|pasar kuliner|night market)\b/i],
  ['quay', 'river', /\b(tepi sungai|kanal|riverside)\b/i],
  ['halte', 'station', /\b(halte|bus stop)\b/i],
  ['court', 'park', /\b(lapangan basket|basketball court)\b/i],
  ['depot', 'street', /\b(depo|peti kemas|gudang kontainer)\b/i],
  ['plaza', 'yard', /\b(pelataran|rusun|plaza)\b/i],
];
export const districtSpot = kind => districts.find(([id]) => id === kind)?.[1];
export const districtIn = text => districts.find(([, , re]) => re.test(text))?.[0];

export function includeAra(text, cast) {
  for (const {id, name, base} of roster) {
    if (cast.length < 6 && !cast.some(p => p.name.toLowerCase() === id) && new RegExp('\\b' + id + '\\b', 'i').test(text)) {
      cast.push({name, base, ara:id});
    }
  }
}

export function directAra(parts, steps, cast) {
  const chosen = new Map(cast.filter(p => p.ara).map(p => [p.name.toLowerCase(),p.ara]));
  const explicitTime = parts.some(p => /\b(pagi|siang|malam|sore|senja|morning|night|dusk|day)\b/i.test(p));
  let district, beforeDawn = false;
  return steps.map((step,i) => {
    for (const [n,a] of step.actors.entries()) {
      const id = chosen.get(a.name.toLowerCase()) ?? roleOf(a,n)?.id;
      if (id) a.ara = id;
    }
    const home = roleOf(steps[0]?.actors[0] ?? cast[0]);
    if (!explicitTime) step.time = home.time;
    if (/\b(?:jam|pukul)\s+(?:satu|dua|tiga|empat|0?[1-4](?:[.:]\d\d)?)\s+pagi\b/i.test(parts[i])) beforeDawn=true;
    else if (/\b(pagi|siang|sore|senja|subuh|fajar|terbit|morning|day|dawn)\b/i.test(parts[i])) beforeDawn=false;
    if (beforeDawn) step.time='malam';
    const place = districtIn(parts[i]);
    if (place) district = place;
    else if (spotIn(parts[i])) district = null;
    else if (!i && !step.spot) district = home.kind;
    if (districtSpot(district)) step.spot = districtSpot(district);
    return district;
  });
}
