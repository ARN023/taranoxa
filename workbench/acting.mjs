// How a character performs: what the body does, what the face feels, and in which
// order they change. Eyes move first, then the head, then the body, after a small
// wind-up. Nothing here draws. styles.mjs turns a performance into a picture.
const num = Number.isFinite;
export const add = (a, b) => num(a) && num(b) ? a + b : a === 0 ? b : b === 0 ? a : ['+', a, b];
export const sub = (a, b) => num(a) && num(b) ? a - b : b === 0 ? a : ['-', a, b];
export const mul = (a, b) => num(a) && num(b) ? a * b : a === 0 || b === 0 ? 0 : a === 1 ? b : b === 1 ? a : ['*', a, b];
export const sin = a => num(a) ? Math.sin(a) : ['sin', a];
export const max = (a, b) => num(a) && num(b) ? Math.max(a, b) : ['max', a, b];
export const min = (a, b) => num(a) && num(b) ? Math.min(a, b) : ['min', a, b];
const abs = a => ['abs', a];
const mix = (a, b, p) => num(a) && num(b) && Math.abs(a - b) < .004 ? b : JSON.stringify(a) === JSON.stringify(b) ? b : add(a, mul(sub(b, a), p));

// Moods. lid opens the eye, brow raises it, tilt angers it, arc bends a closed eye.
const calm = {lid: .92, x: .16, y: 0, pupil: 1, brow: 0, tilt: 0, smile: .4, open: 0, blush: .12, arc: 0, tear: 0, grit: 0, round: 0};
const feelings = {
  calm: {name: 'Tenang', pace: 1, face: {}, body: {}, heat: .25},
  happy: {name: 'Senang', pace: 1.12, face: {lid: .8, brow: .45, smile: 1, open: .25, blush: .6, pupil: 1.12, arc: 1}, body: {lean: -.04, nod: -.06, bounce: .02}, heat: .5},
  sad: {name: 'Sedih', pace: .62, face: {lid: .58, y: .55, brow: .5, tilt: -1, smile: -.75, blush: .1, arc: -1, tear: 1}, body: {lean: .13, nod: .24, droop: .16}, heat: .62},
  angry: {name: 'Marah', pace: 1.2, face: {lid: .74, brow: -.75, tilt: 1.15, smile: -.7, open: .1, blush: .5, pupil: .8, grit: 1}, body: {lean: .12, nod: .08, shake: .004}, heat: .85},
  scared: {name: 'Takut', pace: 1.3, face: {lid: 1.28, brow: .95, tilt: -.75, smile: -.45, open: .34, blush: 0, pupil: .58, round: .45}, body: {lean: -.09, nod: .04, shake: .012, droop: -.1}, heat: .86},
  shocked: {name: 'Kaget', pace: 1.2, face: {lid: 1.36, brow: 1.25, tilt: -.2, smile: -.1, open: .72, blush: 0, pupil: .62, round: 1}, body: {lean: -.12, nod: -.08}, heat: .92},
  love: {name: 'Jatuh hati', pace: .8, face: {lid: .76, brow: .4, tilt: -.25, smile: .85, blush: 1, pupil: 1.35, arc: 1}, body: {lean: .03, nod: .05, sway: .03}, heat: .58},
  worried: {name: 'Khawatir', pace: .9, face: {lid: 1, y: .1, brow: .6, tilt: -.85, smile: -.35, pupil: .86}, body: {lean: .04, nod: .08}, heat: .55},
  determined: {name: 'Bertekad', pace: 1.1, face: {lid: .8, brow: -.4, tilt: .75, smile: .1, pupil: .95}, body: {lean: .05, nod: -.07}, heat: .72},
  tired: {name: 'Lelah', pace: .55, face: {lid: .42, y: .3, brow: -.05, tilt: -.35, smile: -.25, arc: -1}, body: {lean: .16, nod: .2, droop: .12}, heat: .42},
  curious: {name: 'Penasaran', pace: .95, face: {lid: 1.08, x: .5, y: -.35, brow: .7, smile: .15, pupil: 1.1}, body: {nod: -.05, tiltHead: .09}, heat: .42},
  proud: {name: 'Bangga', pace: .95, face: {lid: .72, brow: .35, smile: .85, blush: .4, arc: 1}, body: {lean: -.07, nod: -.13}, heat: .55},
};
export const moods = Object.entries(feelings).map(([id, {name}]) => ({id, name}));
export const isMood = id => Object.hasOwn(feelings, id);
export const heatOf = mood => feelings[mood]?.heat ?? .3;
// What an action feels like when the story does not say.
const natural = {sad: 'sad', scared: 'scared', cheer: 'happy', dance: 'happy', love: 'love', hug: 'love', scold: 'angry', think: 'curious', fight: 'determined', fall: 'shocked', run: 'determined', flex: 'proud', jump: 'happy',
  fly: 'determined', point: 'curious', wave: 'happy', sleep: 'calm', read: 'calm', eat: 'happy', stagger: 'calm', float: 'calm', shrink: 'tired', ball: 'calm', grow: 'happy'};
