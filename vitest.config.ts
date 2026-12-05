import {defineConfig, mergeConfig} from 'vitest/config'
import viteConfig from './vite.config'

// Reuses the app-mode Vite config so tests get the same aliases, `global` define and module shims as the build.
export default defineConfig((env) => mergeConfig(viteConfig({...env, command: 'serve', mode: 'test'}), {
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/unit/**/*.spec.ts', 'src/**/__tests__/*.test.ts'],
  },
}))
