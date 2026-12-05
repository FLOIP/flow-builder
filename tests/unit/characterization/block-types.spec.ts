import blankBlocks from './fixtures/blank-blocks.json'
import {BUILT_IN_BLOCK_STORES, createActiveFlow, createHarness, normalizeUuids} from './harness'

describe('block type stores', () => {
  describe('createWith through flow_addBlankBlockByType', () => {
    Object.keys(BUILT_IN_BLOCK_STORES).forEach((type) => {
      it(`creates the recorded blank ${type} block and its prompt resource when added to an SMS+IVR flow`, async () => {
        const h = createHarness()
        await createActiveFlow(h)
        const block = await h.dispatch('flow/flow_addBlankBlockByType', {type})
        expect(normalizeUuids({block, resources: h.getters['flow/activeFlow'].resources}))
          .toEqual((blankBlocks as Record<string, unknown>)[type])
      })
    })
  })

  describe('validate', () => {
    it('reports the json-schema errors of a blank message block as invalid', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      const status = await h.dispatch('validation/validate_block', {block})
      expect(status.isValid).toBe(false)
      expect(status.ajvErrors.map((e: any) => e.dataPath)).toContain('/name')
      expect(h.state.validation.validationStatuses[`block/${block.uuid}`]).toBe(status)
    })

    it('adds a programmatic error when the numeric minimum is greater than the maximum', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.NumericResponse'})
      await h.dispatch('flow/MobilePrimitives.NumericResponse/setValidationMinimum', {blockId: block.uuid, value: 9})
      await h.dispatch('flow/MobilePrimitives.NumericResponse/setValidationMaximum', {blockId: block.uuid, value: 3})
      const status = await h.dispatch('validation/validate_block', {block: h.getters['builder/blocksById'][block.uuid]})
      expect(status.isValid).toBe(false)
      expect(status.ajvErrors.map((e: any) => e.dataPath)).toEqual(expect.arrayContaining(['/config/validation_minimum']))
    })
  })

  describe('consumer-overridden actions', () => {
    it('uses an override of initiateExtraVendorConfig when a consumer installs a cloned module', async () => {
      const h = createHarness()
      const base = BUILT_IN_BLOCK_STORES['MobilePrimitives.Message']
      const custom = {
        ...base,
        actions: {
          ...base.actions,
          async initiateExtraVendorConfig() {
            return {io_viamo: {flag: 1}}
          },
        },
      }
      h.installBlockType('Vendor.test.Message', {
        ...custom,
        actions: {
          ...custom.actions,
          async createWith(context: any, {props}: any) {
            return base.actions.createWith(context, {props: {...props, type: 'Vendor.test.Message'}})
          },
        },
      })
      await createActiveFlow(h)
      const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Vendor.test.Message'})
      expect(block.type).toBe('MobilePrimitives.Message')
      expect(block.vendor_metadata.io_viamo).toEqual({flag: 1})
    })

    it('calls maybeHandleAnotherBlockChange on every block with the renamed block when a label changes', async () => {
      const h = createHarness()
      const seen: string[] = []
      const base = BUILT_IN_BLOCK_STORES['Core.Log']
      h.installBlockType('Vendor.test.Spy', {
        ...base,
        actions: {
          ...base.actions,
          async createWith(context: any, {props}: any) {
            const block = await base.actions.createWith(context, {props})
            return {...block, type: 'Vendor.test.Spy'}
          },
          async maybeHandleAnotherBlockChange(_context: unknown, {thisBlock, oldBlock, newBlock}: any) {
            seen.push(`${thisBlock.label}:${oldBlock.name}->${newBlock.name}`)
          },
        },
      })
      await createActiveFlow(h)
      const spy = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Vendor.test.Spy', label: 'Listener'})
      const renamed = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      await h.dispatch('flow/block_setLabel', {blockId: renamed.uuid, value: 'Hello there'})
      expect(h.getters['builder/blocksById'][renamed.uuid].name).toBe('hello_there')
      expect(h.getters['builder/blocksById'][spy.uuid].type).toBe('Vendor.test.Spy')
      expect(seen).toEqual(['Listener:->hello_there'])
    })
  })

  describe('MobilePrimitives.SelectOneResponse', () => {
    async function selectOneWithChoices(names: string[]) {
      const h = createHarness()
      await createActiveFlow(h)
      const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.SelectOneResponse'})
      for (const name of names) {
        const resource = await h.dispatch('flow/flow_addBlankResource')
        await h.dispatch('flow/MobilePrimitives.SelectOneResponse/addChoiceByResourceIdTo', {blockId: block.uuid, resourceId: resource.uuid})
        await h.dispatch('flow/MobilePrimitives.SelectOneResponse/choice_create', {blockId: block.uuid, resourceId: resource.uuid, value: name})
      }
      return {h, block: h.getters['builder/blocksById'][block.uuid]}
    }

    it('writes the name, key-press ivr test and per-language synonym when a choice is created', async () => {
      const {block} = await selectOneWithChoices(['Yes', 'No'])
      expect(normalizeUuids(block.config.choices)).toEqual([
        {prompt: 'uuid-1', name: 'Yes', ivr_test: {test_expression: "block.response = '1'"}, text_tests: [{language: 'eng', test_expression: "@block.response = 'Yes'"}]},
        {prompt: 'uuid-2', name: 'No', ivr_test: {test_expression: "block.response = '2'"}, text_tests: [{language: 'eng', test_expression: "@block.response = 'No'"}]},
      ])
    })

    it('creates one exit per choice before the default exit when exits are reflowed', async () => {
      const {h, block} = await selectOneWithChoices(['Yes', "Don't know"])
      await h.dispatch('flow/MobilePrimitives.SelectOneResponse/reflowExitsFromChoices', {blockId: block.uuid})
      expect(block.exits.map((e: any) => [e.name, e.test])).toEqual([
        ['Yes', "@block.value = 'Yes'"],
        ["Don't know", "@block.value = 'Don\\'t know'"],
        ['Default', ''],
      ])
    })

    it('removes the choice and keeps the rest when a choice resource is deleted', async () => {
      const {h, block} = await selectOneWithChoices(['Yes', 'No'])
      const removed = block.config.choices[0].prompt
      await h.dispatch('flow/MobilePrimitives.SelectOneResponse/deleteChoiceByResourceIdFrom', {blockId: block.uuid, resourceId: removed})
      expect(h.getters['builder/blocksById'][block.uuid].config.choices.map((c: any) => c.name)).toEqual(['No'])
    })

    it('keeps a user-edited first synonym when the choice is renamed', async () => {
      const {h, block} = await selectOneWithChoices(['Yes'])
      const {prompt} = block.config.choices[0]
      await h.dispatch('flow/MobilePrimitives.SelectOneResponse/choice_setSynonymForLanguage', {blockId: block.uuid, resourceId: prompt, language: 'eng', index: 0, value: 'yep'})
      await h.dispatch('flow/MobilePrimitives.SelectOneResponse/choice_change', {blockId: block.uuid, resourceId: prompt, value: 'Yeah'})
      expect(block.config.choices[0].name).toBe('Yeah')
      expect(block.config.choices[0].text_tests).toEqual([{language: 'eng', test_expression: "@block.response = 'yep'"}])
    })

    it('adds a text test for the new language when a language is added to a text-mode flow', async () => {
      const {h, block} = await selectOneWithChoices(['Yes'])
      const flowId = h.getters['flow/activeFlow'].uuid
      const languages = [...h.getters['flow/activeFlow'].languages, {id: 'fra', label: 'French', iso_639_3: 'fra'}]
      await h.dispatch('flow/flow_updateLanguages', {flowId, newLanguages: languages})
      expect(block.config.choices[0].text_tests).toEqual([
        {language: 'eng', test_expression: "@block.response = 'Yes'"},
        {language: 'fra', test_expression: "@block.response = 'Yes'"},
      ])
    })
  })

  describe('setters on other block types', () => {
    it('writes config values through each block-type setter', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      const numeric = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.NumericResponse'})
      const open = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.OpenResponse'})
      const runFlow = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.RunFlow'})
      const group = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.SetGroupMembership'})
      await h.dispatch('flow/MobilePrimitives.NumericResponse/setMaxDigits', {blockId: numeric.uuid, value: 4})
      h.commit('builder/activateBlock', {blockId: open.uuid})
      await h.dispatch('flow/MobilePrimitives.OpenResponse/setMaxDurationSeconds', 30)
      await h.dispatch('flow/Core.RunFlow/setDestinationFlowId', {blockId: runFlow.uuid, newDestinationFlowId: 'flow-2'})
      h.commit('builder/activateBlock', {blockId: group.uuid})
      // Records current behaviour: setIsMember only sets true for `action === true`, which has no `id`, so it always writes false.
      await h.dispatch('flow/Core.SetGroupMembership/setIsMember', {id: 'add'})
      const byId = h.getters['builder/blocksById']
      expect(byId[numeric.uuid].config.ivr).toEqual({max_digits: 4})
      expect(byId[open.uuid].config.ivr.max_duration_seconds).toBe(30)
      expect(byId[runFlow.uuid].config.flow_id).toBe('flow-2')
      expect(byId[group.uuid].config.is_member).toBe(false)
    })
  })
})
