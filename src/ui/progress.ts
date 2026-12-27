import { columns } from './terminal.js';
import { theme } from './theme.js';

/** A bar that only ever reflects finished tasks. */
export function progressBar(done: number, total: number, suffix: string): string {
  const count = `${done}/${total}`;
  const size = Math.min(28, columns() - 3 - count.length - suffix.length - 4);
  const text = `${count}  ${theme.muted(suffix)}`;
  if (size < 6) return text;
  const filled = Math.round((done / total) * size);
  return `${theme.brand(theme.symbols.filled.repeat(filled))}${theme.muted(theme.symbols.empty.repeat(size - filled))}  ${text}`;
}
