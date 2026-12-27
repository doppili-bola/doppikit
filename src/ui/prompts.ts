import { Prompt, TextPrompt } from '@clack/core';
import { isCancel } from '@clack/prompts';
import { columns, rows } from './terminal.js';
import { pad, rail, theme, truncate, width } from './theme.js';

const { symbols: s } = theme;

/**
 * Prompts are rendered here rather than with the stock @clack/prompts components, which hard-code
 * their glyphs and colors and report Escape and Ctrl+C as the same cancellation.
 */
export type Answer<T> = { type: 'next' | 'back'; value: T } | { type: 'cancel' };

export interface Option {
  value: string;
  label: string;
  group?: string;
  description?: string;
  recommended?: boolean;
}

interface Common {
  label: string;
  /** Completed questions above this one. They stay on screen, so that going back can erase them. */
  previous: number;
}

/**
 * Keeps raw mode on across several prompts. Clack turns it off after each one, and on Windows
 * keys pressed during that switch are lost.
 */
export async function holdRawMode<T>(run: () => Promise<T>): Promise<T> {
  const { stdin } = process;
  const setRawMode = stdin.setRawMode;
  setRawMode.call(stdin, true);
  stdin.setRawMode = () => stdin;
  try {
    return await run();
  } finally {
    stdin.setRawMode = setRawMode;
    stdin.setRawMode(false);
    stdin.pause();
  }
}

/** Height of a completed question, needed to erase it when navigating back. */
const COMPLETED_LINES = 2;

/** Erases `questions` completed questions above the cursor, after an aborted prompt. */
export function rewind(questions: number): void {
  // Clack ends every prompt with one newline, hence the extra line.
  process.stdout.write(`\x1b[${questions * COMPLETED_LINES + 1}A\r\x1b[J`);
}

export function completed(label: string, answer: string): string {
  return `${truncate(`${theme.muted(s.done)}  ${pad(label, 16)}${theme.muted(answer)}`, columns())}\n${rail()}`;
}

const title = (label: string, note = ''): string =>
  truncate(`${theme.active(s.active)}  ${theme.bold(label)}${note && `  ${theme.muted(note)}`}`, columns());

const line = (text = ''): string => rail(text, theme.active);
const end = (text = '', color = theme.active): string => truncate(`${color(s.end)}  ${text}`.trimEnd(), columns());

function keys(hints: Array<[key: string, action: string] | false>): string {
  let text = '';
  for (const hint of hints) {
    if (!hint) continue;
    const next = `${text && `${text}   `}${hint[0]} ${theme.muted(hint[1])}`;
    // Drop trailing hints on narrow terminals instead of cutting one in half.
    if (width(next) > columns() - 3) break;
    text = next;
  }
  return text;
}

async function ask<T>(prompt: Prompt<T>, partial: () => T): Promise<Answer<T>> {
  let escaped = false;
  prompt.on('key', (_char, key) => {
    escaped = key?.name === 'escape';
  });
  const result = await prompt.prompt();
  if (isCancel(result)) return escaped ? { type: 'back', value: partial() } : { type: 'cancel' };
  return { type: 'next', value: result as T };
}

export function text(options: Common & {
  placeholder: string;
  initial?: string;
  /** Replaces an empty answer. Without it, the empty string is returned. */
  fallback?: string;
  emptyLabel?: string;
  note?: string;
  validate?: (value: string) => string | undefined;
}): Promise<Answer<string>> {
  const resolve = (value: string | undefined) => value?.trim() || options.fallback || '';
  const prompt = new TextPrompt({
    initialUserInput: options.initial,
    validate: (value) => options.validate?.(resolve(value)),
    render() {
      const value = resolve(this.userInput);
      if (this.state === 'cancel') return '';
      if (this.state === 'submit') return completed(options.label, value || options.emptyLabel || '');
      const failed = this.state === 'error';
      return [
        title(options.label, options.note),
        line(this.userInput ? input(this.userInput, this.cursor) : caret(options.placeholder)),
        line(),
        failed
          ? end(theme.error(`${s.error} ${this.error}`), theme.error)
          : end(keys([['enter', 'confirm'], options.previous > 0 && ['esc', 'back']])),
      ].join('\n');
    },
  });
  return ask(prompt as Prompt<string>, () => prompt.userInput).then((answer) =>
    answer.type === 'next' ? { type: 'next', value: resolve(answer.value) } : answer,
  );
}

