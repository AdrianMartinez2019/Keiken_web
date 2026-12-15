/**
 * Brand accent sequence for colour-mixing repeated items (service rows, steps, stats…).
 * `ink` is the text colour that reads on `color` when it is used as a fill
 * (white on Keiken Violet 6.6:1; graphite on the lighter accents ≥ 5.6:1).
 * Values reference the palette tokens in tokens.css.
 */
export const ACCENTS = [
  { color: 'var(--keiken-violet)', ink: '#ffffff' },
  { color: 'var(--orange)', ink: 'var(--graphite)' },
  { color: 'var(--amber)', ink: 'var(--graphite)' },
  { color: 'var(--pink)', ink: 'var(--graphite)' },
  { color: 'var(--lavender)', ink: 'var(--graphite)' },
] as const;

export const accent = (i: number) => ACCENTS[i % ACCENTS.length];
