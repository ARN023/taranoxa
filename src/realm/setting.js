// A setting is a place written down: what kind it is, the hour, the weather, a number that
// shuffles its buildings and things, its colours and the words on its signs.
export const kinds = {
  street: 'A shopping street', alley: 'A narrow lane between houses', cafe: 'A small café', rooftop: 'A roof above the city', park: 'A city park', room: 'A bedroom', shore: 'A beach with a boardwalk', station: 'A railway platform', school: 'A classroom', village: 'A village between rice fields',
  sakura: 'A lane of cherry trees and small shops', arcade: 'A covered shopping lane with paper lamps', shrine: 'A small shrine behind red gates', tatami: 'A room with straw mats and paper doors', konbini: 'A bright little store on a corner', post: 'A small police post',
  woods: 'A path through an old forest or a bamboo grove', hamlet: 'A misty village of bamboo houses', bazaar: 'A market street with stands', gate: 'A stone gate of a walled town', stall: 'A bamboo shop by the road', hut: 'Inside a bamboo house', temple: 'A mossy stone temple',
};
export const hours = {morning: 'Early light', day: 'Bright day', dusk: 'Orange evening', night: 'Night with lamps'}, weathers = {clear: 'Clear', wet: 'After the rain', mist: 'Thin mist', rain: 'Rain', snow: 'Snow', petals: 'Falling petals'};
export const moods = ['plain', 'neon', 'warm', 'pastel', 'fairy', 'blossom', 'haze'];
// Places without a town on the horizon.
export const remote = ['shore', 'village', 'woods', 'hamlet', 'bazaar', 'gate', 'stall', 'hut', 'temple'];
export const araKinds = {
  makam: 'A cemetery road with a breakfast stall',
  pasar: 'A street market with food stalls', quay: 'A promenade on the canal', halte: 'A bus shelter on the boulevard',
  court: 'An outdoor basketball court', depot: 'A container yard', plaza: 'An apartment courtyard',
};
export const routes = {
  // half width of the walking path, floor height, far limit, pairs of lanes
  street: [0, .1, 26, 2], alley: [.92, 0, 15, 1], park: [1.05, .01, 15, 1],
  station: [1.53, .012, 19, 2], arcade: [1.08, 0, 16, 1], sakura: [1.14, 0, 17, 1],
  pasar: [1.09, 0, 22, 2], quay: [1.19, 0, 17, 2], halte: [1.12, 0, 19, 2],
  court: [2.38, 0, 13, 1], depot: [1.47, 0, 19, 1], plaza: [1.32, 0, 23, 2],
};

