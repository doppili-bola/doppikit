import { spawnSync, type ChildProcess } from 'node:child_process';
import { constants, existsSync } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { delimiter, dirname, join } from 'node:path';
import { spawn } from 'cross-spawn';

export class CommandError extends Error {
  constructor(message: string, readonly output: string) {
    super(message);
  }
}

export const PACKAGE_MANAGERS = ['npm', 'pnpm', 'yarn', 'bun'] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

const MAX_OUTPUT = 64_000;

/** Output is captured for error reports, or passed straight through when verbose. */
export function exec(
  command: string,
  args: string[],
  options: { cwd?: string; signal?: AbortSignal; verbose?: boolean } = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      stdio: ['ignore', options.verbose ? 'inherit' : 'pipe', options.verbose ? 'inherit' : 'pipe'],
    });
    let output = '';
    const append = (chunk: Buffer) => {
      output = (output + chunk.toString()).slice(-MAX_OUTPUT);
    };
    child.stdout?.on('data', append);
    child.stderr?.on('data', append);
    const abort = () => kill(child);
    options.signal?.addEventListener('abort', abort, { once: true });
    const settle = (finish: () => void) => {
      options.signal?.removeEventListener('abort', abort);
      finish();
    };
    child.once('error', (error) => settle(() => reject(new CommandError(error.message, output))));
    child.once('close', (code) =>
      settle(() => (code === 0 ? resolve(output) : reject(new CommandError(`${command} exited with code ${code}`, output)))),
    );
  });
}

/** npm on Windows runs through cmd.exe, so the whole tree has to go. */
function kill(child: ChildProcess): void {
  if (process.platform === 'win32' && child.pid) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}

/**
 * Looks a command up on PATH. Starting each one to ask for its version would take seconds on
 * machines where security software inspects every new process.
 */
async function isInstalled(command: string): Promise<boolean> {
  const extensions = process.platform === 'win32' ? ['.exe', '.cmd'] : [''];
  const directories = new Set((process.env.PATH ?? '').split(delimiter).filter(Boolean));
  const candidates = [...directories].flatMap((dir) => extensions.map((extension) => join(dir, command + extension)));
  const checks = candidates.map(async (file) => {
    await access(file, constants.X_OK);
    if (!(await stat(file)).isFile()) throw new Error('Not a file');
  });
  return Promise.any(checks).then(
    () => true,
    () => false,
  );
}

/** Installed package managers, with the one that launched DoppiKit first. */
export async function detectPackageManagers(): Promise<PackageManager[]> {
  const found = await Promise.all(PACKAGE_MANAGERS.map(isInstalled));
  const installed = PACKAGE_MANAGERS.filter((_, i) => found[i]);
  const current = process.env.npm_config_user_agent?.split('/')[0];
  return installed.sort((a, b) => Number(b === current) - Number(a === current));
}

export const hasGit = (): Promise<boolean> => isInstalled('git');

/** Same answer as `git rev-parse`, without starting Git. */
export function insideRepository(path: string): boolean {
  if (existsSync(join(path, '.git'))) return true;
  const parent = dirname(path);
  return parent !== path && insideRepository(parent);
}
