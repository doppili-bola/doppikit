import { Ansis } from 'ansis';
import cliTruncate from 'cli-truncate';
import stringWidth from 'string-width';
import wrapAnsi from 'wrap-ansi';
import { spinnerFrames, symbols } from './symbols.js';
import { columns } from './terminal.js';

type Paint = (text: string) => string;

const ansis = new Ansis();

/**
 * Truecolor hex values, approximated by ansis on 256-color terminals.
 * With 16 colors, the user's own palette is used, so light themes stay readable.
 */
const paint = (hex: string, basic: 'magenta' | 'cyan' | 'green' | 'yellow' | 'red' | 'gray'): Paint =>
  ansis.level >= 2 ? ansis.hex(hex) : ansis[basic];

export const theme = {
  brand: paint('#8B5CF6', 'magenta'),
  active: paint('#22D3EE', 'cyan'),
  success: paint('#34D399', 'green'),
  warning: paint('#FBBF24', 'yellow'),
  error: paint('#FB7185', 'red'),
  muted: paint('#94A3B8', 'gray'),
  bold: ansis.bold as Paint,
  inverse: ansis.inverse as Paint,
  colorless: ansis.level === 0,
  symbols,
  spinnerFrames,
} as const;

export const width = (text: string): number => stringWidth(text);

export const truncate = (text: string, max: number): string =>
  max <= 0 ? '' : cliTruncate(text, max, { truncationCharacter: symbols.ellipsis });

export const wrap = (text: string, max: number): string[] =>
  wrapAnsi(text, Math.max(1, max), { hard: true, trim: false }).split('\n');

export const pad = (text: string, size: number): string => text + ' '.repeat(Math.max(0, size - width(text)));

/** A line hanging off the vertical connector. Never wider than the terminal. */
export const rail = (text = '', color: Paint = theme.muted): string =>
  text === '' ? color(symbols.bar) : truncate(`${color(symbols.bar)}  ${text}`, columns());

export function duration(ms: number): string {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}