const allKinds = {...kinds, ...araKinds};
const fail = text => { throw Error('Setting: ' + text); };
export function checkSetting(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) fail('not a setting'); const extra = Object.keys(s).find(k => !['kind', 'hour', 'weather', 'seed', 'mood', 'full', 'wall', 'accent', 'signs', 'crowd'].includes(k)); if (extra) fail('unknown field ' + String(extra).slice(0, 30));
  const among = (v, list, what) => { if (!(Array.isArray(list) ? list.includes(v) : Object.hasOwn(list, v))) fail('unknown ' + what); }; among(s.kind, allKinds, 'kind'); if (s.hour !== undefined) among(s.hour, hours, 'hour'); if (s.weather !== undefined) among(s.weather, weathers, 'weather'); if (s.mood !== undefined) among(s.mood, moods, 'mood');
  if (s.crowd !== undefined) among(s.crowd, ['off', 'light', 'busy'], 'crowd');
  if (s.seed !== undefined && !(Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 99999)) fail('seed is 0 to 99999'); if (s.full !== undefined && !(typeof s.full === 'number' && s.full >= 0 && s.full <= 1)) fail('full is 0 to 1');
  for (const k of ['wall', 'accent']) if (s[k] !== undefined && !/^#[0-9a-f]{6}$/i.test(s[k])) fail(k + ' needs a colour like #aabbcc'); if (s.signs !== undefined && !(Array.isArray(s.signs) && s.signs.length <= 4 && s.signs.every(t => typeof t === 'string' && t.length > 0 && t.length <= 18 && !/[\u0000-\u001f<>]/.test(t)))) fail('signs are up to 4 short words'); return s;
}
const rooms = ['cafe', 'room', 'school', 'tatami', 'hut'];
export const inside = s => rooms.includes(s.kind);
// Where people stand and walk. Every kind keeps this space free.
export const stageOf = s => ({cafe: {one: [.30, -.55, -.10], two: [-.45, .95, Math.PI + .25], far: 1.5, middle: [0, .2]}, room: {one: [.25, -.35, -.10], two: [-.45, 1.05, Math.PI + .25], far: 1.4, middle: [0, .3]}, tatami: {one: [.35, -.35, -.10], two: [-.45, 1.05, Math.PI + .25], far: 1.4, middle: [0, .3]}, hut: {one: [.30, -.30, -.10], two: [-.45, 1.05, Math.PI + .25], far: 1.4, middle: [0, .3]}, school: {one: [.20, -.70, -.05], two: [-.50, .80, Math.PI + .25], far: 1.5, middle: [0, 0]}}[s.kind] ?? {one: [.40, -1.6, -.30], two: [-.85, -.25, 2.45], far: 1.9, middle: [0, -1.6]});
// Air: the sky, the lamps and how the picture is developed, for an hour and a weather.
export function airOf({kind, hour = 'day', weather = 'clear', mood = 'plain'}) {
  const base = {
    morning: {top: [.20, .34, .52], low: [.86, .72, .60], sun: [2.6, 1.7, 1.0], at: [-.5, .16], fog: '#b9b8b2', thick: .018, key: ['#fff0da', 3.0], rim: ['#ffc48a', 4.2], fill: ['#b3c4d2', '#6b604e', .95], env: .46, lamps: .25, expo: 1.12, dark: [.94, 1.0, 1.08], bright: [1.05, 1.0, .94]},
    day: {top: [.11, .27, .56], low: [.60, .74, .88], sun: [2.4, 2.2, 1.9], at: [.6, .75], fog: '#b7c7d3', thick: .010, key: ['#fff8ee', 3.3], rim: ['#ffeccf', 3.6], fill: ['#c6d8e8', '#7c7466', 1.15], env: .58, lamps: .10, expo: 1.08, dark: [.97, 1.0, 1.04], bright: [1.02, 1.0, .97]},
    dusk: {top: [.13, .13, .33], low: [1.05, .48, .26], sun: [3.4, 1.4, .55], at: [-.25, .07], fog: '#b07f70', thick: .017, key: ['#ffd9b0', 2.8], rim: ['#ff8a4a', 5.0], fill: ['#9a90b8', '#6e4c3c', .85], env: .42, lamps: 1.0, expo: 1.16, dark: [.94, .96, 1.12], bright: [1.09, 1.0, .88]},
    night: {top: [.006, .010, .030], low: [.050, .055, .110], sun: [.55, .62, .80], at: [.7, .62], fog: '#171a2c', thick: .020, key: ['#ffe2c4', 2.5], rim: ['#7fa4ff', 3.4], fill: ['#4a5680', '#2c2430', .62], env: .24, lamps: 1.6, expo: 1.26, dark: [.90, .97, 1.16], bright: [1.05, 1.0, .95]},
  }[hour], air = structuredClone(base);
  if (mood === 'neon') { air.rim = [hour === 'night' ? '#ff4fa3' : '#ff8ac0', 3.4]; air.key = [hour === 'night' ? '#cfe6ff' : air.key[0], Math.max(2.3, air.key[1])]; air.side = [-3.4, 1.5, -4.4]; air.dark = [.96, .92, 1.20]; } if (mood === 'warm') { air.bright = [1.09, 1.0, .88]; air.expo *= 1.03; } if (mood === 'blossom') { air.thick *= .6; air.expo *= hour === 'night' ? 1.0 : 1.05; air.dark = [1.05, 1.0, 1.07]; air.bright = [1.04, 1.0, .99]; air.fill = [hour === 'night' ? '#6a6aa0' : '#e6dcf0', '#b99a94', air.fill[2] * 1.35]; if (hour === 'day' || hour === 'morning') { air.top = [.13, .36, .78]; air.low = [.80, .86, .95]; air.fog = '#e3d9e4'; } } if (mood === 'pastel') { air.expo *= 1.10; air.dark = [1.03, 1.0, 1.06]; air.bright = [1.03, 1.0, 1.0]; } if (mood === 'fairy') { air.dark = [.92, 1.03, 1.10]; air.thick *= 1.5; }
  // Moist air: far things dissolve early, colours are quiet, and what light there is comes from low down.
  if (mood === 'haze') { const grey = (a, k, to) => a.map((v, i) => v + (to[i] - v) * k), n = hour === 'night'; air.thick = n ? .034 : {morning: .040, day: .028, dusk: .034}[hour]; air.top = grey(air.top, .42, n ? [.020, .030, .050] : [.24, .31, .36]); air.low = grey(air.low, .30, n ? [.06, .075, .11] : [.62, .66, .66]); air.fog = n ? '#1c2636' : {morning: '#a9ada8', day: '#a7b2b1', dusk: '#94918f'}[hour]; air.key[1] *= n ? 1 : .90; air.rim[1] *= 1.12; air.env *= .88;
    // Lamps are warm and the mist is cool. Shade leans to the mist, so a brown room is never only brown.
    if (hour === 'dusk') { air.key[0] = '#ffe4c8'; air.rim = ['#ffb48a', air.rim[1] * .82]; } air.fill = {morning: ['#a9c0c6', '#6b6a5c', 1.0], day: ['#b6ccd2', '#6f7064', 1.12], dusk: ['#83a3b6', '#5a5c56', 1.0], night: ['#4c6c92', '#2a2f3a', .74]}[hour]; air.dark = {morning: [.90, 1.01, 1.07], day: [.92, 1.01, 1.06], dusk: [.83, 1.0, 1.14], night: [.82, .99, 1.20]}[hour]; air.bright = [1.05, 1.0, .93]; air.lamps = Math.max(air.lamps, hour === 'day' ? .30 : .55); }
  if (hour === 'night') air.side ??= [-3.0, 2.0, -4.6];
  if (weather === 'mist') air.thick = Math.max(.040, air.thick * 2.6); if (weather === 'wet') { air.wet = 1; air.thick *= 1.25; air.lamps = Math.max(air.lamps, hour === 'day' ? .25 : .7); air.low = air.low.map(v => v * .96 + .02); }
  if (weather === 'rain') { const g = hour === 'night' ? .55 : .62; air.top = air.top.map(v => v * .6 + .10 * g); air.low = air.low.map((v, i) => v * .45 + [.20, .22, .25][i] * (hour === 'night' ? .25 : 1)); air.sun = air.sun.map(v => v * .12); air.thick *= 1.8; air.key[1] *= .82; air.lamps = Math.max(air.lamps, .6); air.wet = 1; } if (weather === 'snow') { air.thick *= 1.6; air.fill = ['#d4deea', '#b9bfc9', air.fill[2] * 1.1]; air.white = 1; }
  if (rooms.includes(kind)) { air.thick = .002; air.lamps = Math.max(air.lamps, .55); air.fill[2] *= 1.1; if (hour === 'dusk' || hour === 'night') { air.key[0] = '#ffe9d2'; air.bright = air.bright.map((v, i) => (v + [1.02, 1, .97][i]) / 2); } } return air;
}
