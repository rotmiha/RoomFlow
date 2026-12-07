import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { coverage: {
    provider: 'v8', include: ['src/config.ts', 'src/api.ts', 'src/server.ts'],
    reporter: ['text', 'html', 'lcov'],
  } },
});