function caret(placeholder: string): string {
  if (theme.colorless) return `_ (${placeholder})`;
  return theme.inverse(placeholder.slice(0, 1)) + theme.muted(placeholder.slice(1));
}

/** Shows the part of a long value that surrounds the cursor. */
function input(value: string, cursor: number): string {
  const max = columns() - 5;
  const start = Math.max(0, cursor - max + 1);
  const visible = value.slice(start, start + max);
  const at = cursor - start;
  if (theme.colorless) return `${visible.slice(0, at)}_${visible.slice(at)}`;
  return visible.slice(0, at) + theme.inverse(visible[at] ?? ' ') + visible.slice(at + 1);
}

interface ListOptions extends Common {
  /** Called on every change, so options can disappear once they conflict with the selection. */
  options: (selected: ReadonlySet<string>) => Option[];
  initial: string[];
  multiple: boolean;
  search: boolean;
  header?: () => string[];
  /** Overrides the collapsed answer. */
  summary?: (selected: string[]) => string;
}

type Row = { heading: string } | { blank: true } | { option: Option };

class ListPrompt extends Prompt<string[]> {
  readonly selected: Set<string>;
  private query = '';
  private focus: string | undefined;
  private offset = 0;

  constructor(private readonly config: ListOptions) {
    super({ render: () => this.frame() }, false);
    this.selected = new Set(config.multiple ? config.initial : []);
    this.focus = config.multiple ? undefined : config.initial[0];
    this.sync();
    this.on('key', (char, key) => this.press(char, key?.name, Boolean(key?.ctrl || key?.meta)));
  }

  protected override _shouldSubmit(): boolean {
    return this.config.multiple || this.matches().length > 0;
  }

  /** The selection in catalog order. */
  current(): string[] {
    if (!this.config.multiple) return this.focus ? [this.focus] : [];
    return this.config.options(this.selected).filter((o) => this.selected.has(o.value)).map((o) => o.value);
  }

