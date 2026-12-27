import { rolldown } from 'rolldown';

/** Bundles TypeScript sources with everything they import. Returns the paths of the bundled modules. */
export async function bundle(input, file, banner) {
  const build = await rolldown({ input, platform: 'node' });
  const { output } = await build.write({ file, format: 'esm', minify: { compress: true, mangle: false }, banner });
  await build.close();
  return output[0].moduleIds;
}
