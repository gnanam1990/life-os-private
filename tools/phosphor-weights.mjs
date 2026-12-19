// Vite build plugin for the web app. Each Phosphor icon module ships all six weights; the app
// draws only the weights in ICON_WEIGHTS (the design-rules test refuses any other `weight=`), so
// the build drops the rest, about half of the icon bytes in every chunk.

export const ICON_WEIGHTS = ['regular', 'bold', 'fill'];

const DEFS = /@phosphor-icons[\\/]react[\\/]dist[\\/]defs[\\/][^\\/]+\.es\.js$/;
const ENTRY = /\n {2}\[\n {4}"(\w+)",\n/g;
const ALL_WEIGHTS = 6;

/**
 * Keeps only the listed weights in one icon definition. Returns the source unchanged when its
 * shape is not the expected `new Map([["weight", element], ...]);`, so an upstream format change
 * costs bytes, never an icon.
 * @param {string} source
 * @param {readonly string[]} keep
 */
export function keepWeights(source, keep) {
  const starts = [...source.matchAll(ENTRY)];
  if (starts.length !== ALL_WEIGHTS) return source;
  const end = source.lastIndexOf('\n]);');
  if (end === -1 || end < (starts.at(-1)?.index ?? 0)) return source;
  const parts = starts.map((m, i) => ({
    weight: m[1],
    text: source.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : end).replace(/,\s*$/, ''),
  }));
  const kept = parts.filter((p) => keep.includes(p.weight));
  if (kept.length !== keep.length) return source;
  return `${source.slice(0, starts[0].index)}${kept.map((p) => p.text).join(',')}${source.slice(end)}`;
}

/** @param {readonly string[]} [keep] @returns {import('vite').Plugin} */
export function phosphorWeights(keep = ICON_WEIGHTS) {
  return {
    name: 'lifeos-phosphor-weights',
    apply: 'build',
    transform(code, id) {
      if (!DEFS.test(id)) return null;
      const next = keepWeights(code, keep);
      return next === code ? null : { code: next, map: null };
    },
  };
}
