import { compatible, getFramework, type FrameworkId } from '../catalog.js';
import { frameworks } from './frameworks/index.js';
import { code, json, type Files, type Part, type Project } from './part.js';
import { technology } from './technologies.js';
import { versions } from './versions.js';

export type Stack = Omit<Project, 'has'>;

export interface Blueprint {
  /** Files of the framework itself, plus package.json and friends. */
  base: Files;
  /** Configuration written per technology. Technologies that only add a dependency are absent. */
  technologies: Array<{ id: string; files: Files }>;
  packages: number;
}

interface Package extends Blueprint {
  parts: Part[];
  names: string[];
  scripts: Record<string, string>;
}

const toProject = (stack: Stack): Project => ({ ...stack, has: (id) => stack.technologies.includes(id) });

function build(stack: Stack): Package {
  const project = toProject(stack);
  const root = frameworks[project.framework](project);
  const extras = project.technologies.map((id) => ({ id, part: technology(id, project, root.ignore ?? []) }));
  const parts = [root, ...extras.map(({ part }) => part)];
  const collect = (key: 'dependencies' | 'devDependencies') =>
    Object.fromEntries([...new Set(parts.flatMap((part) => part[key] ?? []))].sort().map((name) => [name, versions[name]!]));
  const dependencies = collect('dependencies');
  const devDependencies = collect('devDependencies');
  const scripts: Record<string, string> = Object.assign({}, ...parts.map((part) => part.scripts));
  const manifest: Record<string, unknown> = Object.assign({}, ...parts.map((part) => part.manifest));
  return {
    base: {
      ...root.files,
      'package.json': json({ name: project.name, version: '0.1.0', private: true, type: 'module', ...manifest, scripts, dependencies, devDependencies }),
    },
    technologies: extras.flatMap(({ id, part }) => (part.files && Object.keys(part.files).length > 0 ? [{ id, files: part.files }] : [])),
    packages: Object.keys(dependencies).length + Object.keys(devDependencies).length,
    names: [...Object.keys(dependencies), ...Object.keys(devDependencies)],
    parts,
    scripts,
  };
}

export function blueprint(stack: Stack): Blueprint {
  const { apps } = getFramework(stack.framework)!;
  const { base, technologies, names, parts, scripts } = apps ? workspace(stack, apps) : build(stack);
  const run = stack.packageManager === 'npm' ? 'npm run' : stack.packageManager;
  const ignore = parts.flatMap((part) => part.ignore ?? []);
  const structure = parts.flatMap((part) => part.structure ?? []);

  return {
    base: {
      ...base,
      '.gitignore': code('node_modules', 'dist', '.next', '.svelte-check', 'next-env.d.ts', '.env', '.env.local', '*.db', '*.sqlite', '*.log', '*.tsbuildinfo', ...ignore),
      'README.md': code(
        `# ${stack.name}`,
        '',
        '```sh',
        `${stack.packageManager} install`,
        `${run} dev`,
        '```',
        '',
        ...(structure.length > 0 ? ['## Structure', '', ...structure.map(([path, purpose]) => `- \`${path}\`: ${purpose}`), ''] : []),
        '## Scripts',
        '',
        ...Object.entries(scripts).map(([name, command]) => `- \`${run} ${name}\`: \`${command}\``),
      ),
    },
    technologies,
    packages: new Set(names).size,
  };
}

/** Tools that check the whole repository are set up once, at its root. */
const ROOT_TOOLS = ['biome', 'eslint', 'prettier'];

/** Several applications in one repository. Each gets the technologies that suit its own framework. */
function workspace(stack: Stack, apps: Record<string, FrameworkId>): Package {
  const root = build({ ...stack, technologies: stack.technologies.filter((id) => ROOT_TOOLS.includes(id)) });
  const technologies = new Map(root.technologies.map(({ id, files }) => [id, { ...files }]));
  const result: Package = { ...root, base: { ...root.base }, names: [...root.names] };

  for (const [folder, framework] of Object.entries(apps)) {
    const fits = new Set(compatible(framework).map((t) => t.id));
    const app = build({
      ...stack,
      name: `${stack.name}-${folder}`,
      framework,
      api: 'api' in apps,
      technologies: stack.technologies.filter((id) => fits.has(id) && !ROOT_TOOLS.includes(id)),
    });
    const inFolder = (files: Files): Files => Object.fromEntries(Object.entries(files).map(([path, content]) => [`apps/${folder}/${path}`, content]));
    // The files of the repository win, e.g. a vite.config.ts that knows about the API.
    result.base = { ...inFolder(app.base), ...result.base };
    result.names.push(...app.names);
    for (const { id, files } of app.technologies) technologies.set(id, { ...technologies.get(id), ...inFolder(files) });
  }
  result.technologies = stack.technologies.flatMap((id) => (technologies.has(id) ? [{ id, files: technologies.get(id)! }] : []));
  return result;
}
