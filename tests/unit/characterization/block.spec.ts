import {createActiveFlow, createHarness, normalizeUuids} from './harness'

async function flowWithLogBlock() {
  const h = createHarness()
  const flow = await createActiveFlow(h)
  const created = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log'})
  return {h, flow, block: h.getters['builder/blocksById'][created.uuid]}
}

describe('flow store: block', () => {
  describe('names and labels', () => {
    it('sets the label and auto-updates the name while auto update is on', async () => {
      const {h, block} = await flowWithLogBlock()
      await h.dispatch('flow/block_setLabel', {blockId: block.uuid, value: 'Ask age 2'})
      expect([block.label, block.name]).toEqual(['Ask age 2', 'ask_age_2'])
    })

    it('stops auto-updating the name once a name is set with lockAutoUpdate', async () => {
      const {h, block} = await flowWithLogBlock()
      await h.dispatch('flow/block_setName', {blockId: block.uuid, value: 'custom', lockAutoUpdate: true})
      await h.dispatch('flow/block_setLabel', {blockId: block.uuid, value: 'Other label'})
      expect([block.label, block.name]).toEqual(['Other label', 'custom'])
      expect(block.vendor_metadata.floip.ui_metadata.should_auto_update_name).toBe(false)
    })

    it('regenerates the name from the label and re-enables auto update when the name is reset', async () => {
      const {h, block} = await flowWithLogBlock()
      await h.dispatch('flow/block_setName', {blockId: block.uuid, value: 'custom', lockAutoUpdate: true})
      h.commit('flow/block_setLabel', {blockId: block.uuid, value: 'Fresh label'})
      await h.dispatch('flow/block_resetName', {blockId: block.uuid})
      expect(block.name).toBe('fresh_label')
      expect(block.vendor_metadata.floip.ui_metadata.should_auto_update_name).toBe(true)
    })

    it('sets the name without touching auto update when the mutation is committed', async () => {
      const {h, block} = await flowWithLogBlock()
      h.commit('flow/block_setName', {blockId: block.uuid, value: 'raw'})
      expect(block.name).toBe('raw')
      expect(block.vendor_metadata.floip.ui_metadata.should_auto_update_name).toBe(true)
    })

    it('writes semantic label and tags', async () => {
      const {h, block} = await flowWithLogBlock()
      h.commit('flow/block_setSemanticLabel', {blockId: block.uuid, value: 'sem'})
      h.commit('flow/block_setTags', {blockId: block.uuid, value: undefined})
      h.commit('flow/block_addTag', {blockId: block.uuid, value: 't1'})
      h.commit('flow/block_addTag', {blockId: block.uuid, value: 't2'})
      expect([block.semantic_label, block.tags]).toEqual(['sem', ['t1', 't2']])
    })
  })

  describe('exits', () => {
    it('inserts a new exit before the default exit unless shouldAppend is set', async () => {
      const {h, block} = await flowWithLogBlock()
      h.commit('flow/block_addExit', {blockId: block.uuid, exit: {uuid: 'x1', name: 'One'}})
      h.commit('flow/block_addExit', {blockId: block.uuid, exit: {uuid: 'x2', name: 'Two'}, shouldAppend: true})
      expect(block.exits.map((e: any) => e.name)).toEqual(['One', 'Default', 'Two'])
      h.commit('flow/block_removeExit', {blockId: block.uuid, exit: {uuid: 'x1'}})
      expect(block.exits.map((e: any) => e.name)).toEqual(['Default', 'Two'])
    })

    it('updates exit name, test, semantic label, vendor metadata and destination', async () => {
      const {h, block} = await flowWithLogBlock()
      const exitId = block.exits[0].uuid
      await h.dispatch('flow/block_updateBlockExitWith', {blockId: block.uuid, exitId, props: {name: 'N', test: 'T', semantic_label: 'S'}})
      h.commit('flow/block_updateExitVendorMetadata', {blockId: block.uuid, exitId, vendorMetadata: {v: 1}})
      h.commit('flow/block_updateExitVendorMetadataByPath', {blockId: block.uuid, exitId, path: 'deep.key', value: 2})
      h.commit('flow/block_setBlockExitDestinationBlockId', {blockId: block.uuid, exitId, destinationBlockId: null})
      expect(block.exits[0]).toMatchObject({name: 'N', test: 'T', semantic_label: 'S', vendor_metadata: {v: 1, deep: {key: 2}}, destination_block: undefined})
      h.commit('flow/block_removeExitVendorMetadataByPath', {blockId: block.uuid, exitId, path: 'deep.key'})
      expect(block.exits[0].vendor_metadata).toEqual({v: 1, deep: {}})
      h.commit('flow/block_setBlockExitDestinationBlockId', {blockId: block.uuid, exitId, destinationBlockId: 'b2'})
      h.commit('flow/block_exitClearDestinationBlockFor', {blockExit: block.exits[0]})
      expect(block.exits[0].destination_block).toBeUndefined()
    })

    it('generates two exits for a block class with primary and default exits and one otherwise', async () => {
      const {h} = await flowWithLogBlock()
      const numeric = normalizeUuids(await h.dispatch('flow/block_generateExitsBasedOnUiConfig', {blockType: 'MobilePrimitives.NumericResponse', primaryExitTest: 'X'}))
      const log = normalizeUuids(await h.dispatch('flow/block_generateExitsBasedOnUiConfig', {blockType: 'Core.Log'}))
      expect((numeric as any[]).map((e) => [e.name, e.test, e.default])).toEqual([['Valid', 'X', undefined], ['Default', '', true]])
      expect((log as any[]).map((e) => [e.name, e.default])).toEqual([['Default', true]])
      expect(h.getters['flow/block_shouldHave2Exits']('MobilePrimitives.NumericResponse')).toBe(true)
      expect(h.getters['flow/block_shouldHave2Exits']('Core.Log')).toBe(false)
    })

    it('collapses to primary plus default, or default only, when branching is reset', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      const created = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.NumericResponse'})
      const block = h.getters['builder/blocksById'][created.uuid]
      h.commit('flow/block_addExit', {blockId: block.uuid, exit: {uuid: 'extra', name: 'Extra'}})
      await h.dispatch('flow/block_resetBranchingExitsByCollapsingNonDefault', {blockId: block.uuid, primaryExitTest: 'P'})
      expect(block.exits.map((e: any) => [e.name, e.test])).toEqual([['Valid', 'P'], ['Default', '']])
      await h.dispatch('flow/block_resetBranchingExitsToDefaultOnly', {blockId: block.uuid})
      expect(block.exits.map((e: any) => e.name)).toEqual(['Default'])
      await h.dispatch('flow/MobilePrimitives.NumericResponse/handleBranchingTypeChangedToUnified', {block})
      expect(block.exits.map((e: any) => e.name)).toEqual(['Valid', 'Default'])
    })
  })

  describe('config, metadata and ui metadata', () => {
    it('writes config by key, path and whole object and removes keys', async () => {
      const {h, block} = await flowWithLogBlock()
      h.commit('flow/block_updateConfigByKey', {blockId: block.uuid, key: 'a', value: 1})
      h.commit('flow/block_updateConfigByPath', {blockId: block.uuid, path: 'b.c', value: 2})
      expect(block.config).toEqual({message: '', a: 1, b: {c: 2}})
      h.commit('flow/block_removeConfigByKey', {blockId: block.uuid, key: 'a'})
      expect(block.config).toEqual({message: '', b: {c: 2}})
      h.commit('flow/block_updateConfig', {blockId: block.uuid, newConfig: {only: true}})
      expect(block.config).toEqual({only: true})
    })

    it('creates intermediate objects when ui metadata and vendor metadata are written by path', async () => {
      const {h, block} = await flowWithLogBlock()
      h.commit('flow/block_updateUIMetadataByPath', {blockId: block.uuid, path: 'a.b.c', value: 'x'})
      h.commit('flow/block_updateVendorMetadataByPath', {blockId: block.uuid, path: 'org.key', value: 'y'})
      expect(block.ui_metadata).toEqual({a: {b: {c: 'x'}}})
      expect(block.vendor_metadata.org).toEqual({key: 'y'})
      h.commit('flow/block_removeVendorMetadataByPath', {blockId: block.uuid, path: 'org.key'})
      expect(block.vendor_metadata.org).toEqual({})
    })
  })

  describe('set contact property', () => {
    it('adds, reads, changes and removes contact properties by key', async () => {
      const {h, block} = await flowWithLogBlock()
      h.commit('flow/block_addContactProperty', {blockId: block.uuid, key: 'age', value: '@block.value'})
      expect(() => h.commit('flow/block_addContactProperty', {blockId: block.uuid, key: 'age', value: 'x'})).toThrow('set_contact_property[age] already exists')
      expect(h.getters['flow/block_getContactPropertyValueByKey']({blockId: block.uuid, key: 'age'})).toBe('@block.value')
      await h.dispatch('flow/block_setContactPropertyByKey', {blockId: block.uuid, key: 'age', value: '42'})
      await h.dispatch('flow/block_setContactPropertyByKey', {blockId: block.uuid, key: 'name', value: 'n'})
      expect(block.config.set_contact_property).toEqual([
        {property_key: 'age', property_value: '42'},
        {property_key: 'name', property_value: 'n'},
      ])
      expect(h.getters['flow/block_getContactPropertyOnIndex']({blockId: block.uuid, index: 1})).toEqual({property_key: 'name', property_value: 'n'})
      await h.dispatch('flow/block_deleteContactPropertyByKey', {blockId: block.uuid, key: 'age'})
      expect(block.config.set_contact_property).toEqual([{property_key: 'name', property_value: 'n'}])
      h.commit('flow/block_removeAllContactProperties', {blockId: block.uuid})
      expect(block.config.set_contact_property).toEqual([])
    })
  })

  describe('selection', () => {
    it('selects and deselects block ids', async () => {
      const {h, block} = await flowWithLogBlock()
      await h.dispatch('flow/block_select', {blockId: block.uuid})
      await h.dispatch('flow/block_select', {blockId: 'other'})
      await h.dispatch('flow/block_deselect', {blockId: block.uuid})
      expect(h.state.flow.selectedBlocks).toEqual(['other'])
    })
  })
})
