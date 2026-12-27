// Generates real projects and checks them: npm run verify [framework...]
// For each framework: every technology together, then Biome instead of ESLint, then none at all.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from './bundle.mjs';

const PARALLEL = Number(process.env.VERIFY_PARALLEL ?? 3);
const wanted = process.argv.slice(2);
// VERIFY_REUSE points at the projects kept by an earlier run, to install only what changed.
const reuse = process.env.VERIFY_REUSE;
const root = reuse ?? mkdtempSync(join(process.env.VERIFY_DIR ?? tmpdir(), 'doppikit-verify-'));
const load = async (name, path = name) => {
  const file = join(root, `${name}.mjs`);
  await bundle(`src/${path}.ts`, file);
  return import(pathToFileURL(file));
};
const { compatible, frameworks, isVite } = await load('catalog');
const { blueprint } = await load('templates', 'templates/index');
const queue = frameworks.map((f) => f.id).filter((id) => wanted.length === 0 || wanted.includes(id));

const pathKey = Object.keys(process.env).find((name) => name.toLowerCase() === 'path') ?? 'PATH';

/** Runs a package.json script the way npm would, minus the extra npm process. */
function script(cwd, name, bin = cwd) {
  const { scripts } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  return sh(cwd, scripts[name], { [pathKey]: join(bin, 'node_modules/.bin') + delimiter + process.env[pathKey] });
}

function sh(cwd, command, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CI: '1', NEXT_TELEMETRY_DISABLED: '1', ...env } });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => (code === 0 ? resolve(output) : reject(new Error(`${command} (exit ${code})\n${output.slice(-3000)}`))));
  });
}

function generate(dir, framework, technologies) {
  const plan = blueprint({ name: 'demo', framework, technologies, packageManager: 'npm' });
  for (const files of [plan.base, ...plan.technologies.map((t) => t.files)]) {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
  }
}

/** Starts the built application and uses it: the home page, then the users endpoint with and without a valid user. */
async function serves(dir, port, { cwd = dir, users = '/users', html = false, docs = false } = {}) {
  const [command, ...args] = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')).scripts.start.split(' ');
  // Started without a shell, so that it can be stopped on Windows too.
  const entry = command === 'node' ? args : [join('node_modules', '@react-router/serve/bin.cjs'), ...args];
  const child = spawn(process.execPath, entry, { cwd, env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (log += chunk));
  const url = `http://127.0.0.1:${port}`;
  const post = (body) => fetch(url + users, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    // The first start is slow when security software scans every file.
    for (let i = 0; i < 360 && child.exitCode === null; i++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const response = await fetch(url).catch(() => undefined);
      if (!response) continue;
      const home = await response.text();
      if (!response.ok || !home.includes('Ready to code.')) throw new Error(`Unexpected home page (${response.status})\n${home.slice(0, 1500)}`);
      if (html) {
        const health = await fetch(`${url}/api/health`);
        if ((await health.json()).status !== 'ok') throw new Error('Unexpected response from /api/health');
      }
      const invalid = await post({ name: 'Ada', email: 'nope' });
      if (invalid.status !== 400) throw new Error(`An invalid user got status ${invalid.status}`);
      const valid = await post({ name: 'Ada', email: 'ada@example.com' });
      if (valid.status !== 201) throw new Error(`A valid user got status ${valid.status}: ${await valid.text()}`);
      if (html && (await (await fetch(url + users)).json()).length !== 1) throw new Error('The new user is not listed');
      if (docs && !(await fetch(`${url}/docs-json`)).ok) throw new Error('No OpenAPI document');
      return;
    }
    throw new Error(`The built server did not answer`);
  } catch (error) {
    throw new Error(`${error.message}\n${log.slice(-2000)}`);
  } finally {
    child.kill();
  }
}

async function verify(framework) {
  const dir = join(root, framework);
  const all = compatible(framework).map((t) => t.id);
  const failures = [];
  const step = async (name, run) => {
    const started = Date.now();
    try {
      await run();
      console.log(`ok    ${framework} ${name} ${((Date.now() - started) / 1000).toFixed(0)}s`);
      return true;
    } catch (error) {
      failures.push(name);
      console.log(`FAIL  ${framework} ${name}\n${error.message}`);
      return false;
    }
  };
  if (reuse && existsSync(dir)) {
    for (const entry of readdirSync(dir)) {
      if (entry !== 'node_modules' && entry !== 'package-lock.json') rmSync(join(dir, entry), { recursive: true, force: true });
    }
  }
  generate(dir, framework, all.filter((id) => id !== 'biome'));
  if (!(await step('install', () => sh(dir, 'npm install --no-audit --no-fund')))) return failures;
  for (const name of ['typecheck', 'lint', 'test', 'build']) await step(name, () => script(dir, name));
  const port = 4300 + frameworks.findIndex((f) => f.id === framework);
  if (['nest', 'hono', 'express'].includes(framework)) await step('start', () => serves(dir, port, { docs: framework === 'nest' }));
  else if (framework === 'react-nest') await step('start', () => serves(dir, port, { cwd: join(dir, 'apps/api'), docs: true }));
  else if (!isVite(framework) && framework !== 'next') await step('start', () => serves(dir, port, { users: '/api/users', html: true }));
  if (all.includes('drizzle')) await step('db:push', () => script(dir, 'db:push'));

  const biome = blueprint({ name: 'demo', framework, technologies: ['biome'], packageManager: 'npm' });
  if (await step('biome install', () => sh(dir, `npm install --no-audit --no-fund -D @biomejs/biome@${JSON.parse(biome.base['package.json']).devDependencies['@biomejs/biome'].replace('^', '')}`))) {
    writeFileSync(join(dir, 'biome.json'), biome.technologies[0].files['biome.json']);
    // Biome reads .gitignore only inside a repository.
    await step('biome lint', () => sh(dir, 'git init --quiet && node node_modules/@biomejs/biome/bin/biome lint --error-on-warnings'));
  }

  // Nested, so that it resolves the packages installed above.
  const bare = join(dir, 'bare');
  generate(bare, framework, []);
  await step('bare build', () => script(bare, 'build', dir));
  return failures;
}

const failed = [];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) failed.push(...(await verify(id)).map((name) => `${id} ${name}`));
  }),
);
if (failed.length === 0 && !reuse) rmSync(root, { recursive: true, force: true, maxRetries: 5 });
console.log(failed.length > 0 ? `\nFailed: ${failed.join(', ')}\nProjects kept in ${root}` : '\nAll templates work.');
process.exitCode = failed.length > 0 ? 1 : 0;
