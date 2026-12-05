import {readFileSync} from 'fs'
import {join} from 'path'
import {components} from '@/plugin'

const SRC = join(__dirname, '../../../src')

// The index files createFlowBuilder spreads into its global registrations.
const REGISTERED_INDEX_FILES = [
  'components/common',
  'components/interaction-designer',
  'components/interaction-designer/block-editors',
  'components/interaction-designer/block-types',
  'components/interaction-designer/flow-editors',
  'components/interaction-designer/flow-editors/import',
  'components/interaction-designer/toolbar',
  'components/interaction-designer/block',
  'components/interaction-designer/resource-editors',
  'components/interaction-designer/resource-viewer',
]

const vueDefaultExports = REGISTERED_INDEX_FILES.flatMap((dir) => [
  ...readFileSync(join(SRC, dir, 'index.ts'), 'utf8').matchAll(/export \{default as (\w+)\} from '[^']+\.vue'/g),
].map(([, name]) => name))

describe('createFlowBuilder', () => {
  it.each(vueDefaultExports)('registers %s globally', (name) => {
    expect(components[name]).toBeDefined()
  })

  it.each(['colorStates', 'BLOCK_RESET_CONNECTIONS', 'OutputBranchingType'])('does not register the constant %s as a component', (name) => {
    expect(components[name]).toBeUndefined()
  })
})
