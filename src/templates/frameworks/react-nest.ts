import { code, type Part, type Project } from '../part.js';

/** The repository around the two applications. Their own files come from the React and NestJS templates. */
export function reactNest({ packageManager, has }: Project): Part {
  // npm comes with Node.js, so this works whichever package manager installed the project.
  const both = (script: string) => `npm run ${script} --prefix apps/api && npm run ${script} --prefix apps/web`;
  return {
    devDependencies: ['concurrently'],
    manifest: { workspaces: ['apps/*'] },
    scripts: {
      dev: 'concurrently --kill-others --names web,api "npm run dev --prefix apps/web" "npm run dev --prefix apps/api"',
      build: both('build'),
      start: 'npm run start --prefix apps/api',
      typecheck: both('typecheck'),
      ...(has('vitest') ? { test: both('test') } : {}),
    },
    ignore: ['**/dist'],
    structure: [
      ['apps/web', 'React application, served by Vite'],
      ['apps/api', 'NestJS API. The web app reaches it under `/api` in development'],
    ],
    files: {
      ...(packageManager === 'pnpm' ? { 'pnpm-workspace.yaml': code('packages:', "  - 'apps/*'") } : {}),
      'apps/web/src/lib/api.ts': code(
        '/** Calls the API. Vite forwards /api to it in development; do the same in production. */',
        'export async function api<T>(path: string, init?: RequestInit): Promise<T> {',
        '  const response = await fetch(`/api${path}`, init);',
        '  if (!response.ok) throw new Error(`The API answered with status ${response.status}`);',
        '  return response.json() as Promise<T>;',
        '}',
      ),
      'apps/web/src/components/ApiMessage.tsx': code(
        "import { useEffect, useState } from 'react';",
        "import { api } from '../lib/api';",
        '',
        'export function ApiMessage() {',
        "  const [message, setMessage] = useState('Waiting for the API...');",
        '  useEffect(() => {',
        "    api<{ message: string }>('/')",
        '      .then((data) => setMessage(`The API says: ${data.message}`))',
        "      .catch(() => setMessage('The API is not running.'));",
        '  }, []);',
        '  return <p>{message}</p>;',
        '}',
      ),
    },
  };
}
