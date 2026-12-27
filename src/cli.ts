#!/usr/bin/env node
import { resolve } from 'node:path';
import { cd, create } from './create.js';
import { detectPackageManagers } from './exec.js';
import { defaults, help, parse, readFlags } from './flags.js';
import { loadPresets } from './presets.js';
import { projectName } from './target.js';
import { banner } from './ui/banner.js';
import { CliError, errorScreen } from './ui/error.js';
import { holdRawMode } from './ui/prompts.js';
import { successScreen } from './ui/success.js';
import { interactive } from './ui/terminal.js';
import { theme } from './ui/theme.js';
import { version } from './version.js';
import { stackLabel, wizard } from './wizard.js';

async function main(): Promise<void> {
  const args = parse();
  const { values } = args;
  if (values.version) return console.log(version);
  if (values.help) return console.log(help());

  const presets = loadPresets();
  const given = readFlags(args, presets);
  if (!values.yes && !interactive) {
    throw new CliError('Questions need an interactive terminal.', {
      fix: ['Skip them with --yes, for example:', `  doppikit ${given.target ?? 'my-app'} --framework react --with tailwind,zod --yes`],
    });
  }

  console.log(banner());
  const packageManagers = await detectPackageManagers();
  const install = !values['no-install'];
  if (install) {
    const missing = given.packageManager && !packageManagers.includes(given.packageManager);
    if (missing || packageManagers.length === 0) {
      throw new CliError(missing ? `${given.packageManager} is not installed.` : 'No package manager was found.', {
        fix: [packageManagers.length > 0 ? `Available here: ${packageManagers.join(', ')}` : 'Install Node.js with npm from https://nodejs.org', 'Or skip installation with --no-install.'],
      });
    }
  }

  const choices = values.yes
    ? defaults(given, presets, packageManagers[0] ?? 'npm')
    : await holdRawMode(() => wizard({ presets, packageManagers: packageManagers.length > 0 ? packageManagers : ['npm'], install, given }));
  if (!choices) return cancelled('Nothing was created.');

  const controller = new AbortController();
  const abort = () => controller.abort();
  process.on('SIGINT', abort).on('SIGTERM', abort);
  try {
    const { elapsed, warnings } = await create(choices, {
      install,
      git: !values['no-git'],
      verbose: Boolean(values.verbose),
      signal: controller.signal,
    });
    const { packageManager } = choices;
    const presetName = choices.savePreset ?? choices.preset;
    const saved = choices.savePreset !== undefined && !warnings.some((w) => w.startsWith('Save preset'));
    console.log(
      successScreen({
        name: projectName(choices.target),
        location: resolve(choices.target),
        stack: stackLabel(choices),
        preset: presetName && (saved || choices.preset) ? { name: presetName, saved } : undefined,
        elapsed,
        commands: [...cd(choices.target), ...(install ? [] : [`${packageManager} install`]), `${packageManager}${packageManager === 'npm' ? ' run' : ''} dev`],
        warnings,
      }),
    );
  } catch (error) {
    if (!controller.signal.aborted) throw error;
    cancelled(`Unfinished files are in ${resolve(choices.target)}`);
  } finally {
    process.off('SIGINT', abort).off('SIGTERM', abort);
  }
}

function cancelled(detail: string): void {
  console.log(`${theme.muted(theme.symbols.end)}  Cancelled. ${theme.muted(detail)}\n`);
  process.exitCode = 130;
}

main().catch((error: unknown) => {
  console.error(errorScreen(error));
  process.exitCode = error instanceof CliError ? (error.options.code ?? 1) : 1;
});
