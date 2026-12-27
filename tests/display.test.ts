import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import { fakeNpm } from './fake-npm.js';
import { cleanEnv, key, tempDir, test } from './terminal.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const widest = (text: string) => Math.max(...text.split('\n').map((line) => line.length));

test.concurrent('shows the wordmark, version and slogan', async ({ start, expect }) => {
  const cli = start();
  const screen = await cli.waitFor('◆  Project name');
  expect(screen).toContain('█▀▄ █▀█ █▀█ █▀█ █ █▄▀ █ ▀█▀');
  expect(screen).toContain(`v${pkg.version}  One command. Ready to code.`);
  expect(cli.raw()).toContain('38;2;139;92;246');
});

test.concurrent.for([30, 44, 60, 120])('fits %i columns', async (cols, { start, expect }) => {
  const cli = start({ cols, args: ['demo'] });
  await cli.waitFor('◆  Framework');
  await cli.press(key.enter);
  await cli.waitFor('◆  Technologies');
  // One option is one line: anything wrapped would lose its connector.
  const body = cli.screen().split('\n').slice(cli.screen().split('\n').findIndex((line) => line.startsWith('◇')));
  for (const line of body) expect(line).toMatch(/^[◇◆│└]/);
  await cli.press(key.enter);
  await cli.waitFor('◆  Save as');
  await cli.press(key.enter);
  const overview = await cli.waitFor('◆  Overview');
  const box = overview.split('\n').filter((line) => /^│ {2}[╭│╰]/.test(line));
  expect(new Set(box.map((line) => line.length)).size).toBe(1);
  await cli.press(key.enter);
  expect(await cli.exit()).toBe(0);
  expect(widest(cli.screen())).toBeLessThanOrEqual(cols);
});

test.concurrent('scrolls long lists on short terminals without repeating the frame', async ({ start, expect }) => {
  const cli = start({ rows: 16, args: ['demo', '--framework', 'react'] });
  await cli.waitFor('◆  Technologies');
  await cli.press(...Array<string>(10).fill(key.down));
  const screen = await cli.waitFor(/↑ \d+ more/);
  expect(screen.split('◆  Technologies').length).toBe(2);
});

test.concurrent('redraws cleanly after a resize', async ({ start, expect }) => {
  const cli = start({ cols: 100, args: ['demo', '--framework', 'react'] });
  await cli.waitFor('◆  Technologies');
  cli.resize(50, 30);
  await new Promise((resolve) => setTimeout(resolve, 400));
  await cli.press(key.down, key.down);
  expect(cli.screen().split('◆  Technologies').length).toBe(2);
});

test.concurrent('NO_COLOR removes colors and keeps focus visible', async ({ start, expect }) => {
  const cli = start({ env: { NO_COLOR: '1' }, args: ['demo', '--framework', 'react'] });
  const screen = await cli.waitFor('◆  Technologies');
  expect(screen).toContain('› ◻ Tailwind CSS');
  expect(cli.raw().replaceAll('\x1b[m', '').replaceAll('\x1b[0m', '')).not.toMatch(/\x1b\[[\d;]+m/);
});

test.concurrent('--ascii uses no Unicode at all', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--ascii'] });
  await cli.waitFor('*  Framework');
  await cli.press(key.enter);
  await cli.waitFor('*  Technologies');
  await cli.press(key.space, key.enter);
  await cli.waitFor('*  Save as preset');
  await cli.press(key.enter);
  await cli.waitFor('*  Overview');
  await cli.press(key.enter);
  expect(await cli.exit()).toBe(0);
  expect(cli.screen()).toContain('demo is ready');
  expect(cli.screen()).toMatch(/^[\x00-\x7f]*$/);
});

test.concurrent('16-color terminals get named colors', async ({ start, expect }) => {
  const cli = start({ env: { FORCE_COLOR: '1' } });
  await cli.waitFor('◆  Project name');
  expect(cli.raw()).toContain('\x1b[35m');
  expect(cli.raw()).not.toContain('38;2;');
});

function pipe(args: string[], env: Record<string, string> = {}) {
  const dir = tempDir();
  const result = spawnSync(process.execPath, [CLI, ...args], { cwd: dir.path, encoding: 'utf8', env: cleanEnv({ ...fakeNpm(dir.path), ...env }) });
  dir.remove();
  return result;
}

test('without a terminal, questions fail with a way forward', () => {
  const { status, stderr } = pipe([]);
  expect(status).toBe(1);
  expect(stderr).toContain('--yes');
});

test('without a terminal, output is plain text', () => {
  const { status, stdout } = pipe(['demo', '--yes']);
  expect(status).toBe(0);
  expect(stdout).not.toContain('\x1b');
  expect(stdout).toContain('demo is ready');
});
