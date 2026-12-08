import {fileURLToPath, URL} from 'node:url'
import {defineConfig, Plugin} from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'

const src = fileURLToPath(new URL('./src', import.meta.url))

/**
 * leader-line and the vendored flow.js 2.0.0 assign a browser global instead of exporting a module;
 * webpack appended the export with skeleton-loader. flow.js is linked from src/, so Rollup's CommonJS
 * transform skips it.
 */
const browserGlobalsAsModules: Plugin = {
  name: 'browser-globals-as-modules',
  transform(code, id) {
    if (/node_modules\/leader-line\/leader-line\.min\.js$/.test(id)) {
      return `${code}\nexport default LeaderLine`
    }
    if (/src\/lib\/flow\/flow-2\.0\.0\.js$/.test(id)) {
      return `${code.replace(/if \(typeof module !== 'undefined'\) \{[^}]*\}/, '')}\nexport default window.Flow`
    }
    return undefined
  },
}

export default defineConfig(({command, mode}) => {
  const isApp = command === 'serve' || mode === 'app'
  return {
    plugins: [
      vue(),
      browserGlobalsAsModules,
      ...(isApp ? [] : [dts({tsconfigPath: './tsconfig.json', entryRoot: 'src', outDir: 'dist/types', include: ['src'], exclude: ['src/main.ts']})]),
    ],
    resolve: {
      alias: {
        '@': src,
        scss: `${src}/scss`,
      },
    },
    // Legacy code reads `global.app`, `global.Lang`, `global.__APP__`; webpack 4 shimmed `global` to window.
    define: {global: 'globalThis'},
    // public/ holds the dev app's favicon; keep it out of the library dist.
    publicDir: isApp ? 'public' : false,
    build: isApp
      ? {outDir: 'dist-app'}
      : {
        lib: {
          entry: `${src}/lib.ts`,
          name: 'FlowBuilder',
          formats: ['es', 'cjs'],
          fileName: (format) => (format === 'es' ? 'flow-builder.mjs' : 'flow-builder.cjs'),
          cssFileName: 'flow-builder',
        },
        cssCodeSplit: false,
        sourcemap: true,
        rollupOptions: {
          external: ['vue', 'pinia', 'vue-router'],
          output: {exports: 'named'},
        },
      },
  }
})
