import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Terminal tests mostly wait on child processes; a cap keeps their timing dependable.
  test: { include: ['tests/*.test.ts'], testTimeout: 40_000, maxWorkers: 3, maxConcurrency: 3, hookTimeout: 20_000 },
});
