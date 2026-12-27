import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from '@lydell/node-pty';
import xterm from '@xterm/headless';
import { test as base } from 'vitest';
import { fakeNpm } from './fake-npm.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

export const key = { up: '\x1b[A', down: '\x1b[B', enter: '\r', escape: '\x1b', space: ' ', ctrlC: '\x03', backspace: '\x7f' };

export interface Options {
  args?: string[];
  cols?: number;
  rows?: number;
  env?: Record<string, string>;
  cwd?: string;
}

export function tempDir(): { path: string; remove: () => void } {
  const path = realpathSync.native(mkdtempSync(join(tmpdir(), 'doppikit-test-')));
  return { path, remove: () => rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) };
}

/** Color and terminal settings of the machine running the tests must not leak in. */
export function cleanEnv(extra: Record<string, string> = {}): Record<string, string> {
  const drop = /^(CI|NO_COLOR|FORCE_COLOR|COLORTERM|TERM|TERM_PROGRAM|WT_SESSION|VITEST.*|GITHUB_ACTIONS|DOPPIKIT_.*)$/;
  const env = Object.fromEntries(Object.entries(process.env).filter(([name, value]) => value !== undefined && !drop.test(name)));
  return { ...(env as Record<string, string>), ...extra };
}

/** Runs the built CLI in a pseudo-terminal, with a terminal emulator interpreting its output. */
export function launch({ args = [], cols = 80, rows = 30, env = {}, cwd }: Options) {
  const terminal = new xterm.Terminal({ cols, rows, allowProposedApi: true, scrollback: 500 });
  const child = spawn(process.execPath, [CLI, ...args], {
    cols,
    rows,
    cwd,
    env: cleanEnv({ TERM: 'xterm-256color', COLORTERM: 'truecolor', DOPPIKIT_UNICODE: '1', ...env }),
  });
  let raw = '';
  child.onData((data) => {
    raw += data;
    terminal.write(data);
  });
  let code: number | undefined;
  const exited = new Promise<number>((resolve) => child.onExit(({ exitCode }) => resolve((code = exitCode))));

  const screen = (): string => {
    const buffer = terminal.buffer.active;
    const lines = Array.from({ length: buffer.length }, (_, i) => buffer.getLine(i)?.translateToString(true) ?? '');
    return lines.join('\n').trimEnd();
  };
  const waitFor = async (expected: string | RegExp, timeout = 15_000): Promise<string> => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const text = screen();
      if (typeof expected === 'string' ? text.includes(expected) : expected.test(text)) return text;
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    throw new Error(`Timed out waiting for ${expected}. Exit code: ${code}. Screen:\n${screen()}`);
  };
  return {
    screen,
    waitFor,
    raw: () => raw,
    press: async (...keys: string[]) => {
      for (const data of keys) {
        child.write(data);
        await new Promise((resolve) => setTimeout(resolve, 80));
      }
    },
    resize: (nextCols: number, nextRows: number) => {
      terminal.resize(nextCols, nextRows);
      child.resize(nextCols, nextRows);
    },
    exit: async () => {
      const result = await exited;
      await new Promise((resolve) => setTimeout(resolve, 50));
      return result;
    },
    kill: async () => {
      if (code === undefined) child.kill();
      await exited;
    },
  };
}

type Start = (options?: Options & { npm?: Parameters<typeof fakeNpm>[1]; git?: boolean }) => ReturnType<typeof launch> & { dir: string };

/** Provides `start`, which runs the CLI in its own directory with a fake npm, and cleans up after itself. */
export const test = base.extend<{ start: Start }>({
  start: async ({}, use) => {
    const cleanups: Array<() => Promise<void>> = [];
    await use((options = {}) => {
      const dir = tempDir();
      const cli = launch({
        ...options,
        cwd: dir.path,
        args: ['--pm', 'npm', ...(options.git ? [] : ['--no-git']), ...(options.args ?? [])],
        env: { ...fakeNpm(dir.path, options.npm), ...options.env },
      });
      cleanups.push(async () => {
        await cli.kill();
        dir.remove();
      });
      return { ...cli, dir: dir.path };
    });
    await Promise.all(cleanups.map((cleanup) => cleanup()));
  },
});
