import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { getFramework, getTechnology } from './catalog.js';
import { CommandError, exec, hasGit, insideRepository } from './exec.js';
import { savePreset } from './presets.js';
import { projectName } from './target.js';
import { blueprint } from './templates/index.js';
import type { Files } from './templates/part.js';
import { CliError } from './ui/error.js';
import { runTasks, type RunResult, type Task } from './ui/spinner.js';
import type { Choices } from './wizard.js';

export interface CreateOptions {
  install: boolean;
  git: boolean;
  verbose: boolean;
  signal: AbortSignal;
}

const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;

function write(root: string, files: Files): void {
  for (const [path, content] of Object.entries(files)) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}

export async function create(choices: Choices, options: CreateOptions): Promise<RunResult> {
  const root = resolve(choices.target);
  const plan = blueprint({ ...choices, name: projectName(choices.target) });
  const { packageManager } = choices;

  const tasks: Task[] = [
    {
      title: `Create ${getFramework(choices.framework)!.label} project`,
      detail: count(Object.keys(plan.base).length, 'file'),
      run: () => write(root, plan.base),
    },
    ...plan.technologies.map(({ id, files }) => ({
      title: `Configure ${getTechnology(id)!.label}`,
      detail: count(Object.keys(files).length, 'file'),
      run: () => write(root, files),
    })),
  ];

  if (choices.savePreset) {
    const name = choices.savePreset;
    tasks.push({
      title: 'Save preset',
      detail: name,
      optional: true,
      run: () => savePreset(name, { framework: choices.framework, technologies: choices.technologies }),
    });
  }

  if (options.git && !insideRepository(root) && (await hasGit())) {
    tasks.push({
      title: 'Initialize Git',
      optional: true,
      parallel: true,
      run: async (signal) => void (await exec('git', ['init', '--quiet'], { cwd: root, signal })),
    });
  }

  // Last, because it is slow and the most likely to fail. Everything else is in place by then.
  if (options.install) {
    tasks.push({
      title: 'Install dependencies',
      detail: `${count(plan.packages, 'package')} with ${packageManager}`,
      run: async (signal) => {
        const quiet = packageManager === 'npm' ? ['--no-audit', '--no-fund'] : [];
        try {
          await exec(packageManager, ['install', ...quiet], { cwd: root, signal, verbose: options.verbose });
        } catch (error) {
          if (signal.aborted || !(error instanceof CommandError)) throw error;
          throw new CliError('Dependencies could not be installed.', {
            log: error.output,
            fix: [
              ...advice(error.output),
              'Your project files are in place. To retry:',
              ...cd(choices.target).map((command) => `  ${command}`),
              `  ${packageManager} install`,
            ],
          });
        }
      },
    });
  }

  return runTasks(`Creating ${projectName(choices.target)}`, tasks, options);
}

function advice(output: string): string[] {
  if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EAI_AGAIN|network/i.test(output)) return ['Check your internet connection or proxy settings.', ''];
  if (/UNABLE_TO_VERIFY|SELF_SIGNED|CERT_/i.test(output)) return ['A certificate was not trusted. Behind a corporate proxy, set NODE_EXTRA_CA_CERTS.', ''];
  if (/EACCES|EPERM/i.test(output)) return ['Permission was denied. Close programs using this folder and check its permissions.', ''];
  if (/ENOSPC/i.test(output)) return ['The disk is full.', ''];
  return [];
}

export function cd(target: string): string[] {
  const path = relative(process.cwd(), resolve(target)) || '.';
  if (path === '.') return [];
  return [`cd ${/[\s&()']/.test(path) ? `"${path}"` : path}`];
}
