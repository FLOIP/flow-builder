import {readdirSync, readFileSync, statSync} from 'fs'
import {join, relative} from 'path'
import {HOST_OVERRIDABLE_COMPONENT_NAMES} from './consumed-names'

const SRC = join(__dirname, '../../../src')

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      return vueFiles(path)
    }
    return path.endsWith('.vue') ? [path] : []
  })
}

// voto5 replaces these by registering components under the same global name. A local import
// would bind the parent to flow-builder's own component and silently ignore the replacement.
describe('host-overridable components', () => {
  vueFiles(SRC).forEach((file) => {
    it(`${relative(SRC, file)} resolves overridable components globally`, () => {
      const source = readFileSync(file, 'utf8')
      const localImports = HOST_OVERRIDABLE_COMPONENT_NAMES.filter((name) => new RegExp(
        `import\\s+${name}\\s+from\\s+'[^']*\\.vue'`,
      ).test(source))
      expect(localImports).toEqual([])
    })
  })
})
