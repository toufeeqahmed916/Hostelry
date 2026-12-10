import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Run tests in Pakistan time so date rules behave as they do for owners.
    env: { TZ: 'Asia/Karachi' },
  },
});
