import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { key, test } from './terminal.js';

const count = (text: string, part: string) => text.split(part).length - 1;

test.concurrent('walks through every question and creates the project', async ({ start, expect }) => {
  const cli = start({ git: true });
  await cli.waitFor('◆  Project name');
  await cli.press('demo', key.enter);
  await cli.waitFor('◆  Framework');
  expect(cli.screen()).toMatch(/◇ {2}Project name +demo/);
  await cli.press(key.enter);
  await cli.waitFor('◆  Technologies');
  await cli.press(key.space);
  await cli.waitFor('1 selected');
  await cli.press(key.enter);
  await cli.waitFor('◆  Save as preset');
  await cli.press('mine', key.enter);
  const overview = await cli.waitFor('◆  Overview');
  expect(overview).toContain('╭─ Your project');
  await cli.press(key.enter);
  const done = await cli.waitFor('demo is ready');
  expect(await cli.exit()).toBe(0);

  expect(existsSync(join(cli.dir, 'demo/.git'))).toBe(true);
  expect(done).toContain('npm run dev');
  expect(done).toContain('cd demo');
  expect(done).toMatch(/Preset +mine \(saved\)/);
  expect(done).not.toContain('npm noise');
  expect(count(done, 'Creating demo')).toBe(1);
  expect(count(done, 'Install dependencies')).toBe(1);
  expect(count(done, 'Technologies')).toBe(1);
  expect(JSON.parse(readFileSync(join(cli.dir, 'demo/package.json'), 'utf8')).devDependencies).toHaveProperty('tailwindcss');
  expect(JSON.parse(readFileSync(join(cli.dir, 'home/presets.json'), 'utf8'))).toEqual({
    mine: { framework: 'react', technologies: ['tailwind'] },
  });
});

test.concurrent('escape goes back, keeps answers and leaves no duplicates', async ({ start, expect }) => {
  const cli = start({ rows: 24 });
  await cli.waitFor('◆  Project name');
  await cli.press('demo', key.enter);
  await cli.waitFor('◆  Framework');
  await cli.press(key.down, key.enter);
  await cli.waitFor('◆  Technologies');
  await cli.press(key.down, key.space);
  await cli.waitFor('1 selected');
  await cli.press(key.escape);
  await cli.waitFor('◆  Framework');
  expect(cli.screen()).toContain('● Vue');
  await cli.press(key.escape);
  const name = await cli.waitFor(/◆ {2}Project name\n│ {2}demo/);
  expect(count(name, 'Project name')).toBe(1);
  expect(name).not.toContain('Framework');
  await cli.press(key.escape);
  await cli.press(key.enter);
  await cli.waitFor('◆  Framework');
  await cli.press(key.enter);
  const technologies = await cli.waitFor('◆  Technologies');
  expect(technologies).toContain('1 selected');
  expect(count(technologies, 'Framework')).toBe(1);
});

test.concurrent('searches, and hides options that conflict with the selection', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--framework', 'react'] });
  const all = await cli.waitFor('◆  Technologies');
  expect(all).not.toContain('Pinia');
  await cli.press(...'lint');
  await cli.waitFor('Search lint');
  expect(cli.screen()).toContain('Biome');
  expect(cli.screen()).toContain('ESLint');
  expect(cli.screen()).not.toContain('Tailwind');
  await cli.press(key.space);
  await cli.waitFor('◼ Biome');
  expect(cli.screen()).not.toContain('ESLint');
  await cli.press(...'zzz');
  await cli.waitFor('No matches for "lintzzz"');
  await cli.press(key.enter);
  await cli.waitFor(/◇ {2}Technologies +Biome/);
});

test.concurrent('"Go back and edit" returns to the previous question', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--framework', 'react'] });
  await cli.waitFor('◆  Technologies');
  await cli.press(key.enter);
  await cli.waitFor('◆  Save as preset');
  await cli.press(key.enter);
  await cli.waitFor('◆  Overview');
  await cli.press(key.down, key.enter);
  const screen = await cli.waitFor('◆  Save as preset');
  expect(screen).not.toContain('Overview');
  expect(count(screen, 'Save as preset')).toBe(1);
  expect(count(screen, 'Technologies')).toBe(1);
});

test.concurrent('ctrl+c cancels a question and creates nothing', async ({ start, expect }) => {
  const cli = start();
  await cli.waitFor('◆  Project name');
  await cli.press('demo', key.enter);
  await cli.waitFor('◆  Framework');
  await cli.press(key.ctrlC);
  expect(await cli.exit()).toBe(130);
  expect(cli.screen()).toContain('└  Cancelled. Nothing was created.');
  expect(cli.raw().lastIndexOf('\x1b[?25h')).toBeGreaterThan(cli.raw().lastIndexOf('\x1b[?25l'));
  expect(existsSync(join(cli.dir, 'demo'))).toBe(false);
});

test.concurrent('ctrl+c during installation stops it and says where files are', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--yes'], npm: { delay: 30_000 } });
  await cli.waitFor('Install dependencies');
  await cli.waitFor(/packages with npm · [1-9]/);
  await cli.press(key.ctrlC);
  expect(await cli.exit()).toBe(130);
  expect(cli.screen()).toContain('Cancelled. Unfinished files are in');
  expect(cli.raw().lastIndexOf('\x1b[?25h')).toBeGreaterThan(cli.raw().lastIndexOf('\x1b[?25l'));
});

test.concurrent('a failed installation shows the log and how to retry', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--yes'], npm: { fail: 'npm error code ENOTFOUND' } });
  expect(await cli.exit()).toBe(1);
  const screen = cli.screen();
  expect(screen).toContain('✖ Install dependencies');
  expect(screen).toContain('npm error code ENOTFOUND');
  expect(screen).toContain('Check your internet connection');
  expect(screen).toContain('cd demo');
  expect(screen).not.toContain('is ready');
});

test.concurrent('progress only counts finished tasks', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--yes'], npm: { delay: 2500 } });
  const during = await cli.waitFor(/packages with npm · [1-9]/);
  // One of two tasks is done: files are written, the installation is still running.
  expect(during).toContain('1/2');
  expect(await cli.exit()).toBe(0);
  expect(cli.raw()).not.toContain('2/2');
});

test.concurrent('--verbose passes package manager output through', async ({ start, expect }) => {
  const cli = start({ args: ['demo', '--yes', '--verbose'] });
  expect(await cli.exit()).toBe(0);
  expect(cli.screen()).toContain('npm noise that must stay hidden');
});
