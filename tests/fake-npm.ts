import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

/** Puts an `npm` first on PATH that waits and then exits as told, so tests need no network. */
export function fakeNpm(dir: string, options: { delay?: number; fail?: string } = {}): Record<string, string> {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const script = join(bin, 'npm.mjs');
  writeFileSync(
    script,
    `if (process.argv[2] === '--version') { console.log('11.0.0'); process.exit(0); }
console.log('npm noise that must stay hidden');
setTimeout(() => {
  ${options.fail ? `console.error(${JSON.stringify(options.fail)}); process.exit(1);` : 'process.exit(0);'}
}, ${options.delay ?? 300});
`,
  );
  writeFileSync(join(bin, 'npm.cmd'), `@"${process.execPath}" "${script}" %*\r\n`);
  writeFileSync(join(bin, 'npm'), `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`);
  chmodSync(join(bin, 'npm'), 0o755);
  const pathKey = Object.keys(process.env).find((name) => name.toLowerCase() === 'path') ?? 'PATH';
  return { [pathKey]: `${bin}${delimiter}${process.env[pathKey]}`, DOPPIKIT_HOME: join(dir, 'home') };
}
