import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { defaults, parse, readFlags } from '../src/flags.js';
import { CliError, errorScreen } from '../src/ui/error.js';
import { tempDir } from './terminal.js';

function run(args: string[]): unknown {
  try {
    return defaults(readFlags(parse(args), {}), {}, 'npm');
  } catch (error) {
    return error;
  }
}

test.each([
  [['demo', '--framework', 'nope'], 'Unknown framework'],
  [['demo', '--framework', 'vue', '--with', 'zustand'], 'Zustand does not work'],
  [['demo', '--framework', 'react', '--with', 'biome,eslint'], 'ESLint does not work'],
    [['Bad Name', '--yes'], 'lowercase'],
  [['--preset', 'nope'], 'no preset named'],
  [['--wat'], '--help'],
])('%j explains the problem', (args, message) => {
  const error = run(args);
  expect(error).toBeInstanceOf(CliError);
  expect(errorScreen(error)).toContain(message);
});

test('refuses a directory that is not empty', () => {
  const dir = tempDir();
  onTestFinished(dir.remove);
  mkdirSync(join(dir.path, 'taken'));
  writeFileSync(join(dir.path, 'taken/file'), '');
  expect(errorScreen(run([join(dir.path, 'taken'), '--yes']))).toContain('not empty');
});

test('flags become choices', () => {
  expect(run(['demo', '-f', 'vue', '-w', 'zod,pinia', '--pm', 'pnpm', '-y'])).toMatchObject({
    target: 'demo', framework: 'vue', technologies: ['pinia', 'zod'], packageManager: 'pnpm',
  });
});
