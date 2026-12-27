import { readFileSync } from 'node:fs';

/** Works from both src/ and dist/, which sit next to package.json. */
export const version: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