  private matches(): Option[] {
    const words = this.query.toLowerCase().split(/\s+/).filter(Boolean);
    return this.config.options(this.selected).filter((o) => {
      const haystack = `${o.label} ${o.value} ${o.group ?? ''} ${o.description ?? ''}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }

  private press(char: string | undefined, name: string | undefined, modified: boolean): void {
    const options = this.matches();
    const index = options.findIndex((o) => o.value === this.focus);
    const go = (to: number) => {
      this.focus = options[to]?.value ?? this.focus;
    };
    const last = options.length - 1;
    if (name === 'up') go(index <= 0 ? last : index - 1);
    else if (name === 'down') go(index >= last ? 0 : index + 1);
    else if (name === 'home') go(0);
    else if (name === 'end') go(last);
    else if (name === 'pageup') go(Math.max(0, index - 5));
    else if (name === 'pagedown') go(Math.min(last, index + 5));
    else if (name === 'space' && this.config.multiple && index >= 0) {
      const value = this.focus!;
      if (!this.selected.delete(value)) this.selected.add(value);
    } else if (this.config.search && name === 'backspace') this.query = this.query.slice(0, -1);
    else if (this.config.search && char && !modified && name !== 'space' && /^[\x21-\x7e]$/.test(char)) this.query += char;
    this.sync();
  }

  private sync(): void {
    const options = this.matches();
    if (!options.some((o) => o.value === this.focus)) this.focus = options[0]?.value;
    this.value = this.current();
  }

  private frame(): string {
    const { label, multiple, search, previous, summary, header } = this.config;
    if (this.state === 'cancel') return '';
    if (this.state === 'submit') {
      const all = this.config.options(this.selected);
      const chosen = this.current();
      const names = chosen.map((value) => all.find((o) => o.value === value)?.label ?? value);
      return completed(label, summary?.(chosen) ?? (names.join(', ') || 'None'));
    }

    const options = this.matches();
    const focused = options.find((o) => o.value === this.focus);
    const top = [title(label, multiple ? `${this.selected.size} selected` : '')];
    if (header) top.push(...header().map(line), line());
    if (search) {
      const cursor = theme.colorless ? '_' : theme.inverse(' ');
      top.push(line(`${theme.muted('Search')} ${this.query}${cursor}${this.query ? '' : theme.muted(' type to filter')}`), line());
    }
    const bottom = [
      ...(options.some((o) => o.description) ? [line(), line(theme.muted(focused?.description ?? ''))] : []),
      line(),
      end(
        keys([
          [`${s.up}${s.down}`, 'move'],
          multiple && ['space', 'toggle'],
          ['enter', 'confirm'],
          previous > 0 && ['esc', 'back'],
        ]),
      ),
    ];
    const height = Math.max(3, rows() - top.length - bottom.length - previous * COMPLETED_LINES - 1);
    const body = options.length > 0 ? this.viewport(options, height) : [line(`No matches for "${this.query}"`)];
    return [...top, ...body, ...bottom].join('\n');
  }

  private viewport(options: Option[], height: number): string[] {
    const list: Row[] = [];
    const grouped = options.some((o) => o.group);
    const groups = new Set(options.map((o) => o.group)).size;
    const roomy = options.length + groups * 2 - 1 <= height;
    options.forEach((option, i) => {
      if (grouped && option.group !== options[i - 1]?.group) {
        if (i > 0 && roomy) list.push({ blank: true });
        list.push({ heading: option.group ?? 'Other' });
      }
      list.push({ option });
    });

    const labels = Math.max(...options.map((o) => width(o.label)));
    const draw = (row: Row): string => {
      if ('blank' in row) return line();
      if ('heading' in row) return line(theme.muted(row.heading));
      const { value, label, recommended } = row.option;
      const focused = value === this.focus;
      const on = this.config.multiple ? this.selected.has(value) : focused;
      const [yes, no] = this.config.multiple ? [s.checkOn, s.checkOff] : [s.radioOn, s.radioOff];
      const mark = on ? theme.active(yes) : theme.muted(no);
      const pointer = this.config.multiple ? `${focused ? theme.active(s.pointer) : ' '} ` : '';
      const name = pad(label, labels);
      return line(`${pointer}${mark} ${focused ? theme.bold(name) : name}${recommended ? `  ${theme.success('recommended')}` : ''}`);
    };

    if (list.length <= height) return list.map(draw);

    // Both indicators keep their line even when empty, so the frame never changes height while scrolling.
    const size = Math.max(1, height - 2);
    const at = list.findIndex((row) => 'option' in row && row.option.value === this.focus);
    const from = at > 0 && 'heading' in list[at - 1]! && size > 1 ? at - 1 : at;
    if (from < this.offset) this.offset = from;
    if (at >= this.offset + size) this.offset = at - size + 1;
    this.offset = Math.min(this.offset, list.length - size);
    const count = (part: Row[]) => part.filter((row) => 'option' in row).length;
    const above = count(list.slice(0, this.offset));
    const below = count(list.slice(this.offset + size));
    return [
      line(above ? theme.muted(`${s.up} ${above} more`) : ''),
      ...list.slice(this.offset, this.offset + size).map(draw),
      line(below ? theme.muted(`${s.down} ${below} more`) : ''),
    ];
  }
}

export async function select(
  options: Common & { options: Option[]; initial?: string; header?: () => string[]; summary?: string },
): Promise<Answer<string>> {
  const prompt = new ListPrompt({
    ...options,
    options: () => options.options,
    initial: options.initial ? [options.initial] : [],
    multiple: false,
    search: options.options.length > 8,
    summary: options.summary === undefined ? undefined : () => options.summary!,
  });
  const answer = await ask(prompt, () => prompt.current());
  return answer.type === 'cancel' ? answer : { type: answer.type, value: answer.value[0] ?? '' };
}

export function multiselect(
  options: Common & { options: ListOptions['options']; initial: string[] },
): Promise<Answer<string[]>> {
  const prompt = new ListPrompt({ ...options, multiple: true, search: true });
  return ask(prompt, () => prompt.current());
}
