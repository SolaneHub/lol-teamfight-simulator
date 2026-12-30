import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    isolate: false,
    include: ['tests/{stores,data,engine,studies,ui}/**/*.test.ts'],
    exclude: ['tests/ci/**', 'tests/harness/**', 'tests/e2e/**', 'node_modules/**', 'dist/**'],
  },
})
