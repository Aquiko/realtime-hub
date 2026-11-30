import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // pglite runs Postgres in WASM — run test files serially in a forked process
    // to avoid worker-thread / WASM issues and give each file a clean DB.
    pool: 'forks',
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