export const moodFor = action => natural[action] ?? 'calm';
// How company reacts to whoever leads.
export const answer = {angry: 'worried', sad: 'worried', scared: 'scared', happy: 'happy', love: 'love', shocked: 'shocked', worried: 'worried', proud: 'happy', determined: 'curious', curious: 'curious', tired: 'worried', calm: 'calm'};

// Limbs are [swing forward, out from the body, bend, bend outward] in radians.
export function pose(action, {phase = 0, mood = moodFor(action), prior, fresh = false, speaking = true} = {}) {
  const feel = feelings[mood] ?? feelings.calm, {pace} = feel, b = feel.body;
  const wave = (speed, shift = 0) => sin(add(mul('beat', speed * pace), shift + phase));
  const steady = (speed, shift = 0) => sin(add(mul('t', speed), shift + phase));
  const droop = b.droop ?? 0;
  const rest = {armL: [.05 + droop * .4, .14 - droop * .5, .15], armR: [.05 + droop * .4, .14 - droop * .5, .15], legL: [0, .06, 0], legR: [0, .06, 0], x: 0, up: 0,
    lean: mul(.02, wave(1.8)), nod: mul(.03, wave(1.3)), roll: 0, cock: 0, turn: .3, breath: mul(.013, wave(2.6)), squash: 0, size: 1, face: {}};
  const reachOf = droop > .1 ? .68 : 1;
  const stride = (speed, reach, knee, arm, elbow) => ({
    legL: [mul(reach * reachOf, wave(speed)), .03, mul(knee, max(0, wave(speed, Math.PI / 2)))],
    legR: [mul(-reach * reachOf, wave(speed)), .03, mul(-knee, min(0, wave(speed, Math.PI / 2)))],
    armL: [mul(-arm * reachOf, wave(speed)), .1, elbow], armR: [mul(arm * reachOf, wave(speed)), .22, elbow],
    up: mul(.05 * reach, abs(wave(speed))), squash: mul(-.03 * reach, sin(add(mul('beat', speed * pace * 2), phase))), turn: .84});
  // Speech is uneven: syllables of different size, and quiet once the line is said.
  const syllables = max(0, add(.2, add(mul(.44, steady(8.7)), mul(.32, steady(13.9, 1)))));
  const voice = speaking ? mul('say', syllables) : 0;
  // Drying up and coming back take a moment, and hold through a cut.
  const settle = 'dry';
  const tucked = p => ({armL: [mul(.6, p), sub(.14, mul(.3, p)), add(.15, mul(.7, p))], armR: [mul(.6, p), sub(.14, mul(.3, p)), add(.15, mul(.7, p))], legL: [mul(1.3, p), .08, mul(1.7, p)], legR: [mul(1.3, p), .08, mul(1.7, p)]});
  const poses = {
    idle: {},
    walk: {...stride(6.4, .55, .8, .5, .3), lean: .05, travel: 1},
    run: {...stride(11, .95, 1.5, .95, 1.4), lean: .24, travel: 2.2, face: {open: .32}},
    jump: {up: mul(.62, abs(wave(3.4))), squash: mul(.1, wave(6.8, -1.2)), armL: [.2, 2.3, .2], armR: [.2, 2.3, .2], legL: [mul(.5, abs(wave(3.4))), .1, mul(.9, abs(wave(3.4)))],
      legR: [mul(.2, abs(wave(3.4))), .1, mul(1.2, abs(wave(3.4)))], face: {open: .7}},
    wave: {armR: [0, 2.45, 0, mul(.45, wave(9))], nod: mul(.06, wave(3)), cock: .07, face: {open: voice}},
    talk: {armR: [add(.55, mul(.2, wave(3.1))), .2, add(1.1, mul(.35, wave(4.3)))], armL: [mul(.2, add(1, wave(2.3))), .16, add(.5, mul(.3, wave(2.9, 1)))],
      nod: add(mul(.05, wave(4)), mul(.03, wave(6.7, 2))), cock: mul(.04, wave(1.9)), face: {open: voice}},
    think: {armR: [.62, -.12, 2.15], armL: [.5, -.1, 1.35], nod: add(.08, mul(.04, wave(1.4))), cock: .08, emote: 'question', turn: .5},
    sad: {armL: [.1, .04, .1], armR: [.1, .04, .1], nod: add(.05, mul(.03, wave(5.2))), up: -.015, breath: mul(.024, wave(4.4))},
    cheer: {armL: [0, add(2.55, mul(.22, wave(9))), .1], armR: [0, add(2.55, mul(-.22, wave(9))), .1], up: mul(.16, abs(wave(6))), squash: mul(.07, wave(12, -1.2)), emote: 'spark', face: {open: .9, lid: .02}},
    dance: {x: mul(.12, wave(4.6)), roll: mul(.09, wave(4.6)), cock: mul(-.1, wave(4.6)), armL: [0, add(1.45, mul(.85, wave(4.6))), .2, mul(.5, wave(4.6))], armR: [0, add(1.45, mul(-.85, wave(4.6))), .2, mul(-.5, wave(4.6))],
      legL: [mul(.3, max(0, wave(4.6))), .12, mul(.7, max(0, wave(4.6)))], legR: [mul(-.3, min(0, wave(4.6))), .12, mul(-.7, min(0, wave(4.6)))], up: mul(.05, abs(wave(4.6))), squash: mul(.05, wave(9.2, -1)), emote: 'note', face: {open: .45, lid: .02}},
    sleep: {lying: true, emote: 'sleep', breath: mul(.03, wave(1.5)), armL: [.1, .1, .1], armR: [.3, 0, .9], face: {lid: 0, arc: -1, smile: .15, open: mul(.12, add(1, wave(1.5))), tear: 0}},
    sit: {seat: true, up: -.34, legL: [1.45, .06, 1.45], legR: [1.45, .1, 1.45], armL: [.55, .06, .5], armR: [.55, .06, .5], turn: .7},
    point: {armR: [1.5, -.02, .05], lean: .04, turn: .75, emote: 'alert', face: {x: .95, open: mul(.7, voice)}},
    fight: {turn: 1, lean: .1, legL: [.5, .05, .3], legR: [-.45, .05, .1], armL: [1.1, 0, 1.35], armR: [add(1, mul(.5, max(0, wave(8)))), 0, sub(1.5, mul(1.4, max(0, wave(8))))], emote: 'impact', x: mul(.05, wave(8)), face: {open: mul(.35, max(0, wave(8))), grit: 1}},
    fall: {tumble: true, armL: [0, 2.1, .3], armR: [.2, .7, .3], legL: [.6, .1, .5], legR: [-.1, .1, .7], emote: 'alert'},
    scared: {armL: [1.1, -.15, 1.75], armR: [1.1, -.15, 1.75], legL: [.15, .02, .4], legR: [.05, .02, .4], up: -.05, emote: 'sweat', face: {open: add(.4, mul(.14, steady(20)))}},
    read: {armL: [.85, -.12, 1], armR: [.85, -.12, 1], nod: .16, prop: 'book', turn: .55, face: {x: mul(.45, steady(1.7)), y: .75, lid: .7}},
    work: {desk: true, armL: [.8, 0, add(.75, mul(.12, wave(13)))], armR: [.8, 0, add(.75, mul(.12, wave(13, 1.6)))], nod: .08, turn: .8, face: {x: .6, y: .45}},
    fly: {hover: true, up: add(.55, mul(.09, wave(2.2))), roll: 1.05, armR: [2.95, 0, .05], armL: [-.2, .1, .1], legL: [-.1, .04, .15], legR: [-.25, .04, .3], nod: -.65, turn: 1.05, travel: 1.6},
    scold: {armL: [.2, .95, 1.55, -1.1], armR: [add(1.35, mul(.22, wave(9))), .1, .35], up: mul(.03, abs(wave(9))), nod: mul(.07, wave(9)), emote: 'steam', turn: .55, face: {open: add(mul(.8, voice), .1)}},
    stagger: {legL: [mul(.34, wave(3.2)), .05, .12], legR: [mul(-.34, wave(3.2)), .05, .12], armL: [add(1.35, mul(.1, wave(3.2))), .02, .12], armR: [add(1.5, mul(-.1, wave(3.2))), .02, .05], roll: mul(.07, wave(1.6)), nod: add(.16, mul(.1, wave(1.6))), cock: mul(.12, wave(1.6, 1)), travel: 1, turn: .8, face: {lid: 1.1, pupil: .6, open: .5, smile: -.3}},
    flex: {armL: [0, 1.5, 0, 1.75], armR: [0, 1.5, 0, 1.75], up: mul(.03, abs(wave(4))), nod: mul(.08, wave(2)), emote: 'spark'},
    eat: {armR: [add(.75, mul(.12, wave(3))), -.1, add(1.75, mul(.2, wave(3)))], armL: [.2, .1, .4], prop: 'cup', turn: .5, face: {open: mul(.5, abs(wave(6))), y: .2}},
    float: {drift: true, up: add(.34, mul(.1, wave(1.1))), roll: mul(.22, wave(.62)), armL: [mul(.35, wave(1.3)), add(.95, mul(.2, wave(.9))), .35], armR: [mul(.35, wave(1.3, 2)), add(.95, mul(.2, wave(.9, 1))), .35],
      legL: [add(.3, mul(.22, wave(1.2, 1))), .22, .45], legR: [add(.05, mul(.22, wave(1.2, 3))), .22, .5], nod: mul(.06, wave(.8)), turn: .4},
    shrink: {size: sub(1, mul(.5, settle)), ...tucked(settle), up: mul(-.3, settle), face: {lid: sub(.9, mul(.9, settle)), arc: -1, smile: -.2, open: 0, brow: .3, tilt: -.6}},
    ball: {size: .5, ...tucked(1), up: -.3, breath: mul(.02, wave(.7)), nod: .1, face: {lid: 0, arc: -1, smile: .05, open: 0, tear: 0, blush: 0}},
    grow: {size: add(.5, mul(.5, settle)), ...tucked(sub(1, settle)), up: mul(-.3, sub(1, settle)), squash: mul(.05, mul(settle, wave(7))), face: {lid: mul(1.05, settle), smile: mul(.8, settle), arc: 0}},
    hug: {armL: [1.18, -.12, .5], armR: [1.3, -.16, .42], lean: .07, nod: .1, cock: .1, roll: mul(.025, wave(1.6)), turn: 1.05, face: {lid: .02, arc: 1, open: 0}},
    love: {armL: [.95, -.35, 1.7], armR: [.95, -.35, 1.7], up: mul(.03, abs(wave(3))), roll: mul(.05, wave(3)), cock: .08, emote: 'heart'},
  };
  const chosen = poses[action];
  if (!chosen) throw Error('Pilih aksi yang tersedia.');
  const p = {...rest, ...chosen};
  p.lean = add(p.lean, b.lean ?? 0); p.nod = add(p.nod, b.nod ?? 0); p.cock = add(p.cock, b.tiltHead ?? 0);
  if (b.shake) p.x = add(p.x, mul(b.shake, steady(46)));
  if (b.bounce && !p.travel) p.up = add(p.up, mul(b.bounce, abs(wave(3.1))));
  if (b.sway) p.roll = add(p.roll, mul(b.sway, wave(1.7)));
  if (p.lying) Object.assign(p, {lean: 0, nod: 0, cock: 0});
  // Small glances keep a held face alive.
  const glance = mul(.1, sin(mul(['floor', add(mul('t', .85), phase)], 9.1)));
  let face = {...calm, ...feel.face, ...chosen.face};
  face.x = add(face.x, glance);
  if (fresh) {
    // Arrive from how they were a moment ago. The body winds up before it commits.
    const was = {...calm, ...(feelings[prior] ?? feelings.calm).face}, before = feelings[prior]?.body ?? {};
    const lids = {lid: 'gaze', x: 'gaze', y: 'gaze', pupil: 'gaze', brow: 'gaze', tilt: 'gaze'};
    face = Object.fromEntries(Object.entries(face).map(([key, value]) => [key, ['grit', 'arc', 'round'].includes(key) ? value : mix(was[key], value, lids[key] ?? 'look')]));
    p.nod = mix(before.nod ?? 0, p.nod, 'look'); p.cock = mix(0, p.cock, 'look');
    if (!['lying', 'seat', 'hover', 'tumble', 'desk', 'travel', 'drift'].some(key => p[key])) {
      for (const key of ['armL', 'armR', 'legL', 'legR']) p[key] = Array.from({length: 4}, (_, i) => mix(rest[key][i] ?? 0, p[key][i] ?? 0, 'act')).filter((v, i) => i < 3 || v !== 0);
      p.lean = mix(before.lean ?? 0, p.lean, 'act'); p.up = mul(p.up, 'act'); p.roll = mul(p.roll, 'act'); p.x = mul(p.x, 'act');
      p.squash = add(mul(p.squash, 'act'), mul(.05, sub(1, abs(sub(mul(2, 'look'), 1)))));
    }
  }
  // Blinks come at uneven moments, and never while the eyes are shut.
  const blink = max(.06, min(1, mul(9, abs(sin(add(mul('t', .93), 1 + phase * 1.3))))));
  p.face = {...face, lid: num(face.lid) && face.lid < .2 ? face.lid : mul(face.lid, blink)};
  return p;
}

