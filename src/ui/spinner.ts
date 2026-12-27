import { progressBar } from './progress.js';
import { animated, rows } from './terminal.js';
import { duration, pad, rail, theme, truncate, width, wrap } from './theme.js';
import { columns } from './terminal.js';

export interface Task {
  title: string;
  detail?: string;
  /** A failure is reported but does not stop the run. */
  optional?: boolean;
  /** Starts together with the task after it. */
  parallel?: boolean;
  run: (signal: AbortSignal) => Promise<void> | void;
}

type Status = 'pending' | 'active' | 'done' | 'warning' | 'failed';
interface State {
  task: Task;
  status: Status;
  started: number;
  elapsed: number;
}

export interface RunResult {
  elapsed: number;
  warnings: string[];
}

const INTERVAL = 80;

/** Runs tasks in order, except parallel ones. Throws the first error of a required task. */
export async function runTasks(
  label: string,
  tasks: Task[],
  options: { signal: AbortSignal; verbose: boolean },
): Promise<RunResult> {
  const live = animated && !options.verbose;
  const started = performance.now();
  const states: State[] = tasks.map((task) => ({ task, status: 'pending', started: 0, elapsed: 0 }));
  const warnings: string[] = [];
  const total = () => performance.now() - started;
  const region = live ? new Region(() => frame(label, states, total(), options.signal.aborted)) : undefined;

  if (!live) console.log(`${theme.active(theme.symbols.active)}  ${label}`);
  const execute = async (state: State): Promise<void> => {
    options.signal.throwIfAborted();
    state.status = 'active';
    state.started = performance.now();
    if (!live) console.log(rail(`${state.task.title}${theme.symbols.ellipsis}`));
    try {
      await state.task.run(options.signal);
      options.signal.throwIfAborted();
      state.status = 'done';
    } catch (error) {
      if (options.signal.aborted || !state.task.optional) {
        state.status = 'failed';
        throw error;
      }
      state.status = 'warning';
      warnings.push(`${state.task.title}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      state.elapsed = performance.now() - state.started;
      if (!live) console.log(row(state, 0));
    }
  };

  region?.start();
  const running: Array<Promise<void>> = [];
  try {
    for (const state of states) {
      running.push(execute(state));
      if (!state.task.parallel) await Promise.all(running);
    }
    await Promise.all(running);
  } finally {
    await Promise.allSettled(running);
    region?.stop();
  }
  return { elapsed: total(), warnings };
}

function row({ task, status, started, elapsed }: State, titles: number): string {
  const { symbols: s, spinnerFrames } = theme;
  const tick = Math.floor(performance.now() / INTERVAL) % spinnerFrames.length;
  const icon = {
    pending: theme.muted(s.radioOff),
    active: theme.active(spinnerFrames[tick]!),
    done: theme.success(s.success),
    warning: theme.warning('!'),
    failed: theme.error(s.error),
  }[status];
  const time = status === 'pending' ? '' : duration(status === 'active' ? performance.now() - started : elapsed);
  const title = pad(task.title, titles);
  const details = [task.detail, time].filter(Boolean).join(` ${s.dot} `);
  return rail(`${icon} ${status === 'pending' ? theme.muted(title) : title}  ${theme.muted(details)}`);
}

function frame(label: string, states: State[], elapsed: number, aborted: boolean): string[] {
  const { symbols: s } = theme;
  const done = states.filter(({ status }) => status === 'done' || status === 'warning').length;
  const finished = done === states.length;
  const failed = states.some(({ status }) => status === 'failed');
  const icon = failed ? theme.error(s.error) : finished ? theme.muted(s.done) : theme.active(s.active);

  // On short terminals, show the tasks around the active one.
  const room = Math.max(1, rows() - 6);
  const at = states.findIndex(({ status }) => status === 'active' || status === 'failed');
  const from = Math.max(0, Math.min(at - Math.floor(room / 2), states.length - room));
  const titles = Math.max(...states.map(({ task }) => width(task.title)));
  const visible = states.slice(from, from + room).map((state) => row(state, titles));

  return [
    truncate(`${icon}  ${theme.bold(label)}`, columns()),
    ...visible,
    // What follows a cancellation connects to this line. Panels stand on their own.
    ...(finished || (failed && !aborted) ? [] : [rail()]),
    ...(finished || failed ? [] : [rail(progressBar(done, states.length, duration(elapsed)))]),
  ];
}

/** Repaints a block of lines in place, in one write per frame. */
class Region {
  private previous: string[] = [];
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly render: () => string[]) {}

  start(): void {
    process.stdout.write('\x1b[?25l');
    this.paint();
    this.timer = setInterval(() => this.paint(), INTERVAL);
  }

  stop(): void {
    clearInterval(this.timer);
    this.paint();
    process.stdout.write('\x1b[?25h');
  }

  private paint(): void {
    const next = this.render();
    // After a resize, the terminal may have reflowed the previous frame onto more lines.
    const height = this.previous.reduce((sum, text) => sum + wrap(text, columns() + 1).length, 0);
    const changed = next.findIndex((text, i) => text !== this.previous[i]);
    if (changed === -1 && next.length === this.previous.length) return;
    // Overwriting and then clearing the rest of each line avoids a blank flash between frames.
    process.stdout.write(
      `\x1b[?2026h${height ? `\x1b[${height}A` : ''}\r${next.map((text) => `${text}\x1b[K\n`).join('')}\x1b[J\x1b[?2026l`,
    );
    this.previous = next;
  }
}
