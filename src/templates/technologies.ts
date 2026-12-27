import { posix } from 'node:path';
import type { FrameworkId } from '../catalog.js';
import { code, json, layout, TITLE, type Part, type Project } from './part.js';

/** Single-file components whose markup Biome does not read. */
const MARKUP: Partial<Record<FrameworkId, string>> = { vue: 'vue', nuxt: 'vue', svelte: 'svelte', sveltekit: 'svelte', astro: 'astro' };

/** ESLint reads a leading slash as the root of the disk, and a bare file name only at the top level. */
const pattern = (path: string): string => (path.startsWith('/') ? path.slice(1) : /\.ts$/.test(path) ? `**/${path}` : path);

/** `ignore` lists what the framework generates. */
export function technology(id: string, project: Project, ignore: string[]): Part {
  const next = project.framework === 'next';
  const { source, user, database, test } = layout(project.framework);
  const nestjs = project.framework === 'nest' || project.framework === 'react-nest';
  switch (id) {
    case 'tailwind':
      return next
        ? {
            devDependencies: ['tailwindcss', '@tailwindcss/postcss'],
            files: { 'postcss.config.mjs': code("export default { plugins: { '@tailwindcss/postcss': {} } };") },
          }
        : { devDependencies: ['tailwindcss', '@tailwindcss/vite'] };
    case 'lucide':
      return { dependencies: [{ vue: '@lucide/vue', svelte: '@lucide/svelte', astro: '@lucide/astro' }[MARKUP[project.framework] ?? ''] ?? 'lucide-react'] };
    case 'next-themes':
      return { dependencies: ['next-themes'] };
    case 'vueuse':
      return { dependencies: project.framework === 'nuxt' ? ['@vueuse/core', '@vueuse/nuxt'] : ['@vueuse/core'] };
    case 'react-router':
      return { dependencies: ['react-router'] };
    case 'vue-router':
      return {
        dependencies: ['vue-router'],
        files: {
          'src/router.ts': code(
            "import { createRouter, createWebHistory } from 'vue-router';",
            "import Home from './pages/Home.vue';",
            '',
            'export const router = createRouter({',
            '  history: createWebHistory(),',
            "  routes: [{ path: '/', component: Home }],",
            '});',
          ),
        },
      };
    case 'react-query':
      return { dependencies: ['@tanstack/react-query'] };
    case 'svelte-query':
      return { dependencies: ['@tanstack/svelte-query'] };
    case 'vue-query':
      return { dependencies: ['@tanstack/vue-query'] };
    case 'zustand':
      return {
        dependencies: ['zustand'],
        files: {
          [`${source}/stores/counter.ts`]: code(
            "import { create } from 'zustand';",
            '',
            'interface CounterState {',
            '  count: number;',
            '  increment: () => void;',
            '}',
            '',
            'export const useCounter = create<CounterState>()((set) => ({',
            '  count: 0,',
            '  increment: () => set((state) => ({ count: state.count + 1 })),',
            '}));',
          ),
        },
      };
    case 'jotai':
      return {
        dependencies: ['jotai'],
        files: { [`${source}/stores/atoms.ts`]: code("import { atom } from 'jotai';", '', 'export const countAtom = atom(0);') },
      };
    case 'pinia':
      return {
        dependencies: project.framework === 'nuxt' ? ['pinia', '@pinia/nuxt'] : ['pinia'],
        files: {
          [`${source}/stores/counter.ts`]: code(
            "import { defineStore } from 'pinia';",
            "import { ref } from 'vue';",
            '',
            "export const useCounter = defineStore('counter', () => {",
            '  const count = ref(0);',
            '  const increment = () => {',
            '    count.value += 1;',
            '  };',
            '  return { count, increment };',
            '});',
          ),
        },
      };
    case 'drizzle':
      return {
        dependencies: ['drizzle-orm', '@libsql/client'],
        devDependencies: ['drizzle-kit'],
        scripts: { 'db:push': 'drizzle-kit push', 'db:studio': 'drizzle-kit studio' },
        files: {
          'drizzle.config.ts': code(
            "import { defineConfig } from 'drizzle-kit';",
            '',
            'export default defineConfig({',
            "  dialect: 'turso',",
            `  schema: './${database}/schema.ts',`,
            "  dbCredentials: { url: process.env.DATABASE_URL ?? 'file:local.db' },",
            '});',
          ),
          [`${database}/schema.ts`]: code(
            "import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';",
            '',
            "export const users = sqliteTable('users', {",
            '  id: integer().primaryKey({ autoIncrement: true }),',
            '  name: text().notNull(),',
            '});',
          ),
          [`${database}/index.ts`]: code(
            "import { drizzle } from 'drizzle-orm/libsql';",
            '',
            "export const db = drizzle(process.env.DATABASE_URL ?? 'file:local.db');",
          ),
        },
      };
    case 'zod':
      return {
        dependencies: project.framework === 'hono' ? ['zod', '@hono/zod-validator'] : ['zod'],
        files: {
          [user]: code(
            "import { z } from 'zod';",
            '',
            'export const User = z.object({',
            '  name: z.string().min(1),',
            '  email: z.email(),',
            '});',
            '',
            'export type User = z.infer<typeof User>;',
          ),
        },
      };
    case 'config':
      return { dependencies: ['@nestjs/config'] };
    case 'class-validator':
      return { dependencies: ['class-validator', 'class-transformer'] };
    case 'swagger':
      return { dependencies: ['@nestjs/swagger'] };
    case 'jwt':
      return { dependencies: ['@nestjs/jwt', '@nestjs/config'] };
    case 'throttler':
      return { dependencies: ['@nestjs/throttler'] };
    case 'schedule':
      return { dependencies: ['@nestjs/schedule'] };
    case 'websockets':
      return { dependencies: ['@nestjs/websockets', '@nestjs/platform-socket.io'] };
    case 'typeorm':
      return { dependencies: ['@nestjs/typeorm', 'typeorm', 'better-sqlite3'] };
    case 'helmet':
      return { dependencies: ['helmet'] };
    case 'cors':
      return { dependencies: ['cors'], devDependencies: ['@types/cors'] };
    case 'morgan':
      return { dependencies: ['morgan'], devDependencies: ['@types/morgan'] };
    case 'rate-limit':
      return { dependencies: ['express-rate-limit'] };
    case 'react-hook-form': {
      const zod = project.has('zod');
      return {
        dependencies: zod ? ['react-hook-form', '@hookform/resolvers'] : ['react-hook-form'],
        files: {
          [`${source}/components/UserForm.tsx`]: code(
            next && "'use client';",
            next && '',
            zod && "import { zodResolver } from '@hookform/resolvers/zod';",
            "import { useForm } from 'react-hook-form';",
            zod && "import { User } from '../lib/user';",
            '',
            !zod && 'interface User {',
            !zod && '  name: string;',
            !zod && '  email: string;',
            !zod && '}',
            !zod && '',
            'export function UserForm({ onSubmit }: { onSubmit: (user: User) => void }) {',
            `  const { register, handleSubmit, formState } = useForm<User>(${zod ? '{ resolver: zodResolver(User) }' : ''});`,
            '  const { errors } = formState;',
            '  return (',
            '    <form onSubmit={handleSubmit((user) => onSubmit(user))}>',
            `      <input aria-label="Name" {...register('name'${zod ? '' : ", { required: 'Enter a name' }"})} />`,
            '      <p role="alert">{errors.name?.message}</p>',
            `      <input aria-label="Email" type="email" {...register('email'${zod ? '' : ", { required: 'Enter an email' }"})} />`,
            '      <p role="alert">{errors.email?.message}</p>',
            '      <button type="submit">Save</button>',
            '    </form>',
            '  );',
            '}',
          ),
        },
      };
    }
    case 'vee-validate':
      return {
        dependencies: ['vee-validate'],
        files: {
          [`${source}/components/UserForm.vue`]: code(
            '<script setup lang="ts">',
            "import { useField, useForm } from 'vee-validate';",
            '',
            'const emit = defineEmits<{ save: [user: { name: string; email: string }] }>();',
            '',
            'const { handleSubmit } = useForm<{ name: string; email: string }>();',
            "const { value: name, errorMessage: nameError } = useField<string>('name', (value) => (value ? true : 'Enter a name'));",
            "const { value: email, errorMessage: emailError } = useField<string>('email', (value) =>",
            "  value?.includes('@') ? true : 'Enter an email',",
            ');',
            "const submit = handleSubmit((user) => emit('save', user));",
            '</script>',
            '',
            '<template>',
            '  <form @submit="submit">',
            '    <input v-model="name" aria-label="Name" />',
            '    <p role="alert">{{ nameError }}</p>',
            '    <input v-model="email" aria-label="Email" type="email" />',
            '    <p role="alert">{{ emailError }}</p>',
            '    <button type="submit">Save</button>',
            '  </form>',
            '</template>',
          ),
        },
      };
    case 'nuxt-ui':
      return { dependencies: ['@nuxt/ui', 'tailwindcss'] };
    case 'nuxt-image':
      return { dependencies: ['@nuxt/image'] };
    case 'mode-watcher':
      return { dependencies: ['mode-watcher'] };
    case 'superforms':
      return { dependencies: ['sveltekit-superforms'] };
    case 'tanstack-form': {
      const zod = project.has('zod');
      const field = (name: string, label: string, type: string) => [
        `      <form.Field name="${name}">`,
        '        {(field) => (',
        '          <>',
        `            <input aria-label="${label}" type="${type}" value={field.state.value} onBlur={field.handleBlur} onChange={(event) => field.handleChange(event.target.value)} />`,
        "            <p role=\"alert\">{field.state.meta.errors.map((error) => error?.message).join(', ')}</p>",
        '          </>',
        '        )}',
        '      </form.Field>',
      ];
      return {
        dependencies: ['@tanstack/react-form'],
        files: zod
          ? {
              'src/components/UserForm.tsx': code(
                "import { useForm } from '@tanstack/react-form';",
                "import { User } from '@/lib/user';",
                '',
                'export function UserForm({ onSave }: { onSave: (user: User) => void }) {',
                '  const form = useForm({',
                "    defaultValues: { name: '', email: '' },",
                '    validators: { onSubmit: User },',
                '    onSubmit: ({ value }) => onSave(value),',
                '  });',
                '  return (',
                '    <form',
                '      onSubmit={(event) => {',
                '        event.preventDefault();',
                '        void form.handleSubmit();',
                '      }}',
                '    >',
                ...field('name', 'Name', 'text'),
                ...field('email', 'Email', 'email'),
                '      <button type="submit">Save</button>',
                '    </form>',
                '  );',
                '}',
              ),
            }
          : {},
      };
    }
    case 'astro-react':
      return {
        dependencies: ['@astrojs/react', 'react', 'react-dom'],
        devDependencies: ['@types/react', '@types/react-dom'],
        files: {
          'src/components/Counter.tsx': code(
            "import { useState } from 'react';",
            '',
            'export function Counter() {',
            '  const [count, setCount] = useState(0);',
            '  return (',
            '    <button type="button" onClick={() => setCount(count + 1)}>',
            '      Clicked {count} times',
            '    </button>',
            '  );',
            '}',
          ),
        },
      };
    case 'mdx':
      return {
        dependencies: ['@astrojs/mdx'],
        files: { 'src/pages/about.mdx': code("import Base from '@/layouts/Base.astro';", '', '<Base title="About">', '', '# About', '', 'Written in **MDX**.', '', '</Base>') },
      };
    case 'sitemap':
      return { dependencies: ['@astrojs/sitemap'] };
    case 'date-fns':
      return { dependencies: ['date-fns'] };
    case 'biome':
      return {
        devDependencies: ['@biomejs/biome'],
        scripts: { lint: 'biome lint', format: 'biome format --write' },
        files: {
          'biome.json': json({
            vcs: { enabled: true, clientKind: 'git', useIgnoreFile: true },
            formatter: { indentStyle: 'space' },
            javascript: {
              formatter: { quoteStyle: 'single' },
              ...(nestjs ? { parser: { unsafeParameterDecoratorsEnabled: true } } : {}),
            },
            // Type-only imports would erase the classes that NestJS injects.
            ...(nestjs ? { linter: { rules: { style: { useImportType: 'off' } } } } : {}),
            css: { parser: { tailwindDirectives: true } },
            // Biome does not see what the markup of these files uses.
            ...(MARKUP[project.framework]
              ? {
                  overrides: [
                    {
                      includes: [`**/*.${MARKUP[project.framework]}`],
                      linter: { rules: { correctness: { noUnusedVariables: 'off', noUnusedImports: 'off' } } },
                    },
                  ],
                }
              : {}),
          }),
        },
      };
    case 'eslint':
      return {
        devDependencies: ['eslint', '@eslint/js', 'typescript-eslint'],
        scripts: { lint: 'eslint .' },
        files: {
          'eslint.config.js': code(
            "import js from '@eslint/js';",
            "import { defineConfig, globalIgnores } from 'eslint/config';",
            "import tseslint from 'typescript-eslint';",
            '',
            'export default defineConfig([',
            `  globalIgnores([${['dist', '.next', '.svelte-check', 'next-env.d.ts', ...ignore.map(pattern)].map((path) => `'${path}'`).join(', ')}]),`,
            "  { files: ['**/*.{ts,tsx}'], extends: [js.configs.recommended, tseslint.configs.recommended] },",
            ']);',
          ),
        },
      };
    case 'prettier':
      return {
        devDependencies: ['prettier'],
        scripts: { format: 'prettier --write .' },
        files: { '.prettierrc.json': json({ singleQuote: true }), '.prettierignore': code('dist', '.next', '.svelte-check', 'package-lock.json', 'pnpm-lock.yaml', ...ignore) },
      };
    case 'vitest': {
      const zod = project.has('zod');
      return {
        // Vitest needs Vite as a peer, which only Vite projects already have.
        devDependencies: nestjs ? ['vitest', 'vite', '@nestjs/testing'] : ['vitest', 'vite'],
        scripts: { test: 'vitest run', 'test:watch': 'vitest' },
        files: {
          // The plugins of these frameworks only work in their own development server and build.
          ...(project.framework === 'react-router' || project.framework === 'tanstack-start'
            ? { 'vitest.config.ts': code("import { defineConfig } from 'vitest/config';", '', 'export default defineConfig({ resolve: { tsconfigPaths: true } });') }
            : {}),
          [nestjs ? 'src/app.controller.test.ts' : test]: nestjs
            ? code(
                "import { Test, type TestingModule } from '@nestjs/testing';",
                "import { beforeAll, expect, test } from 'vitest';",
                "import { AppController } from './app.controller.js';",
                "import { AppService } from './app.service.js';",
                '',
                'let module: TestingModule;',
                '',
                '// NestJS loads its platform here, which can be slow the first time.',
                'beforeAll(async () => {',
                '  module = await Test.createTestingModule({ controllers: [AppController], providers: [AppService] }).compile();',
                '}, 30_000);',
                '',
                "test('returns a message', () => {",
                `  expect(module.get(AppController).getMessage()).toEqual({ message: '${TITLE}' });`,
                '});',
              )
            : zod
            ? code(
                "import { expect, test } from 'vitest';",
                `import { User } from '${posix.relative(posix.dirname(test), user).replace(/^(?!\.)/, './').replace(/ts$/, 'js')}';`,
                '',
                "test('rejects an invalid email', () => {",
                "  expect(User.safeParse({ name: 'Ada', email: 'nope' }).success).toBe(false);",
                '});',
              )
            : code("import { expect, test } from 'vitest';", '', "test('adds numbers', () => {", '  expect(1 + 1).toBe(2);', '});'),
        },
      };
    }
    default:
      return {};
  }
}