// Bindings that time a performance. from is when the shot begins inside its scene.
export function cues(seconds, from, speech) {
  const at = frame => Math.min(.999, Math.max(0, (from + frame) / (seconds * 30 - 1)));
  const track = (...keys) => { const list = []; for (const [frame, value] of keys) { const u = at(frame); if (!list.length || u > list.at(-1)[0] + 1e-4) list.push([+u.toFixed(5), value]); else list.at(-1)[1] = value; } return {keys: list.length > 1 ? list : [[0, list[0][1]], [1, list[0][1]]], ease: 'smooth'}; };
  return [['dry', ['sin', ['*', 1.5708, ['clamp', ['/', ['-', 't', .35], 1.5], 0, 1]]]], ['gaze', track([1, 0], [6, 1.06], [9, 1])], ['look', track([4, 0], [7, -.1], [14, 1.08], [19, 1])], ['act', track([7, 0], [11, -.14], [19, 1.12], [26, .97], [31, 1])],
    ['say', track([2, 1], [Math.max(6, speech), 1], [Math.max(6, speech) + 5, 0])]];
}
export const paceOf = mood => feelings[mood]?.pace ?? 1;
// The same uneven syllables that open the mouth, for anything that needs to match it.
export const syllable = t => Math.max(0, .2 + .44 * Math.sin(8.7 * t) + .32 * Math.sin(13.9 * t + 1));
