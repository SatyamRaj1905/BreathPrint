import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(
        new URL('./tests/server-only.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/setup.ts'],
    reporters: ['default', 'junit'],
    outputFile: { junit: 'test-results/vitest.junit.xml' },
    coverage: {
      provider: 'v8',
      include: [
        'src/domain/**/*.ts',
        'src/application/**/*.ts',
        'src/client/**/*.ts',
        'src/server/**/*.ts',
      ],
      reporter: ['text', 'json-summary', 'html'],
      thresholds: { statements: 95, lines: 95, functions: 95, branches: 90 },
    },
  },
});
