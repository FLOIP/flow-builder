// Compiles each given .vue file with @vue/compiler-sfc and flags Vue 2 leftovers.
// Usage: node scripts/check-sfc.mjs src/components/foo/*.vue
import {existsSync, readFileSync, statSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {compileScript, compileTemplate, parse} from '@vue/compiler-sfc'

const LEFTOVERS = [
  [/from '(vue-property-decorator|vue-class-component|vuex-class|vuex|bootstrap-vue|vue-focus)'/, 'Vue 2 library import'],
  [/\|\s*trans\b/, 'template filter'],
  [/\.native\b/, '.native modifier'],
  [/\sslot="|slot-scope=/, 'Vue 2 slot syntax'],
  [/\$listeners|\$scopedSlots|\$children|\$on\(|\$off\(|\$once\(/, 'removed instance API'],
  [/v-b-|<b-[a-z]/, 'bootstrap-vue component or directive'],
  [/\bVue\.(set|delete|component|use|extend|\$toast)/, 'Vue 2 global API'],
  [/this\.\$store|\$store\.|useStore\(\)/, 'Vuex store access'],
]

// Names the plugin registers globally: every `default as X` in the component index files, plus the views.
function registeredNames() {
  const names = new Set(['FontAwesomeIcon', 'InteractionDesigner', 'FetchFlow', 'NewFlow', 'ImportFlow', 'Home', 'RouterView', 'RouterLink'])
  const visit = (file) => {
    const source = readFileSync(file, 'utf8')
    for (const [, name] of source.matchAll(/default as (\w+)/g)) names.add(name)
    for (const [, spec] of source.matchAll(/export \* from '(\.[^']+)'/g)) {
      const base = join(dirname(file), spec)
      const target = [`${base}.ts`, join(base, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile())
      if (target) visit(target)
    }
  }
  for (const dir of ['common', 'interaction-designer', 'interaction-designer/block-types', 'interaction-designer/block-editors',
    'interaction-designer/block', 'interaction-designer/flow-editors', 'interaction-designer/flow-editors/import',
    'interaction-designer/resource-editors', 'interaction-designer/resource-viewer', 'interaction-designer/toolbar']) {
    visit(`src/components/${dir}/index.ts`)
  }
  return names
}
const REGISTERED = registeredNames()
const pascal = (name) => name.replace(/(^|-)(\w)/g, (_m, _d, c) => c.toUpperCase())

let failed = 0
for (const file of process.argv.slice(2)) {
  const source = readFileSync(file, 'utf8')
  const problems = []
  const {descriptor, errors} = parse(source, {filename: file})
  problems.push(...errors.map((e) => `parse: ${e.message}`))
  if (!descriptor.scriptSetup && (descriptor.script || descriptor.template)) {
    problems.push('no <script setup>')
  }
  try {
    if (descriptor.scriptSetup || descriptor.script) {
      const {content} = compileScript(descriptor, {id: 'check', inlineTemplate: true, fs: undefined})
      const unbound = [...new Set([...content.matchAll(/_ctx\.([A-Za-z_]\w*)/g)].map((m) => m[1]))]
      if (unbound.length > 0) {
        problems.push(`template identifiers with no setup binding: ${unbound.join(', ')}`)
      }
      const resolved = [...new Set([...content.matchAll(/_resolveComponent\("([^"]+)"/g)].map((m) => m[1]))]
      const unknown = resolved.filter((name) => !REGISTERED.has(pascal(name)) && !/^Flow/.test(pascal(name)))
      if (unknown.length > 0) {
        problems.push(`global components that are not registered: ${unknown.join(', ')}`)
      }
      const scriptSource = `${descriptor.script?.content ?? ''}\n${descriptor.scriptSetup?.content ?? ''}`
      const tags = [...new Set([...(descriptor.template?.content ?? '').matchAll(/<([a-zA-Z][\w-]*)/g)].map((m) => m[1]))]
      const captured = tags.filter((tag) => REGISTERED.has(pascal(tag))
        && !resolved.includes(tag)
        && !new RegExp(`import\\s+${pascal(tag)}\\b`).test(scriptSource))
      if (captured.length > 0) {
        problems.push(`global component tags captured by a setup binding (use resolveComponent): ${captured.join(', ')}`)
      }
    } else if (descriptor.template) {
      const {errors: templateErrors} = compileTemplate({source: descriptor.template.content, filename: file, id: 'check'})
      problems.push(...templateErrors.map((e) => `template: ${e.message ?? e}`))
    }
  } catch (error) {
    problems.push(`compile: ${error.message.split('\n')[0]}`)
  }
  for (const [pattern, label] of LEFTOVERS) {
    if (pattern.test(source)) {
      problems.push(`leftover: ${label}`)
    }
  }
  if (problems.length > 0) {
    failed += 1
    console.log(`✗ ${file}\n  ${problems.join('\n  ')}`)
  }
}
console.log(failed === 0 ? 'all clean' : `${failed} file(s) with problems`)
process.exitCode = failed === 0 ? 0 : 1
