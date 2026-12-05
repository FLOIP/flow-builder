import {fileURLToPath, URL} from 'node:url'
import {defineConfig, Plugin} from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'

const src = fileURLToPath(new URL('./src', import.meta.url))

/** leader-line ships a browser global, not a module; webpack appended this export with skeleton-loader. */
const leaderLineAsModule: Plugin = {
  name: 'leader-line-as-module',
  transform(code, id) {
    return /node_modules\/leader-line\/leader-line\.min\.js$/.test(id) ? `${code}\nexport default LeaderLine` : undefined
  },
}

export default defineConfig(({command, mode}) => {
  const isApp = command === 'serve' || mode === 'app'
  return {
    plugins: [
      vue(),
      leaderLineAsModule,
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
    build: isApp
      ? {outDir: 'dist-app'}
      : {
        lib: {
          entry: `${src}/lib.ts`,
          name: 'FlowBuilder',
          formats: ['es', 'cjs'],
          fileName: (format) => (format === 'es' ? 'flow-builder.js' : 'flow-builder.cjs'),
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
