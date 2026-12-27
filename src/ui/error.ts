import { columns } from './terminal.js';
import { theme, wrap } from './theme.js';

/** An error the user can act on. Anything else is treated as a bug. */
export class CliError extends Error {
  constructor(
    message: string,
    readonly options: { fix?: string[]; log?: string; code?: number } = {},
  ) {
    super(message);
  }
}

const LOG_LINES = 12;

export function errorScreen(error: unknown): string {
  const { error: red, muted, symbols: s } = theme;
  const known = error instanceof CliError;
  const message = error instanceof Error ? error.message : String(error);
  const log = known ? error.options.log : error instanceof Error ? error.stack : undefined;
  const fix = known ? (error.options.fix ?? []) : ['This looks like a bug in DoppiKit. Run again with --verbose and report the output.'];

  const block = (text: string) => wrap(text, columns() - 3).map((part) => `   ${part}`);
  const lines = ['', ...block(message).map((part, i) => (i === 0 ? `${red(s.error)}  ${theme.bold(part.trimStart())}` : part))];
  const tail = log?.trim().split(/\r?\n/).slice(-LOG_LINES) ?? [];
  if (tail.length > 0) {
    lines.push('', ...tail.flatMap((text) => wrap(text, columns() - 3)).map((part) => `${red(s.bar)}  ${muted(part)}`));
  }
  if (fix.length > 0) lines.push('', ...fix.flatMap(block));
  return [...lines, ''].join('\n');
}
