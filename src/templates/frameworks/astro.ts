import { code, json, TITLE, userStore, type Part, type Project } from '../part.js';
import { styles } from '../styles.js';

export function astro({ name, has }: Project): Part {
  const zod = has('zod');
  const react = has('astro-react');
  const integrations = [has('mdx') && 'mdx()', react && 'react()', has('sitemap') && 'sitemap()'].filter(Boolean);

  return {
    dependencies: ['astro', '@astrojs/node'],
    devDependencies: ['typescript', '@astrojs/check', '@types/node'],
    scripts: {
      dev: 'astro dev',
      build: 'astro build',
      preview: 'astro preview',
      start: 'node dist/server/entry.mjs',
      typecheck: 'astro check',
    },
    ignore: ['.astro'],
    structure: [
      ['src/pages', 'pages and API endpoints, routed by file name'],
      ['src/layouts', 'shells shared by pages'],
      ['src/styles', 'global styles'],
      ...(zod ? [['src/server', 'server-only code'] as [string, string]] : []),
    ],
    files: {
      'astro.config.ts': code(
        has('mdx') && "import mdx from '@astrojs/mdx';",
        "import node from '@astrojs/node';",
        react && "import react from '@astrojs/react';",
        has('sitemap') && "import sitemap from '@astrojs/sitemap';",
        has('tailwind') && "import tailwindcss from '@tailwindcss/vite';",
        "import { defineConfig } from 'astro/config';",
        '',
        'export default defineConfig({',
        has('sitemap') && '  // The address your site will have. The sitemap needs it.',
        has('sitemap') && "  site: 'https://example.com',",
        "  output: 'server',",
        "  adapter: node({ mode: 'standalone' }),",
        integrations.length > 0 && `  integrations: [${integrations.join(', ')}],`,
        has('tailwind') && '  vite: { plugins: [tailwindcss()] },',
        '});',
      ),
      'tsconfig.json': json({
        extends: 'astro/tsconfigs/strict',
        compilerOptions: { types: ['node'], paths: { '@/*': ['./src/*'] }, ...(react ? { jsx: 'react-jsx', jsxImportSource: 'react' } : {}) },
        include: ['.astro/types.d.ts', 'src', '*.config.ts'],
      }),
      'src/styles/global.css': styles(has),
      'src/layouts/Base.astro': code(
        '---',
        "import '@/styles/global.css';",
        '',
        'interface Props {',
        '  title: string;',
        '}',
        '',
        'const { title } = Astro.props;',
        '---',
        '',
        '<!doctype html>',
        '<html lang="en">',
        '  <head>',
        '    <meta charset="utf-8" />',
        '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
        '    <title>{title}</title>',
        '  </head>',
        '  <body>',
        '    <main>',
        '      <slot />',
        '    </main>',
        '  </body>',
        '</html>',
      ),
      'src/pages/index.astro': code(
        '---',
        react && "import { Counter } from '@/components/Counter';",
        "import Base from '@/layouts/Base.astro';",
        '---',
        '',
        `<Base title="${name}">`,
        `  <h1>${TITLE}</h1>`,
        '  <p>Edit src/pages/index.astro to get started.</p>',
        react && '  <Counter client:visible />',
        '</Base>',
      ),
      'src/pages/api/health.ts': code("import type { APIRoute } from 'astro';", '', "export const GET: APIRoute = () => Response.json({ status: 'ok' });"),
      ...(zod
        ? {
            'src/server/users.ts': userStore('@/lib/user'),
            'src/pages/api/users.ts': code(
              "import type { APIRoute } from 'astro';",
              "import { User } from '@/lib/user';",
              "import { createUser, listUsers } from '@/server/users';",
              '',
              'export const GET: APIRoute = () => Response.json(listUsers());',
              '',
              'export const POST: APIRoute = async ({ request }) => {',
              '  const user = User.safeParse(await request.json().catch(() => undefined));',
              '  if (!user.success) return Response.json({ issues: user.error.issues }, { status: 400 });',
              '  return Response.json(createUser(user.data), { status: 201 });',
              '};',
            ),
          }
        : {}),
    },
  };
}
