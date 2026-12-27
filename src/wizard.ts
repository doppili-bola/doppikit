import { compatible, frameworks, getFramework, labels, type FrameworkId } from './catalog.js';
import type { PackageManager } from './exec.js';
import { resolveSelection, validPresetName, type Preset } from './presets.js';
import { checkTarget, projectName } from './target.js';
import { multiselect, rewind, select, text, type Answer, type Option } from './ui/prompts.js';
import { fields, panel, type Field } from './ui/summary.js';
import { columns, rows } from './ui/terminal.js';

export interface Choices {
  target: string;
  preset?: string;
  framework: FrameworkId;
  technologies: string[];
  packageManager: PackageManager;
  savePreset?: string;
}

export interface WizardContext {
  presets: Record<string, Preset>;
  packageManagers: PackageManager[];
  install: boolean;
  /** Answers given as flags. Their questions are skipped. */
  given: Partial<Choices>;
}

type Draft = Partial<Choices>;

interface Step {
  /** Evaluated against the current answers, e.g. a preset already answers the stack questions. */
  skip: (draft: Draft) => boolean;
  /** Stores its answer in the draft, also when going back, so nothing typed is lost. */
  ask: (draft: Draft, previous: number) => Promise<Answer<unknown>['type']>;
}

const CUSTOM = '';

export async function wizard({ presets, packageManagers, install, given }: WizardContext): Promise<Choices | undefined> {
  const presetNames = Object.keys(presets);
  const applyPreset = (draft: Draft, name: string) => {
    if (name === (draft.preset ?? CUSTOM)) return;
    draft.preset = name || undefined;
    if (name) Object.assign(draft, presets[name]);
  };

  const steps: Step[] = [
    {
      skip: () => given.target !== undefined,
      async ask(draft, previous) {
        const answer = await text({
          label: 'Project name',
          previous,
          placeholder: 'my-app',
          fallback: 'my-app',
          initial: draft.target,
          validate: checkTarget,
        });
        if (answer.type !== 'cancel') draft.target = answer.value;
        return answer.type;
      },
    },
    {
      skip: () => presetNames.length === 0 || given.preset !== undefined || given.framework !== undefined,
      async ask(draft, previous) {
        const answer = await select({
          label: 'Start from',
          previous,
          initial: draft.preset ?? CUSTOM,
          options: [
            { value: CUSTOM, label: 'Custom stack', description: 'Choose a framework and technologies' },
            ...presetNames.map((name): Option => ({ value: name, label: name, description: stackLabel(presets[name]!) })),
          ],
        });
        if (answer.type === 'next') applyPreset(draft, answer.value);
        return answer.type;
      },
    },
    {
      skip: (draft) => given.framework !== undefined || draft.preset !== undefined,
      async ask(draft, previous) {
        const answer = await select({
          label: 'Framework',
          previous,
          initial: draft.framework,
          options: frameworks.map((f) => ({ ...f, value: f.id })),
        });
        if (answer.type !== 'cancel') draft.framework = answer.value as FrameworkId;
        return answer.type;
      },
    },
    {
      skip: (draft) => given.technologies !== undefined || draft.preset !== undefined,
      async ask(draft, previous) {
        const framework = draft.framework!;
        const answer = await multiselect({
          label: 'Technologies',
          previous,
          initial: resolveSelection(framework, draft.technologies ?? []),
          options: (selected) => compatible(framework, selected).map((t) => ({ ...t, value: t.id })),
        });
        if (answer.type !== 'cancel') draft.technologies = answer.value;
        return answer.type;
      },
    },
    {
      skip: () => given.packageManager !== undefined || packageManagers.length < 2,
      async ask(draft, previous) {
        const answer = await select({
          label: 'Package manager',
          previous,
          initial: draft.packageManager,
          options: packageManagers.map((name) => ({ value: name, label: name })),
        });
        if (answer.type !== 'cancel') draft.packageManager = answer.value as PackageManager;
        return answer.type;
      },
    },
    {
      skip: (draft) => given.savePreset !== undefined || draft.preset !== undefined,
      async ask(draft, previous) {
        const answer = await text({
          label: 'Save as preset',
          previous,
          placeholder: 'leave empty to skip',
          note: 'optional',
          emptyLabel: 'No',
          initial: draft.savePreset,
          validate: (value) => {
            if (value && !validPresetName(value)) return 'Use letters, numbers, dashes and underscores';
            if (Object.hasOwn(presets, value)) return `A preset named ${value} already exists`;
            return undefined;
          },
        });
        if (answer.type !== 'cancel') draft.savePreset = answer.value || undefined;
        return answer.type;
      },
    },
    {
      skip: () => false,
      async ask(draft, previous) {
        const answer = await select({
          label: 'Overview',
          previous,
          header: () => overview(draft as Choices, install, previous),
          summary: 'Confirmed',
          options: [
            { value: 'create', label: 'Create project' },
            ...(previous > 0 ? [{ value: 'back', label: 'Go back and edit' }] : []),
            { value: 'cancel', label: 'Cancel' },
          ],
        });
        if (answer.type !== 'next') return answer.type;
        if (answer.value === 'create') return 'next';
        // The prompt has already collapsed into a summary, which must not stay on screen.
        process.stdout.write('\x1b[1A');
        return answer.value === 'cancel' ? 'cancel' : 'back';
      },
    },
  ];

  const draft: Draft = { packageManager: packageManagers[0], technologies: [], ...given };
  if (given.preset) Object.assign(draft, presets[given.preset]);

  const history: number[] = [];
  let index = 0;
  while (index < steps.length) {
    const step = steps[index]!;
    if (step.skip(draft)) {
      index++;
      continue;
    }
    const outcome = await step.ask(draft, history.length);
    if (outcome === 'cancel') {
      rewind(0);
      return undefined;
    }
    if (outcome === 'next') {
      history.push(index++);
    } else {
      const previous = history.pop();
      rewind(previous === undefined ? 0 : 1);
      index = previous ?? index;
    }
  }
  return draft as Choices;
}

export const stackLabel = ({ framework, technologies }: Preset): string =>
  [getFramework(framework)!.label, ...labels(technologies)].join(', ');

function overview(choices: Choices, install: boolean, previous: number): string[] {
  const entries: Field[] = [
    ['Project', projectName(choices.target)],
    ['Framework', getFramework(choices.framework)!.label],
    ['Technologies', labels(choices.technologies).join(', ') || 'None'],
    ['Install with', install ? choices.packageManager : 'Skipped'],
  ];
  if (choices.savePreset) entries.push(['Save preset', choices.savePreset]);
  const indent = 3;
  const box = panel('Your project', (max) => fields(entries, max), { indent });
  // The question itself needs seven more lines, and every completed one above it two.
  return box.length + 7 + previous * 2 < rows() ? box : fields(entries, columns() - indent);
}
