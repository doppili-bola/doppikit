import { fields, panel, type Field } from './summary.js';
import { duration, theme } from './theme.js';

export function successScreen(options: {
  name: string;
  location: string;
  stack: string;
  preset?: { name: string; saved: boolean };
  elapsed: number;
  commands: string[];
  warnings: string[];
}): string {
  const { name, location, stack, preset, commands, elapsed, warnings } = options;
  const info: Field[] = [
    ['Location', location],
    ['Stack', stack],
    ['Time', duration(elapsed)],
  ];
  if (preset) info.push(['Preset', preset.saved ? `${preset.name} (saved)` : preset.name]);
  if (preset?.saved) info.push(['Reuse', `doppikit my-app --preset ${preset.name}`]);

  const box = panel(
    `${name} is ready`,
    (max) => [...fields(info, max), '', theme.muted('Start developing'), ...commands.map((command) => theme.active(command))],
    { color: theme.success },
  );
  const notes = warnings.map((warning) => `${theme.warning('!')} ${warning}`);
  return ['', ...box, '', ...notes, 'Your stack is set. Go build something good.', ''].join('\n');
}
