import { version } from '../version.js';
import { columns, unicode } from './terminal.js';
import { theme, truncate } from './theme.js';

const SLOGAN = 'One command. Ready to code.';

/** A do'ppi, the embroidered cap DoppiKit is named after, beside the wordmark. */
const MARK = [' ▄▄▄▄▄ ', '█ ◆ ◆ █', '▀▀▀▀▀▀▀'];
const WORD = ['█▀▄ █▀█ █▀█ █▀█ █ █▄▀ █ ▀█▀', '█▄▀ █▄█ █▀▀ █▀▀ █ █ █ █  █'];

const ASCII_MARK = [' ,---. ', '| * * |', "'-----'"];
const ASCII_WORD = [' _|  _  _  _ . |/ . _|_', '(_| (_)|_)|_)| |\\ |  |_', '       |  |'];

export function banner(): string {
  const { brand, muted, bold } = theme;
  const tag = `${muted(`v${version}`)}  ${SLOGAN}`;
  if (columns() < 42) return ['', brand(bold('DoppiKit')) + muted(` v${version}`), truncate(SLOGAN, columns()), ''].join('\n');

  const mark = unicode ? MARK : ASCII_MARK;
  const word = unicode ? WORD : ASCII_WORD;
  const lines = unicode
    ? [
        `${brand(mark[0]!)}  ${brand(word[0]!)}`,
        `${brand('█')} ${theme.active('◆ ◆')} ${brand('█')}  ${brand(word[1]!)}`,
        `${brand(mark[2]!)}  ${tag}`,
      ]
    : [...mark.map((line, i) => `${brand(line)}  ${brand(word[i]!)}`), `         ${tag}`];
  return ['', ...lines, ''].join('\n');
}
