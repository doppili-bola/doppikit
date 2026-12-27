import { columns } from './terminal.js';
import { pad, theme, truncate, width, wrap } from './theme.js';

export type Field = [label: string, value: string];

/** Aligned label/value lines. Long values wrap under their own column. */
export function fields(entries: Field[], max: number): string[] {
  const label = Math.max(...entries.map(([name]) => width(name))) + 2;
  return entries.flatMap(([name, value]) =>
    wrap(value, max - label).map((part, i) => theme.muted(pad(i === 0 ? name : '', label)) + part.trimStart()),
  );
}

/** A rounded box sized to its content and capped at the terminal width. */
export function panel(title: string, body: (max: number) => string[], options: { indent?: number; color?: (text: string) => string } = {}): string[] {
  const { symbols: s } = theme;
  const color = options.color ?? theme.muted;
  const max = Math.min(76, columns() - (options.indent ?? 0)) - 4;
  const lines = body(max).flatMap((text) => wrap(text, max));
  const heading = truncate(title, max - 2);
  const inner = Math.max(width(heading) + 2, ...lines.map(width));
  return [
    `${color(s.tl + s.h)} ${theme.bold(heading)} ${color(s.h.repeat(inner - width(heading) - 1) + s.tr)}`,
    ...['', ...lines, ''].map((text) => `${color(s.bar)} ${pad(text, inner)} ${color(s.bar)}`),
    color(s.bl + s.h.repeat(inner + 2) + s.br),
  ];
}
