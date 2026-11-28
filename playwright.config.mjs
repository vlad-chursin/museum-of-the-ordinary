import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './smoke',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  use: {
    actionTimeout: 15_000,
    baseURL: process.env.SMOKE_BASE_URL || 'http://127.0.0.1:5173/',
  },
});
