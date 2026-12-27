import type { FrameworkId } from '../../catalog.js';
import type { Part, Project } from '../part.js';
import { astro } from './astro.js';
import { nest } from './nest.js';
import { next } from './next.js';
import { nuxt } from './nuxt.js';
import { reactNest } from './react-nest.js';
import { reactRouter } from './react-router.js';
import { server } from './server.js';
import { sveltekit } from './sveltekit.js';
import { tanstackStart } from './tanstack-start.js';
import { vite } from './vite.js';

/** To add a framework: list it in catalog.ts, write its module and register it here. */
export const frameworks: Record<FrameworkId, (project: Project) => Part> = {
  react: vite,
  vue: vite,
  svelte: vite,
  vanilla: vite,
  next,
  nuxt,
  sveltekit,
  'tanstack-start': tanstackStart,
  'react-router': reactRouter,
  astro,
  'react-nest': reactNest,
  nest,
  hono: server,
  express: server,
};
