export type FrameworkId = 'react' | 'vue' | 'svelte' | 'vanilla' | 'next' | 'nuxt' | 'sveltekit' | 'tanstack-start' | 'react-router' | 'astro' | 'react-nest' | 'nest' | 'hono' | 'express';

export interface Framework {
  id: FrameworkId;
  label: string;
  group: string;
  description: string;
  recommended?: boolean;
  /** Folders under apps/ and the framework in each, for repositories with several applications. */
  apps?: Record<string, FrameworkId>;
}

export interface Technology {
  id: string;
  label: string;
  group: string;
  description: string;
  recommended?: boolean;
  /** Frameworks this works with. Omitted means all of them. */
  frameworks?: FrameworkId[];
  conflicts?: string[];
}

const VITE: FrameworkId[] = ['react', 'vue', 'svelte', 'vanilla'];
const FULL_STACK: FrameworkId[] = ['next', 'nuxt', 'sveltekit', 'tanstack-start', 'react-router', 'astro'];
const REACT: FrameworkId[] = ['react', 'next', 'tanstack-start', 'react-router'];
const SERVER: FrameworkId[] = [...FULL_STACK, 'hono', 'express'];
const NOT_NEST: FrameworkId[] = [...VITE, ...SERVER];

export const isVite = (id: FrameworkId): boolean => VITE.includes(id);

export const frameworks: Framework[] = [
  { id: 'react', label: 'React', group: 'Frontend', description: 'Component UI library, served by Vite', recommended: true },
  { id: 'vue', label: 'Vue', group: 'Frontend', description: 'Approachable single-file components, served by Vite' },
  { id: 'svelte', label: 'Svelte', group: 'Frontend', description: 'Compiled components with a tiny runtime, served by Vite' },
  { id: 'vanilla', label: 'Vanilla', group: 'Frontend', description: 'Plain TypeScript with Vite, no framework' },
  { id: 'next', label: 'Next.js', group: 'Full-stack', description: 'React with server rendering and routing' },
  { id: 'nuxt', label: 'Nuxt', group: 'Full-stack', description: 'Vue with server rendering, file routes and a server' },
  { id: 'sveltekit', label: 'SvelteKit', group: 'Full-stack', description: 'Svelte with server rendering, routing and endpoints' },
  { id: 'tanstack-start', label: 'TanStack Start', group: 'Full-stack', description: 'React with fully typed routes and server functions' },
  { id: 'react-router', label: 'React Router', group: 'Full-stack', description: 'React with loaders and actions, formerly Remix' },
  { id: 'astro', label: 'Astro', group: 'Full-stack', description: 'Content sites that ship little JavaScript' },
  { id: 'react-nest', label: 'React + NestJS', group: 'Full-stack', description: 'A web app and an API in one repository', apps: { web: 'react', api: 'nest' } },
  { id: 'nest', label: 'NestJS', group: 'Backend', description: 'Structured framework with modules and dependency injection' },
  { id: 'hono', label: 'Hono', group: 'Backend', description: 'Small, fast API framework on web standards' },
  { id: 'express', label: 'Express', group: 'Backend', description: 'The classic Node.js web framework' },
];

