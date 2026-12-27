import type { FrameworkId } from '../catalog.js';

export type Files = Record<string, string>;

/** What a framework or technology adds to a project. */
export interface Part {
  dependencies?: string[];
  devDependencies?: string[];
  scripts?: Record<string, string>;
  files?: Files;
  /** Extra package.json fields. */
  manifest?: Record<string, unknown>;
  /** Generated files and folders that Git and the linters must skip. */
  ignore?: string[];
  /** Main folders, explained in the README. */
  structure?: Array<[path: string, purpose: string]>;
}

export interface Project {
  name: string;
  framework: FrameworkId;
  technologies: string[];
  packageManager: string;
  has: (id: string) => boolean;
  /** Set for a web app whose API lives in the same repository. */
  api?: boolean;
}

/** Where technologies put their files. */
export interface Layout {
  source: string;
  user: string;
  database: string;
  test: string;
}

const src: Layout = { source: 'src', user: 'src/lib/user.ts', database: 'src/db', test: 'src/example.test.ts' };

/** Frameworks with their own conventions. All others use `src`. */
const layouts: Partial<Record<FrameworkId, Partial<Layout>>> = {
  // Everything in shared/utils and server/utils is imported automatically, tests included.
  nuxt: { source: 'app', user: 'shared/utils/user.ts', database: 'server/db', test: 'tests/example.test.ts' },
  sveltekit: { database: 'src/lib/server/db' },
  // React Router keeps .server folders out of the browser bundle.
  'react-router': { source: 'app', user: 'app/lib/user.ts', database: 'app/.server/db', test: 'app/example.test.ts' },
};

export const layout = (framework: FrameworkId): Layout => ({ ...src, ...layouts[framework] });

export const TITLE = 'Ready to code.';

export const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** Joins lines, leaving out the ones that are false. */
export const code = (...lines: Array<string | false | undefined>): string => `${lines.filter((l) => l !== false && l !== undefined).join('\n')}\n`;

/** The users of the example API. */
export const userStore = (userModule: string): string =>
  code(
    `import type { User } from '${userModule}';`,
    '',
    '// Kept in memory. Replace this with your database.',
    'const users: User[] = [];',
    '',
    'export const listUsers = (): User[] => users;',
    '',
    'export function createUser(user: User): User {',
    '  users.push(user);',
    '  return user;',
    '}',
  );
