import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/app.ts', 'src/roomAlternatives.ts', 'src/agentApi.ts', 'src/reservationPolicy.ts'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
    },
  },
});
