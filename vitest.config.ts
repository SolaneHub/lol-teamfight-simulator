import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['tests/{stores,data,engine,studies,ui}/**/*.test.ts'],
      exclude: ['tests/ci/**', 'tests/harness/**', 'tests/e2e/**', 'node_modules/**', 'dist/**'],
    },
  }),
)
