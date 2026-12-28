// Speech for the Ara blend shapes. Use timed letters if available, otherwise
// divide each word by its sound classes. All sampling is in seconds.
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => clamp(x)**2 * (3 - 2*clamp(x));
const shapes = {
  // jaw, lip rounding, spreading, lip seal, upper lip lift
  a: [.52, 0, .10, 0, .04], i: [.16, 0, .59, 0, .07],
  e: [.28, .02, .34, 0, .04], o: [.33, .65, 0, 0, 0],
  u: [.14, .87, 0, 0, 0], m: [0, 0, 0, .63, 0],
  f: [.066, 0, .12, .26, .16], s: [.086, .01, .27, 0, .13],
  t: [.125, .04, .11, 0, .04], k: [.17, .02, .04, 0, 0]
};
function sound(c) {
  if ('aiueo'.includes(c)) return c;
  if ('mbp'.includes(c)) return 'm';
  if ('fv'.includes(c)) return 'f';
  if ('szcj'.includes(c)) return 's';
  if ('tdnrl'.includes(c)) return 't';
  return 'k';
}
export function speechLevel(levels,t) {
  if(!levels)return 1;
  const i=t*30-levels.offset,j=Math.floor(i);
  const a=levels.samples[j]??0,b=levels.samples[j+1]??0;
  return a+(b-a)*(i-j);
}
export function araSpeech(words) {
  const keys = [];
  for (const [, from, to, word] of words) {
    const letters = word.toLowerCase().match(/[a-z]/g) ?? [];
    const sizes = letters.map(c => 'aiueo'.includes(c) ? 1.6 : .87);
    const sum = sizes.reduce((a,b) => a+b, 0);
    let at = from;
    letters.forEach((c,i) => {
      const len = (to-from)*sizes[i]/sum;
      if (len > 0) keys.push([at, at+len, sound(c)]);
      at += len;
    });
  }
  return (t, volume = 1) => {
    const mix = [0,0,0,0,0];
    let total = 0, closure = 0, accent = 0;
    for (const [a,b,id] of keys) {
      if (t < a-.16 || t > b+.14) continue;
      const center = (a+b)*.5 - .017; // lip motion leads the sound slightly
      const distance = Math.max(0, Math.abs(t-center) - (b-a)*.26);
      const w = ease(1 - distance/(.056+(b-a)*.29));
      if (id === 'm') closure = Math.max(closure, ease(1 - distance/.062));
      if (id === 'a' || id === 'o') accent = Math.max(accent, ease(1-Math.abs(t-center)/.145));
      total += w;
      for (let k=0; k<5; k++) mix[k] += shapes[id][k]*w;
    }
    const [jaw,purse,spread,seal,lift] = mix.map(v => v / Math.max(1,total));
    const gain = .42 + .58*Math.sqrt(clamp(volume));
    const open = 1-ease(closure*1.5);
    return {
      active: clamp(total), accent: accent*gain,
      face: {'mouth-open': jaw*gain*open, 'mouth-pursing': purse*open,
        'mouth-retraction': spread*open, 'mouth-compression': Math.max(seal, closure*.63),
        'mouth-upward-retraction': lift*open}
    };
  };
}
