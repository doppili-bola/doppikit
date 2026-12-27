import { code, json, TITLE, type Files, type Part, type Project } from '../part.js';
import { styles } from '../styles.js';

/** Client-side projects: React, Vue, Svelte and plain TypeScript. */
export function vite({ framework, name, has, api }: Project): Part {
  const plugin = {
    react: ["import react from '@vitejs/plugin-react';", 'react()'],
    vue: ["import vue from '@vitejs/plugin-vue';", 'vue()'],
    svelte: ["import { svelte } from '@sveltejs/vite-plugin-svelte';", 'svelte()'],
    vanilla: [],
  }[framework as 'react' | 'vue' | 'svelte' | 'vanilla'];
  const plugins = [plugin[1], has('tailwind') && 'tailwindcss()'].filter(Boolean).join(', ');
  const check = {
    react: 'tsc --noEmit',
    vue: 'vue-tsc --noEmit',
    // Its default mode does not resolve .svelte imports with TypeScript 6.
    svelte: 'svelte-check --incremental',
    vanilla: 'tsc --noEmit',
  }[
    framework as 'react' | 'vue' | 'svelte' | 'vanilla'
  ];
  const shared: Files = {
    'index.html': code(
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <meta charset="UTF-8" />',
      '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      `    <title>${name}</title>`,
      '  </head>',
      '  <body>',
      '    <div id="app"></div>',
      `    <script type="module" src="/src/main.${framework === 'react' ? 'tsx' : 'ts'}"></script>`,
      '  </body>',
      '</html>',
    ),
    'vite.config.ts': code(
      has('tailwind') && "import tailwindcss from '@tailwindcss/vite';",
      plugin[0] ?? false,
      "import { defineConfig } from 'vite';",
      '',
      'export default defineConfig({',
      `  plugins: [${plugins}],`,
      api && "  server: { proxy: { '/api': { target: 'http://localhost:3000', rewrite: (path) => path.replace(/^\\/api/, '') } } },",
      '});',
    ),
    'tsconfig.json': json({
      compilerOptions: {
        target: 'ES2023',
        lib: ['ES2023', 'DOM', 'DOM.Iterable'],
        module: 'ESNext',
        moduleResolution: 'bundler',
        types: framework === 'svelte' ? ['svelte', 'vite/client'] : ['vite/client'],
        ...(framework === 'react' ? { jsx: 'react-jsx' } : {}),
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        isolatedModules: true,
        verbatimModuleSyntax: true,
        allowImportingTsExtensions: true,
      },
      include: ['src', '*.config.ts'],
    }),
    'src/style.css': styles(has),
  };
  const scripts = { dev: 'vite', build: `${check} && vite build`, preview: 'vite preview', typecheck: check };

  switch (framework) {
    case 'react': {
      const query = has('react-query');
      const router = has('react-router');
      let app = '<App />';
      if (router) app = `<BrowserRouter>${app}</BrowserRouter>`;
      if (query) app = `<QueryClientProvider client={queryClient}>${app}</QueryClientProvider>`;
      const home = ['<main>', `  <h1>${TITLE}</h1>`, '  <p>Edit src/App.tsx to get started.</p>', ...(api ? ['  <ApiMessage />'] : []), '</main>'];
      const component = (fn: string, body: string[]) => [`function ${fn}() {`, '  return (', ...body.map((l) => `    ${l}`), '  );', '}'];
      return {
        dependencies: ['react', 'react-dom'],
        devDependencies: ['typescript', 'vite', '@vitejs/plugin-react', '@types/react', '@types/react-dom'],
        scripts,
        files: {
          ...shared,
          'src/main.tsx': code(
            query && "import { QueryClient, QueryClientProvider } from '@tanstack/react-query';",
            "import { StrictMode } from 'react';",
            "import { createRoot } from 'react-dom/client';",
            router && "import { BrowserRouter } from 'react-router';",
            "import { App } from './App';",
            "import './style.css';",
            '',
            query && 'const queryClient = new QueryClient();',
            query && '',
            "const root = document.getElementById('app');",
            "if (!root) throw new Error('Missing #app element');",
            '',
            `createRoot(root).render(<StrictMode>${app}</StrictMode>);`,
          ),
          'src/App.tsx': router
            ? code(
                "import { Route, Routes } from 'react-router';",
                api && "import { ApiMessage } from './components/ApiMessage';",
                '',
                ...component('Home', home),
                '',
                ...component('App', ['<Routes>', '  <Route path="/" element={<Home />} />', '</Routes>']).map((l, i) => (i === 0 ? `export ${l}` : l)),
              )
            : code(
                ...(api ? ["import { ApiMessage } from './components/ApiMessage';", ''] : []),
                ...component('App', home).map((l, i) => (i === 0 ? `export ${l}` : l))),
        },
      };
    }
    case 'vue': {
      const router = has('vue-router');
      const home = code('<template>', '  <main>', `    <h1>${TITLE}</h1>`, `    <p>Edit src/${router ? 'pages/Home' : 'App'}.vue to get started.</p>`, '  </main>', '</template>');
      return {
        dependencies: ['vue'],
        devDependencies: ['typescript', 'vite', '@vitejs/plugin-vue', 'vue-tsc'],
        scripts,
        files: {
          ...shared,
          'src/main.ts': code(
            has('vue-query') && "import { VueQueryPlugin } from '@tanstack/vue-query';",
            has('pinia') && "import { createPinia } from 'pinia';",
            "import { createApp } from 'vue';",
            "import App from './App.vue';",
            router && "import { router } from './router';",
            "import './style.css';",
            '',
            'const app = createApp(App);',
            has('pinia') && 'app.use(createPinia());',
            has('vue-query') && 'app.use(VueQueryPlugin);',
            router && 'app.use(router);',
            "app.mount('#app');",
          ),
          'src/App.vue': router ? code('<template>', '  <RouterView />', '</template>') : home,
          ...(router ? { 'src/pages/Home.vue': home } : {}),
        },
      };
    }
    case 'svelte':
      return {
        dependencies: ['svelte'],
        devDependencies: ['typescript', 'vite', '@sveltejs/vite-plugin-svelte', 'svelte-check'],
        scripts,
        files: {
          ...shared,
          'src/main.ts': code(
            "import { mount } from 'svelte';",
            "import App from './App.svelte';",
            "import './style.css';",
            '',
            "const target = document.getElementById('app');",
            "if (!target) throw new Error('Missing #app element');",
            '',
            'mount(App, { target });',
          ),
          'src/App.svelte': has('svelte-query')
            ? code(
                '<script lang="ts">',
                "  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';",
                '',
                '  const queryClient = new QueryClient();',
                '</script>',
                '',
                '<QueryClientProvider client={queryClient}>',
                '  <main>',
                `    <h1>${TITLE}</h1>`,
                '    <p>Edit src/App.svelte to get started.</p>',
                '  </main>',
                '</QueryClientProvider>',
              )
            : code('<main>', `  <h1>${TITLE}</h1>`, '  <p>Edit src/App.svelte to get started.</p>', '</main>'),
        },
      };
    default:
      return {
        devDependencies: ['typescript', 'vite'],
        scripts,
        files: {
          ...shared,
          'src/main.ts': code(
            "import './style.css';",
            '',
            "const app = document.getElementById('app');",
            "if (!app) throw new Error('Missing #app element');",
            '',
            'app.innerHTML = `',
            '  <main>',
            `    <h1>${TITLE}</h1>`,
            '    <p>Edit src/main.ts to get started.</p>',
            '  </main>',
            '`;',
          ),
        },
      };
  }
}
