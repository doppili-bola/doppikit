import { unicode } from './terminal.js';

const glyphs = {
  active: ['◆', '*'],
  done: ['◇', 'o'],
  radioOn: ['●', '(*)'],
  radioOff: ['○', '( )'],
  checkOn: ['◼', '[x]'],
  checkOff: ['◻', '[ ]'],
  success: ['✔', '+'],
  error: ['✖', 'x'],
  bar: ['│', '|'],
  end: ['└', '`'],
  pointer: ['›', '>'],
  up: ['↑', '^'],
  down: ['↓', 'v'],
  dot: ['·', '-'],
  ellipsis: ['…', '...'],
  filled: ['━', '='],
  empty: ['─', '-'],
  h: ['─', '-'],
  tl: ['╭', '+'],
  tr: ['╮', '+'],
  bl: ['╰', '+'],
  br: ['╯', '+'],
} as const satisfies Record<string, readonly [string, string]>;

export type SymbolName = keyof typeof glyphs;

export const symbols = Object.fromEntries(
  Object.entries(glyphs).map(([name, [rich, plain]]) => [name, unicode ? rich : plain]),
) as Record<SymbolName, string>;

export const spinnerFrames: readonly string[] = unicode
  ? ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
  : ['|', '/', '-', '\\'];
