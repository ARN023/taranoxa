// A small drawn face for a menu: the haircut, the shades, the hat and the clothes of a described
// person. Sewing somebody takes seconds, and a list of names should show who is meant at once.
import {items} from '../src/realm/look.js';

const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const long = new Set(['long', 'waves', 'fringe', 'shoulder']), swept = new Set(['part', 'slick', 'crop', 'buzz', 'bun', 'pony', 'curtain']);
export function badge(look) {
  const {skin = '#e6b898', hair, wear, sex, age = .1, beard, iris = '#3a2a24'} = look, tint = hair?.color ?? '#2b211e', shade = mix(tint, '#000000', .28), piece = slot => wear.find(x => items[x.item].slot === slot), over = piece('over') ?? piece('top'), under = piece('top'), hat = piece('hat'), veil = hat?.item === 'hijab', cut = hair?.cut, dark = mix(skin, '#5a2a2a', .22), p = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`, ring = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`, out = [`<rect width="64" height="64" fill="#2a2350"/>`];
  const cloth = veil ? hat.color ?? '#bda27a' : null; if (veil) out.push(p('M11 40Q7 6 32 6Q57 6 53 40L58 64H6Z', cloth)); else if (long.has(cut)) out.push(p('M13 30Q12 7 32 7Q52 7 51 30L53 57H11Z', shade)); else if (cut === 'bob') out.push(p('M13 28Q12 7 32 7Q52 7 51 28L50 45H14Z', shade)); else if (cut === 'twin') out.push(ring(9, 36, 6, 13, shade), ring(55, 36, 6, 13, shade)); else if (cut === 'bun') out.push(ring(32, 8, 7, 6, shade));
  if (!veil) out.push(p('M8 64Q10 50 32 49Q54 50 56 64Z', over.color ?? '#8a8d92'), ...(under && under !== over ? [p('M26 50L32 64L38 50Z', under.color ?? '#e9e6df')] : []), p('M27 40h10v9q-5 5-10 0z', dark));
  out.push(p('M17 28Q17 45 32 48Q47 45 47 28Q47 13 32 13Q17 13 17 28Z', skin), ring(25, 32, 2.9, 4, mix(iris, '#1a1010', .35)), ring(39, 32, 2.9, 4, mix(iris, '#1a1010', .35)), ring(24.2, 30.4, 1.1, 1.3, '#ffffff'), ring(38.2, 30.4, 1.1, 1.3, '#ffffff'), `<path d="M29 41q3 2.2 6 0" stroke="#9a4a44" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
  if (['long', 'full', 'short'].includes(beard)) out.push(p(beard === 'long' ? 'M20 38Q32 45 44 38Q43 58 32 62Q21 58 20 38Z' : 'M19 36Q32 44 45 36Q43 48 32 50Q21 48 19 36Z', tint)); if (beard && beard !== 'stubble') out.push(p('M24 38.5Q32 34.5 40 38.5Q32 40.5 24 38.5Z', mix(tint, '#ffffff', .12)));
  if (veil) out.push(p('M14 34Q12 11 32 11Q52 11 50 34Q47 19 32 18Q17 19 14 34Z', mix(cloth, '#ffffff', .10)));
  else if (cut && cut !== 'bald') out.push(swept.has(cut) ? p('M15 29Q13 8 32 7Q51 8 49 29Q47 19 40 18Q28 21 20 18Q17 21 15 29Z', tint) : p('M14 33Q12 7 32 7Q52 7 50 33Q48 24 44 21Q41 27 36 22Q32 28 27 22Q22 28 20 22Q16 25 14 33Z', tint));
  if (age > .72) out.push(`<path d="M20 24q5-2 9 0M35 24q5-2 9 0" stroke="${mix(tint, '#ffffff', .2)}" stroke-width="1.6" fill="none"/>`); void sex;
  const c = hat?.color ?? '#8a7443'; if (hat && !veil) out.push({beanie: p('M13 25Q12 5 32 5Q52 5 51 25Q32 19 13 25Z', c), cap: p('M14 22Q13 6 32 6Q51 6 50 22L58 26Q32 17 14 22Z', c), blangkon: p('M14 22Q14 7 32 7Q50 7 50 22Q32 15 14 22Z', c), caping: p('M32 1L63 23Q32 15 1 23Z', c), helm: p('M16 20Q16 5 32 5Q48 5 48 20L58 25Q32 18 6 25Z', '#7a8088'), hood: p('M9 44Q5 3 32 3Q59 3 55 44Q53 16 32 15Q11 16 9 44Z', c)}[hat.item] ?? '');
  if (piece('face')) out.push(`<g fill="none" stroke="#1b1a1d" stroke-width="1.6"><circle cx="25" cy="32" r="6"/><circle cx="39" cy="32" r="6"/><path d="M31 31h2"/></g>`);
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${out.join('')}</svg>`);
}
