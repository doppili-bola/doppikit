// One file starts several times faster than dozens: antivirus software scans every file that is opened.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundle } from './bundle.mjs';

rmSync('dist', { recursive: true, force: true });
const modules = await bundle('src/cli.ts', 'dist/cli.js');

// The bundled packages are MIT-style licensed, which requires shipping their notices.
const roots = new Set(modules.flatMap((id) => id.replaceAll('\\', '/').match(/^.*\/node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0] ?? []));
const notices = [...roots].sort().map((root) => {
  const { name, version, license } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const file = readdirSync(root).find((entry) => /^licen[cs]e/i.test(entry));
  return `${name} ${version} (${license})\n\n${file && existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8').trim() : ''}\n`;
});
writeFileSync('dist/THIRD_PARTY_LICENSES.txt', notices.join('\n---\n\n'));
