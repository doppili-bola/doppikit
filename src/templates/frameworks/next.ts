import { code, json, TITLE, type Part, type Project } from '../part.js';
import { styles } from '../styles.js';

export function next({ name, has }: Project): Part {
  const query = has('react-query');
  const themes = has('next-themes');
  const providers = query || themes;
  let children = '{children}';
  if (themes) children = `<ThemeProvider attribute="class">${children}</ThemeProvider>`;
  if (query) children = `<QueryClientProvider client={client}>${children}</QueryClientProvider>`;
  return {
    dependencies: ['next', 'react', 'react-dom'],
    devDependencies: ['typescript', '@types/node', '@types/react', '@types/react-dom'],
    scripts: { dev: 'next dev', build: 'next build', start: 'next start', typecheck: 'next typegen && tsc --noEmit' },
    files: {
      'next.config.ts': code("import type { NextConfig } from 'next';", '', 'const config: NextConfig = {};', '', 'export default config;'),
      'tsconfig.json': json({
        compilerOptions: {
          target: 'ES2022',
          lib: ['dom', 'dom.iterable', 'esnext'],
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          esModuleInterop: true,
          module: 'esnext',
          moduleResolution: 'bundler',
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: 'react-jsx',
          incremental: true,
          plugins: [{ name: 'next' }],
          paths: { '@/*': ['./src/*'] },
        },
        include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts', '.next/dev/types/**/*.ts'],
        exclude: ['node_modules'],
      }),
      'src/app/globals.css': styles(has),
      'src/app/layout.tsx': code(
        "import type { Metadata } from 'next';",
        "import type { ReactNode } from 'react';",
        providers && "import { Providers } from './providers';",
        "import './globals.css';",
        '',
        `export const metadata: Metadata = { title: '${name}' };`,
        '',
        'export default function RootLayout({ children }: { children: ReactNode }) {',
        '  return (',
        themes ? '    <html lang="en" suppressHydrationWarning>' : '    <html lang="en">',
        providers ? '      <body><Providers>{children}</Providers></body>' : '      <body>{children}</body>',
        '    </html>',
        '  );',
        '}',
      ),
      ...(providers
        ? {
            'src/app/providers.tsx': code(
              "'use client';",
              '',
              query && "import { QueryClient, QueryClientProvider } from '@tanstack/react-query';",
              themes && "import { ThemeProvider } from 'next-themes';",
              `import { type ReactNode${query ? ', useState' : ''} } from 'react';`,
              '',
              'export function Providers({ children }: { children: ReactNode }) {',
              query && '  const [client] = useState(() => new QueryClient());',
              `  return ${children === '{children}' ? '<>{children}</>' : children};`,
              '}',
            ),
          }
        : {}),
      'src/app/page.tsx': code(
        'export default function Home() {',
        '  return (',
        '    <main>',
        `      <h1>${TITLE}</h1>`,
        '      <p>Edit src/app/page.tsx to get started.</p>',
        '    </main>',
        '  );',
        '}',
      ),
    },
  };
}
