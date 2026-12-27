import { code, json, TITLE, userStore, type Part, type Project } from '../part.js';
import { styles } from '../styles.js';

export function nuxt({ name, has }: Project): Part {
  const zod = has('zod');
  const ui = has('nuxt-ui');
  // Nuxt UI sets up Tailwind CSS on its own.
  const tailwind = has('tailwind') && !ui;
  const modules = [ui && '@nuxt/ui', has('nuxt-image') && '@nuxt/image', has('pinia') && '@pinia/nuxt', has('vueuse') && '@vueuse/nuxt'].filter(Boolean);
  const page = '<NuxtLayout>\n<NuxtPage />\n</NuxtLayout>'.split('\n').map((line, i) => (i === 1 ? `  ${line}` : line));

  return {
    dependencies: ['nuxt', 'vue', 'vue-router'],
    devDependencies: ['typescript', 'vue-tsc', '@types/node'],
    scripts: {
      dev: 'nuxt dev',
      build: 'nuxt build',
      start: 'node .output/server/index.mjs',
      typecheck: 'nuxt typecheck',
      postinstall: 'nuxt prepare',
    },
    ignore: ['.nuxt', '.output', '.data'],
    structure: [
      ['app/pages', 'pages, routed by file name'],
      ['app/layouts', 'shells shared by pages'],
      ['app/components', 'components, imported automatically'],
      ['server/api', 'API endpoints'],
      ['server/utils', 'server-only code'],
      ['shared', 'code used by both the app and the server'],
    ],
    files: {
      'nuxt.config.ts': code(
        tailwind && "import tailwindcss from '@tailwindcss/vite';",
        tailwind && '',
        'export default defineNuxtConfig({',
        "  compatibilityDate: '2026-12-01',",
        modules.length > 0 && `  modules: [${modules.map((module) => `'${module}'`).join(', ')}],`,
        "  css: ['~/assets/css/main.css'],",
        `  app: { head: { title: '${name}', htmlAttrs: { lang: 'en' } } },`,
        tailwind && '  vite: { plugins: [tailwindcss()] },',
        '});',
      ),
      'tsconfig.json': json({ files: [], references: ['app', 'server', 'shared', 'node'].map((part) => ({ path: `./.nuxt/tsconfig.${part}.json` })) }),
      'app/assets/css/main.css': ui ? styles((id) => id === 'tailwind').replace("'tailwindcss';\n", "'tailwindcss';\n@import '@nuxt/ui';\n") : styles(has),
      'app/app.vue': code('<template>', ...(ui ? ['  <UApp>', ...page.map((l) => `    ${l}`), '  </UApp>'] : page.map((l) => `  ${l}`)), '</template>'),
      'app/layouts/default.vue': code('<template>', '  <main>', '    <slot />', '  </main>', '</template>'),
      'app/pages/index.vue': code('<template>', '  <div>', `    <h1>${TITLE}</h1>`, '    <p>Edit app/pages/index.vue to get started.</p>', '  </div>', '</template>'),
      'server/api/health.get.ts': code("export default defineEventHandler(() => ({ status: 'ok' }));"),
      ...(zod
        ? {
            'server/utils/users.ts': userStore('#shared/utils/user'),
            'server/api/users.get.ts': code('export default defineEventHandler(() => listUsers());'),
            'server/api/users.post.ts': code(
              "import { User } from '#shared/utils/user';",
              '',
              'export default defineEventHandler(async (event) => {',
              '  const user = User.safeParse(await readBody(event));',
              "  if (!user.success) throw createError({ statusCode: 400, statusMessage: 'Invalid user', data: user.error.issues });",
              '  setResponseStatus(event, 201);',
              '  return createUser(user.data);',
              '});',
            ),
          }
        : {}),
    },
  };
}
