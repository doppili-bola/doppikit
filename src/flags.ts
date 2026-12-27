import { parseArgs } from 'node:util';
import { compatible, frameworks, getFramework, getTechnology, technologies, type FrameworkId } from './catalog.js';
import { PACKAGE_MANAGERS, type PackageManager } from './exec.js';
import { resolveSelection, validPresetName, type Preset } from './presets.js';
import { checkTarget } from './target.js';
import { CliError } from './ui/error.js';
import { fields } from './ui/summary.js';
import { columns } from './ui/terminal.js';
import { theme } from './ui/theme.js';
import { version } from './version.js';
import type { Choices } from './wizard.js';

const flags = {
  framework: { type: 'string', short: 'f' },
  with: { type: 'string', short: 'w' },
  preset: { type: 'string', short: 'p' },
  'save-preset': { type: 'string' },
  pm: { type: 'string' },
  yes: { type: 'boolean', short: 'y' },
  'no-install': { type: 'boolean' },
  'no-git': { type: 'boolean' },
  verbose: { type: 'boolean' },
  ascii: { type: 'boolean' },
  version: { type: 'boolean', short: 'v' },
  help: { type: 'boolean', short: 'h' },
} as const;

export function help(): string {
  const { bold, muted } = theme;
  const section = (title: string, entries: Array<[string, string]>) => ['', bold(title), ...fields(entries, columns() - 2).map((l) => `  ${l}`)];
  return [
    `${bold('doppikit')} ${muted(`v${version}`)}`,
    '',
    'Usage: doppikit [project-name] [options]',
    ...section('Options', [
      ['-f, --framework <id>', 'Framework to use'],
      ['-w, --with <ids>', 'Technologies, separated by commas'],
      ['-p, --preset <name>', 'Start from a saved preset'],
      ['--save-preset <name>', 'Save this stack as a preset'],
      ['--pm <name>', PACKAGE_MANAGERS.join(', ')],
      ['-y, --yes', 'Skip all questions and use defaults'],
      ['--no-install', 'Do not install dependencies'],
      ['--no-git', 'Do not initialize a Git repository'],
      ['--verbose', 'Show package manager output'],
      ['--ascii', 'Use ASCII symbols only'],
      ['-v, --version', 'Print the version'],
      ['-h, --help', 'Print this help'],
    ]),
    ...section('Frameworks', [['ids', frameworks.map((f) => f.id).join(', ')]]),
    ...section('Technologies', [['ids', technologies.map((t) => t.id).join(', ')]]),
    '',
  ].join('\n');
}

export function parse(args = process.argv.slice(2)) {
  try {
    return parseArgs({ args, options: flags, allowPositionals: true });
  } catch (error) {
    const message = (error as Error).message.split('. ')[0]!;
    throw new CliError(message, { fix: ['Run doppikit --help to see all options.'] });
  }
}

/** Turns flags into answers, rejecting anything unknown before the first question. */
export function readFlags({ values, positionals }: ReturnType<typeof parse>, presets: Record<string, Preset>): Partial<Choices> {
  const given: Partial<Choices> = {};
  if (positionals.length > 1) throw new CliError('Only one project name is allowed.', { fix: [`Try: doppikit ${positionals.join('-')}`] });

  const [target] = positionals;
  if (target !== undefined) {
    const problem = checkTarget(target);
    if (problem) throw new CliError(`Cannot use "${target}" as the project name.`, { fix: [`${problem}.`] });
    given.target = target;
  }

  if (values.preset !== undefined) {
    if (values.framework !== undefined || values.with !== undefined) {
      throw new CliError('--preset cannot be combined with --framework or --with.', { fix: ['A preset already defines the whole stack.'] });
    }
    if (!Object.hasOwn(presets, values.preset)) {
      const names = Object.keys(presets).join(', ');
      throw new CliError(`There is no preset named "${values.preset}".`, {
        fix: [names ? `Saved presets: ${names}` : 'You have no saved presets yet. Create one with --save-preset <name>.'],
      });
    }
    given.preset = values.preset;
  }

  if (values.framework !== undefined) {
    if (!getFramework(values.framework)) {
      throw new CliError(`Unknown framework "${values.framework}".`, { fix: [`Available: ${frameworks.map((f) => f.id).join(', ')}`] });
    }
    given.framework = values.framework as FrameworkId;
  }

  if (values.with !== undefined) {
    const framework = given.framework;
    if (!framework) throw new CliError('--with needs a framework.', { fix: ['Add --framework <id>, for example --framework react.'] });
    const ids = values.with.split(',').map((id) => id.trim()).filter(Boolean);
    const resolved = resolveSelection(framework, ids);
    const rejected = ids.find((id) => !resolved.includes(id));
    if (rejected !== undefined) {
      const reason = !getTechnology(rejected)
        ? `Unknown technology "${rejected}".`
        : `${getTechnology(rejected)!.label} does not work with the rest of this stack.`;
      throw new CliError(reason, { fix: [`Available for ${framework}: ${compatible(framework).map((t) => t.id).join(', ')}`] });
    }
    given.technologies = resolved;
  }

  if (values['save-preset'] !== undefined) {
    if (!validPresetName(values['save-preset'])) throw new CliError('Preset names use letters, numbers, dashes and underscores.');
    given.savePreset = values['save-preset'];
  }

  if (values.pm !== undefined) {
    if (!PACKAGE_MANAGERS.includes(values.pm as PackageManager)) {
      throw new CliError(`Unknown package manager "${values.pm}".`, { fix: [`Available: ${PACKAGE_MANAGERS.join(', ')}`] });
    }
    given.packageManager = values.pm as PackageManager;
  }
  return given;
}

export function defaults(given: Partial<Choices>, presets: Record<string, Preset>, packageManager: PackageManager): Choices {
  const target = given.target ?? 'my-app';
  const problem = checkTarget(target);
  if (problem) throw new CliError(`Cannot create ${target}.`, { fix: [`${problem}.`, 'Pass another project name.'] });
  const stack: Preset = given.preset
    ? presets[given.preset]!
    : { framework: given.framework ?? 'react', technologies: given.technologies ?? [] };
  return { packageManager, ...given, ...stack, target };
}
