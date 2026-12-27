import { code } from './part.js';

/** The global stylesheet. Component libraries add their own imports after Tailwind. */
export const styles = (has: (id: string) => boolean): string =>
  code(
    has('tailwind') && "@import 'tailwindcss';",
    has('tailwind') && '',
    ':root {',
    '  color-scheme: light dark;',
    '  font-family: system-ui, sans-serif;',
    '}',
    '',
    'main {',
    '  max-width: 40rem;',
    '  margin: 20vh auto 0;',
    '  padding: 0 1.5rem;',
    '}',
    '',
    'h1 {',
    '  font-size: 2.5rem;',
    '  font-weight: 700;',
    '}',
  );
