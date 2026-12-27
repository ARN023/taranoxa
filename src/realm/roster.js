// Stable asset IDs are shared by the director, gallery and offline renderer.
// Eye heights are measured from the bind pose, in metres.
export const roster = [
  ['raka', 'Raka', 'teen', 'Rompi taktis', 1.67, 'street', 'plain', 'sore'],
  ['naya', 'Naya', 'woman', 'Setelan kantor', 1.565, 'cafe', 'warm', 'pagi'],
  ['bimo', 'Bimo', 'boy', 'Jersey bola', 1.176, 'park', 'plain', 'pagi'],
  ['dimas', 'Dimas', 'man', 'Kalcer · baggy jeans', 1.603, 'street', 'warm', 'sore'],
  ['jati', 'Jati', 'man', 'Hoodie marun', 1.649, 'rooftop', 'neon', 'malam'],
  ['surya', 'Surya', 'grandpa', 'Mantel lusuh', 1.597, 'alley', 'warm', 'sore'],
  ['dita', 'Dita', 'woman', 'Blus garis', 1.552, 'station', 'plain', 'pagi'],
].map(([id, name, base, outfit, eyes, kind, mood, time]) => ({id, name, base, outfit, eyes, kind, mood, time}));

export const araOf = id => roster.find(person => person.id === id);
export function roleOf(actor, index = 0) {
  const selected = araOf(actor?.ara) ?? araOf(actor?.name?.toLowerCase());
  if (selected || index) return selected;
  if (['woman', 'teengirl', 'girl'].includes(actor?.base)) return araOf('naya');
  return araOf(actor?.base === 'grandpa' ? 'surya' : 'raka');
}
