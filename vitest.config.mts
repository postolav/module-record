import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/rules/**', 'src/lib/dates.ts', 'scripts/pipeline.ts'],
      exclude: ['src/rules/index.ts', 'src/rules/types.ts'],
      thresholds: { 'src/rules/**': { branches: 100, lines: 100, functions: 100 } },
    },
  },
});