export const technologies: Technology[] = [
  { id: 'tailwind', label: 'Tailwind CSS', group: 'Styling', description: 'Utility-first CSS framework', recommended: true, frameworks: [...VITE, ...FULL_STACK] },
  { id: 'nuxt-ui', label: 'Nuxt UI', group: 'Styling', description: 'Accessible components, built on Tailwind CSS', frameworks: ['nuxt'] },
  { id: 'lucide', label: 'Lucide', group: 'Styling', description: 'Consistent open-source icons', frameworks: ['react', 'vue', 'svelte', ...FULL_STACK] },
  { id: 'next-themes', label: 'next-themes', group: 'Styling', description: 'Dark mode without a flash on load', frameworks: ['next'] },
  { id: 'mode-watcher', label: 'mode-watcher', group: 'Styling', description: 'Dark mode without a flash on load', frameworks: ['sveltekit'] },
  { id: 'astro-react', label: 'React islands', group: 'Astro integrations', description: 'Interactive React components inside static pages', frameworks: ['astro'] },
  { id: 'mdx', label: 'MDX', group: 'Astro integrations', description: 'Components inside Markdown pages', recommended: true, frameworks: ['astro'] },
  { id: 'sitemap', label: 'Sitemap', group: 'Astro integrations', description: 'A sitemap for search engines', frameworks: ['astro'] },
  { id: 'nuxt-image', label: 'Nuxt Image', group: 'Images', description: 'Resized and optimized images', frameworks: ['nuxt'] },
  { id: 'react-router', label: 'React Router', group: 'Routing', description: 'Client-side routing for React', frameworks: ['react'] },
  { id: 'vue-router', label: 'Vue Router', group: 'Routing', description: 'The official router for Vue', frameworks: ['vue'] },
  { id: 'react-query', label: 'TanStack Query', group: 'Data', description: 'Async state, caching and refetching', frameworks: ['react', 'next', 'tanstack-start'] },
  { id: 'vue-query', label: 'TanStack Query', group: 'Data', description: 'Async state, caching and refetching', frameworks: ['vue'] },
  { id: 'svelte-query', label: 'TanStack Query', group: 'Data', description: 'Async state, caching and refetching', frameworks: ['svelte', 'sveltekit'] },
  { id: 'zustand', label: 'Zustand', group: 'State', description: 'Small store with a hooks API', frameworks: REACT },
  { id: 'jotai', label: 'Jotai', group: 'State', description: 'Atomic state for React', frameworks: REACT },
  { id: 'pinia', label: 'Pinia', group: 'State', description: 'The official store for Vue', frameworks: ['vue', 'nuxt'] },
  { id: 'react-hook-form', label: 'React Hook Form', group: 'Forms', description: 'Fast forms, checked with Zod when both are selected', frameworks: ['react', 'next', 'react-router'] },
  { id: 'vee-validate', label: 'VeeValidate', group: 'Forms', description: 'Form state and validation for Vue', frameworks: ['vue', 'nuxt'] },
  { id: 'tanstack-form', label: 'TanStack Form', group: 'Forms', description: 'Typed forms, with an example when Zod is selected', frameworks: ['tanstack-start'] },
  { id: 'superforms', label: 'Superforms', group: 'Forms', description: 'Server-checked forms, with an example when Zod is selected', frameworks: ['sveltekit'] },
  { id: 'config', label: 'Config', group: 'NestJS modules', description: 'Environment variables through ConfigService', recommended: true, frameworks: ['nest'] },
  { id: 'class-validator', label: 'Validation pipe', group: 'NestJS modules', description: 'ValidationPipe with class-validator DTOs', recommended: true, frameworks: ['nest'] },
  { id: 'swagger', label: 'Swagger', group: 'NestJS modules', description: 'OpenAPI documentation at /docs', recommended: true, frameworks: ['nest'] },
  { id: 'jwt', label: 'JWT auth', group: 'NestJS modules', description: 'Token signing and an AuthGuard for routes', frameworks: ['nest'] },
  { id: 'throttler', label: 'Throttler', group: 'NestJS modules', description: 'Rate limiting for every route', frameworks: ['nest'] },
  { id: 'schedule', label: 'Schedule', group: 'NestJS modules', description: 'Cron jobs with decorators', frameworks: ['nest'] },
  { id: 'websockets', label: 'WebSockets', group: 'NestJS modules', description: 'Realtime gateway on Socket.IO', frameworks: ['nest'] },
  { id: 'hono-middleware', label: 'Core middleware', group: 'Middleware', description: 'Built-in logger, CORS and secure headers', recommended: true, frameworks: ['hono'] },
  { id: 'helmet', label: 'Helmet', group: 'Middleware', description: 'Secure HTTP headers', recommended: true, frameworks: ['express'] },
  { id: 'cors', label: 'CORS', group: 'Middleware', description: 'Requests from other origins', frameworks: ['express'] },
  { id: 'morgan', label: 'Morgan', group: 'Middleware', description: 'HTTP request logging', frameworks: ['express'] },
  { id: 'rate-limit', label: 'Rate limit', group: 'Middleware', description: 'Limits repeated requests per client', frameworks: ['express'] },
  { id: 'typeorm', label: 'TypeORM', group: 'Database', description: 'The @nestjs/typeorm module with a local SQLite database', frameworks: ['nest'] },
  { id: 'drizzle', label: 'Drizzle ORM', group: 'Database', description: 'Typed SQL with a local SQLite database', frameworks: SERVER },
  { id: 'zod', label: 'Zod', group: 'Validation', description: 'Runtime schemas with inferred types', recommended: true, frameworks: NOT_NEST },
  { id: 'vueuse', label: 'VueUse', group: 'Utilities', description: 'Collection of composables for Vue', frameworks: ['vue', 'nuxt'] },
  { id: 'date-fns', label: 'date-fns', group: 'Utilities', description: 'Modular date helpers' },
  { id: 'biome', label: 'Biome', group: 'Code quality', description: 'One fast tool to lint and format', recommended: true, conflicts: ['eslint', 'prettier'] },
  { id: 'eslint', label: 'ESLint', group: 'Code quality', description: 'Pluggable linter with TypeScript rules', conflicts: ['biome'] },
  { id: 'prettier', label: 'Prettier', group: 'Code quality', description: 'Opinionated code formatter', conflicts: ['biome'] },
  { id: 'vitest', label: 'Vitest', group: 'Testing', description: 'Fast unit tests with a Jest-like API', recommended: true },
];

export const getFramework = (id: string): Framework | undefined => frameworks.find((f) => f.id === id);
export const getTechnology = (id: string): Technology | undefined => technologies.find((t) => t.id === id);

/** Technologies that fit the framework and do not conflict with the selection. */
export function compatible(framework: FrameworkId, selected: ReadonlySet<string> = new Set()): Technology[] {
  const used = Object.values(getFramework(framework)?.apps ?? { app: framework });
  return technologies.filter(
    (t) => (!t.frameworks || used.some((id) => t.frameworks!.includes(id))) && !t.conflicts?.some((id) => selected.has(id)),
  );
}

export const labels = (ids: string[]): string[] => ids.map((id) => getTechnology(id)?.label ?? id);
