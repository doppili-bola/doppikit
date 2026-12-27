import { expect, test } from 'vitest';
import { compatible, frameworks, technologies } from '../src/catalog.js';
import { resolveSelection } from '../src/presets.js';
import { blueprint } from '../src/templates/index.js';

const project = (framework: (typeof frameworks)[number]['id'], ids: string[]) =>
  blueprint({ name: 'demo', framework, technologies: ids, packageManager: 'npm' });

test.each(frameworks.map((f) => f.id))('%s: every technology has pinned versions and no file is written twice', (framework) => {
  for (const without of [['biome'], ['eslint', 'prettier']]) {
    const ids = compatible(framework).map((t) => t.id).filter((id) => !without.includes(id));
    const plan = project(framework, ids);
    const packages: Record<string, string> = {};
    for (const [path, content] of Object.entries(plan.base)) {
      if (!path.endsWith('package.json')) continue;
      const { dependencies, devDependencies } = JSON.parse(content);
      Object.assign(packages, dependencies, devDependencies);
    }
    for (const [name, version] of Object.entries(packages)) expect(version, name).toMatch(/^[~^]\d/);
    expect(Object.keys(packages)).toHaveLength(plan.packages);
    const paths = [plan.base, ...plan.technologies.map((t) => t.files)].flatMap((files) => Object.keys(files));
    expect(new Set(paths).size).toBe(paths.length);
  }
});

test('NestJS gets its own modules instead of Zod', () => {
  const ids = compatible('nest').map((t) => t.id);
  expect(ids).toEqual(expect.arrayContaining(['class-validator', 'config', 'swagger', 'jwt', 'typeorm']));
  expect(ids).not.toContain('zod');
  expect(compatible('express').map((t) => t.id)).not.toContain('class-validator');
});

test('NestJS modules are only registered when selected', () => {
  expect(project('nest', []).base['src/app.module.ts']).not.toMatch(/imports:|Throttler|TypeOrm/);
  const jwt = project('nest', ['jwt']).base;
  expect(jwt['.env']).toMatch(/^JWT_SECRET=[0-9a-f]{64}$/m);
  expect(jwt['.env.example']).toMatch(/^JWT_SECRET=$/m);
  expect(jwt['.gitignore']).toMatch(/^\.env$/m);
});

test('full-stack frameworks only get what suits them', () => {
  const ids = (framework: Parameters<typeof compatible>[0]) => compatible(framework).map((t) => t.id);
  expect(ids('nuxt')).toEqual(expect.arrayContaining(['nuxt-ui', 'pinia', 'vueuse', 'drizzle']));
  expect(ids('sveltekit')).toEqual(expect.arrayContaining(['superforms', 'mode-watcher']));
  expect(ids('tanstack-start')).toEqual(expect.arrayContaining(['tanstack-form', 'react-query']));
  expect(ids('react-router')).not.toContain('react-router');
  for (const framework of ['nuxt', 'sveltekit', 'astro'] as const) expect(ids(framework)).not.toContain('zustand');
  for (const framework of ['next', 'react', 'react-router'] as const) expect(ids(framework)).not.toContain('nuxt-ui');
});

test('React + NestJS gives each app its own technologies and shares the linter', () => {
  const { base, technologies } = project('react-nest', ['zustand', 'zod', 'class-validator', 'biome', 'vitest']);
  const pkg = (path: string) => JSON.parse(base[path]!);
  expect(pkg('package.json').workspaces).toEqual(['apps/*']);
  expect(pkg('package.json').devDependencies).toHaveProperty('@biomejs/biome');
  expect(pkg('apps/web/package.json').dependencies).toMatchObject({ zustand: expect.any(String), zod: expect.any(String) });
  expect(pkg('apps/api/package.json').dependencies).toHaveProperty('class-validator');
  expect(pkg('apps/api/package.json').dependencies).not.toHaveProperty('zod');
  expect(base['apps/web/vite.config.ts']).toContain("'/api'");
  const files = (id: string) => Object.keys(technologies.find((t) => t.id === id)?.files ?? {});
  expect(files('biome')).toEqual(['biome.json']);
  expect(files('vitest')).toEqual(['apps/web/src/example.test.ts', 'apps/api/src/app.controller.test.ts']);
});

test('conflicts are declared in both directions', () => {
  for (const t of technologies) {
    for (const other of t.conflicts ?? []) expect(technologies.find((o) => o.id === other)?.conflicts).toContain(t.id);
  }
});

test('selections drop unknown, incompatible and conflicting technologies', () => {
  expect(resolveSelection('vue', ['pinia', 'zustand', 'nope', 'biome', 'eslint'])).toEqual(['pinia', 'biome']);
});
