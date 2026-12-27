import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, resolve } from 'node:path';

export const projectName = (target: string): string => basename(resolve(target));

/** Returns why the target cannot be used, or undefined. */
export function checkTarget(target: string): string | undefined {
  const name = projectName(target);
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name) || name.length > 214) {
    return 'Use lowercase letters, numbers, dots and dashes';
  }
  const path = resolve(target);
  if (!existsSync(path)) return undefined;
  if (!statSync(path).isDirectory()) return `A file named ${name} already exists`;
  if (readdirSync(path).some((entry) => entry !== '.git')) return `${name} already exists and is not empty`;
  return undefined;
}
