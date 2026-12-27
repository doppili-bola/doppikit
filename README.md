# DoppiKit

One command. Ready to code.

DoppiKit creates a TypeScript project from the framework and tools you pick, installs it and gets out of the way.

```sh
npx doppikit-cli
```

Requires Node.js 22.13 or later.

## Frameworks

| | |
| --- | --- |
| Frontend | React, Vue, Svelte, Vanilla |
| Full-stack | Next.js, Nuxt, SvelteKit, TanStack Start, React Router, Astro, React + NestJS |
| Backend | NestJS, Hono, Express |

Each framework only offers the tools that suit it: Nuxt gets Nuxt UI and Pinia, SvelteKit gets Superforms, NestJS gets its own modules. **React + NestJS** creates one repository with `apps/web` and `apps/api`.

Some frameworks need a newer Node.js than DoppiKit itself: Astro 22.23.4, Nuxt 22.22.3 and React Router 22.22.

## Without questions

```sh
npx doppikit-cli my-app --framework react --with tailwind,zod,vitest --yes
```

| Option | |
| --- | --- |
| `-f, --framework <id>` | `react`, `vue`, `svelte`, `vanilla`, `next`, `nuxt`, `sveltekit`, `tanstack-start`, `react-router`, `astro`, `react-nest`, `nest`, `hono`, `express` |
| `-w, --with <ids>` | Technologies, separated by commas. See `--help` for all of them |
| `-p, --preset <name>` | Start from a saved preset |
| `--save-preset <name>` | Save this stack as a preset |
| `--pm <name>` | `npm`, `pnpm`, `yarn`, `bun` |
| `-y, --yes` | Skip all questions. Defaults to plain React |
| `--no-install`, `--no-git` | Skip a step |
| `--verbose` | Show package manager output |
| `--ascii` | Use ASCII symbols only |

## Keys

Arrow keys move, <kbd>Space</kbd> toggles, <kbd>Enter</kbd> confirms, <kbd>Esc</kbd> goes back one question and <kbd>Ctrl</kbd>+<kbd>C</kbd> cancels. Type to search in the technology list.

## Terminals

Colors adapt to truecolor, 256 and 16 color terminals, and `NO_COLOR` is respected. Classic Windows console windows get ASCII symbols; set `DOPPIKIT_UNICODE=1` if your font has the Unicode ones.

Presets are stored in `~/.doppikit/presets.json`. Set `DOPPIKIT_HOME` to move them.

## Development

```sh
npm test         # builds, then drives the CLI in a pseudo-terminal
npm run verify   # generates, installs and builds every template (slow, needs network)
```

To add a framework, list it in `src/catalog.ts`, write a module in `src/templates/frameworks/` and register it in that folder's `index.ts`. Technologies live in `src/templates/technologies.ts` and package versions in `src/templates/versions.ts`.

Colors and symbols live in `src/ui/theme.ts` and `src/ui/symbols.ts`; nothing else defines its own.
