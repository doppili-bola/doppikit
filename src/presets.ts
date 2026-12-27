import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { compatible, getFramework, type FrameworkId } from './catalog.js';
import { CliError } from './ui/error.js';

export interface Preset {
  framework: FrameworkId;
  technologies: string[];
}

export const presetFile = (): string => join(process.env.DOPPIKIT_HOME ?? join(homedir(), '.doppikit'), 'presets.json');

export function loadPresets(): Record<string, Preset> {
  let source: string;
  try {
    source = readFileSync(presetFile(), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
  try {
    const entries = Object.entries(JSON.parse(source) as Record<string, Preset>);
    // Presets may name things a different version of DoppiKit does not know.
    return Object.fromEntries(
      entries.flatMap(([name, { framework, technologies }]) =>
        getFramework(framework) ? [[name, { framework, technologies: resolveSelection(framework, technologies) }]] : [],
      ),
    );
  } catch {
    throw new CliError('Your saved presets could not be read.', { fix: [`Fix or delete ${presetFile()}`] });
  }
}

export function savePreset(name: string, preset: Preset): void {
  const file = presetFile();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ ...loadPresets(), [name]: preset }, null, 2)}\n`);
}

export const validPresetName = (name: string): boolean => /^[a-z0-9][a-z0-9-_]*$/i.test(name);

/** Drops unknown and incompatible technologies. The first of two conflicting ones wins. */
export function resolveSelection(framework: FrameworkId, ids: string[]): string[] {
  const selected = new Set<string>();
  for (const id of ids) if (compatible(framework, selected).some((t) => t.id === id)) selected.add(id);
  return compatible(framework).filter((t) => selected.has(t.id)).map((t) => t.id);
}
