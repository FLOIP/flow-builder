import {existsSync, readFileSync, statSync} from 'fs'
import {dirname, join} from 'path'
import {CONSUMED_COMPONENT_NAMES} from './consumed-names'

const SRC = join(__dirname, '../../../src')

function resolveModule(from: string, specifier: string): string | undefined {
  const base = specifier.startsWith('@/') ? join(SRC, specifier.slice(2)) : join(dirname(from), specifier)
  return [base, `${base}.ts`, join(base, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile())
}

function collectExports(file: string, names: Set<string>, seen = new Set<string>()): void {
  if (seen.has(file)) {
    return
  }
  seen.add(file)
  const source = readFileSync(file, 'utf8')
  for (const [, name] of source.matchAll(/^\s*export (?:const|class|function) (\w+)/gm)) {
    names.add(name)
  }
  for (const [, name] of source.matchAll(/default as (\w+)/g)) {
    names.add(name)
  }
  for (const [, specifier] of source.matchAll(/export \* from '([^']+)'/g)) {
    const target = resolveModule(file, specifier)
    if (target !== undefined) {
      collectExports(target, names, seen)
    }
  }
}

// Read statically: the Vue 2 jest toolchain cannot compile every SFC (BuilderCanvas.vue), so
// importing '@/lib' is not possible in the characterization baseline.
describe('component exports consumed by voto5', () => {
  const names = new Set<string>()
  collectExports(join(SRC, 'lib.ts'), names)
  CONSUMED_COMPONENT_NAMES.forEach((name) => {
    it(`exports ${name} from the library entry`, () => {
      expect(names.has(name)).toBe(true)
    })
  })
})
