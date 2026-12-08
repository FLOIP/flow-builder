import validFlow from '@/store/builder/5b8c87d6-de90-4bc4-8668-4f040000006e-valid-flow.json'
import invalidLangFlow from '@/store/builder/5b8c87d6-de90-4bc4-8668-4f040000006e-flow-invalid-lang.json'
import groupFlow from '@/store/builder/5b8c87d6-de90-4bc4-8668-4f040000006e-flow-block-group.json'
import {cloneDeep, merge} from 'lodash'
import {createHarness} from './harness'

// The fixtures predate the required ui_metadata.branching_type; add it so they pass schema validation.
function withBranchingType(container: any): any {
  const copy = cloneDeep(container)
  copy.flows.forEach((flow: any) => flow.blocks.forEach((block: any) => merge(block, {vendor_metadata: {floip: {ui_metadata: {branching_type: 'UNIFIED'}}}})))
  return copy
}

describe('flow/import store', () => {
  it('resets matching and reports the container as unsafe when the text is not json', async () => {
    const h = createHarness()
    await h.dispatch('flow/import/setFlowJson', '{not json')
    expect(h.state.flow.import.flowJsonText).toBe('{not json')
    expect(h.getters['flow/import/hasSomethingToImport']).toBe(true)
    expect(h.getters['flow/import/isSafeToImport']).toBe(false)
    expect(h.getters['flow/import/containerImportValidationErrors'].length).toBeGreaterThan(0)
  })

  it('accepts a valid flow whose languages all match the org and pretty-prints the json', async () => {
    const h = createHarness()
    await h.dispatch('flow/import/setFlowJson', JSON.stringify(withBranchingType(validFlow)))
    expect(h.getters['flow/import/isSafeToImport']).toBe(true)
    expect(h.getters['flow/import/languagesMissing']).toBe(false)
    expect(h.state.flow.import.flowSpecVersion).toBe('1.0.0-rc4')
    expect(h.state.flow.import.matchingLanguages.map((l: any) => l.iso_639_3)).toEqual(['eng'])
    expect(JSON.parse(h.state.flow.import.flowJsonText).flows[0].uuid).toBe(validFlow.flows[0].uuid)
    expect(h.state.flow.import.flowJsonText).toContain('\n  "')
  })

  it('lists an unknown language as missing and imports once it is matched to an org language', async () => {
    const h = createHarness()
    await h.dispatch('flow/import/setFlowJson', JSON.stringify(withBranchingType(invalidLangFlow)))
    expect(h.getters['flow/import/languagesMissing']).toBe(true)
    expect(h.getters['flow/import/isSafeToImport']).toBe(false)
    expect(h.state.flow.import.missingLanguages.map((l: any) => l.iso_639_3)).toEqual(['epo'])
    const french = h.state.trees.ui.languages.find((l: any) => l.iso_639_3 === 'fra')
    await h.dispatch('flow/import/matchLanguage', {oldLanguage: h.state.flow.import.missingLanguages[0], matchingNewLanguage: french})
    expect(h.getters['flow/import/languagesMissing']).toBe(false)
    expect(h.state.flow.import.flowContainer.flows[0].languages.map((l: any) => l.iso_639_3)).toEqual(['eng', 'fra'])
  })

  it('lists a group the org does not have as missing with the blocks that use it', async () => {
    const h = createHarness()
    await h.dispatch('flow/import/setFlowJson', JSON.stringify(withBranchingType(groupFlow)))
    expect(h.state.flow.import.groupBlocks).toHaveLength(1)
    expect(h.getters['flow/import/groupsMissing']).toBe(true)
    expect(h.getters['flow/import/isSafeToImport']).toBe(false)
    expect(h.state.flow.import.missingGroups).toEqual([{id: '988', group_name: 'Group 3', blockIds: ['bc3da62c-f036-4ec6-b157-5c43ac44b3db']}])
  })

  it('clears the container and text when reset', async () => {
    const h = createHarness()
    await h.dispatch('flow/import/setFlowJson', JSON.stringify(withBranchingType(validFlow)))
    h.commit('flow/import/baseReset')
    expect([h.state.flow.import.flowContainer, h.state.flow.import.flowJsonText]).toEqual([null, ''])
    h.commit('flow/import/setUpdating', true)
    expect(h.state.flow.import.updating).toBe(true)
  })
})
