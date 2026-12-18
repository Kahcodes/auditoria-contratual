import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    env: { AI_MODE: 'mock' },
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
