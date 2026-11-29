import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['tests/harness/**/*.test.ts'],
      exclude: ['node_modules/**', 'dist/**'],
      testTimeout: 30000,
    },
  }),
)
