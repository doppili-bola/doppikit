import { isCI } from '@clack/prompts';

const env = process.env;

/** Unicode support, decided once. `--ascii` / DOPPIKIT_ASCII force the fallback. */
export const unicode = detectUnicode();

function detectUnicode(): boolean {
  if (process.argv.includes('--ascii') || flag(env.DOPPIKIT_ASCII)) return false;
  if (flag(env.DOPPIKIT_UNICODE)) return true;
  if (env.TERM === 'dumb' || env.TERM === 'linux') return false;
  if (process.platform === 'win32') {
    // The legacy console host (plain CMD/PowerShell windows) has fonts without these glyphs.
    return Boolean(
      env.WT_SESSION ||
        env.TERM_PROGRAM ||
        env.ConEmuTask ||
        env.TERMINAL_EMULATOR ||
        /^(xterm|alacritty|rxvt|cygwin|screen|tmux)/.test(env.TERM ?? ''),
    );
  }
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG;
  return !locale || /utf-?8/i.test(locale);
}

function flag(value: string | undefined): boolean {
  return value !== undefined && value !== '' && value !== '0' && value !== 'false';
}

/** Prompts need a real terminal on both ends. */
export const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !isCI() && env.TERM !== 'dumb';

/** Cursor-based redraws need a TTY on stdout only. */
export const animated = Boolean(process.stdout.isTTY) && !isCI() && env.TERM !== 'dumb';

/** One column is left free: writing the last cell makes some terminals wrap. */
export const columns = (): number => Math.max(20, (process.stdout.columns || 80) - 1);
export const rows = (): number => Math.max(8, process.stdout.rows || 24);
