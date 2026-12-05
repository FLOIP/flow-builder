import {createActiveFlow, createHarness, fakeHttp, normalizeUuids} from './harness'

describe('flow store', () => {
  describe('state', () => {
    it('starts with the recorded empty container', () => {
      const h = createHarness()
      const {isCreated, savedAt, specification_version, container_uuid, flows, first_flow_id, nested_flow_block_interaction_id_stack, selectedBlocks} = h.state.flow
      expect({isCreated, savedAt, specification_version, container_uuid, flows, first_flow_id, nested_flow_block_interaction_id_stack, selectedBlocks}).toEqual({
        isCreated: false,
        savedAt: null,
        specification_version: '1.0.0-rc4',
        container_uuid: '3666a05d-3792-482b-8f7f-9e2472e4f027',
        flows: [],
        first_flow_id: null,
        nested_flow_block_interaction_id_stack: [],
        selectedBlocks: [],
      })
    })
  })

  describe('flow_createWith and flow_addBlankFlow', () => {
    it('creates a flow from the trees ui defaults and activates it', async () => {
      const h = createHarness()
      const flow = await h.dispatch('flow/flow_addBlankFlow')
      expect(h.state.flow.first_flow_id).toBe(flow.uuid)
      expect(h.getters['flow/activeFlow']).toBe(h.state.flow.flows[0])
      const {last_modified: lastModified, ...rest} = normalizeUuids(flow) as any
      expect(typeof lastModified).toBe('string')
      expect(rest).toEqual({
        uuid: 'uuid-1',
        name: '',
        label: '',
        interaction_timeout: null,
        vendor_metadata: {},
        supported_modes: ['SMS', 'USSD', 'IVR'],
        languages: [],
        blocks: [],
        first_block_id: '',
        resources: [],
      })
    })

    it('keeps given props over the defaults', async () => {
      const h = createHarness()
      const flow = await h.dispatch('flow/flow_createWith', {props: {uuid: 'f1', name: 'given', supported_modes: ['IVR']}})
      expect(flow.name).toBe('given')
      expect(flow.supported_modes).toEqual(['IVR'])
      expect(h.state.flow.flows).toEqual([])
    })
  })

  describe('getters', () => {
    it('returns undefined for activeFlow when there are no flows', () => {
      expect(createHarness().getters['flow/activeFlow']).toBeUndefined()
    })

    it('derives text, voice and offline modes from the active flow', async () => {
      const h = createHarness()
      await createActiveFlow(h, {modes: ['IVR']})
      expect([h.getters['flow/hasTextMode'], h.getters['flow/hasVoiceMode'], h.getters['flow/hasOfflineMode']]).toEqual([false, true, false])
      h.commit('flow/flow_setSupportedMode', {flowId: h.getters['flow/activeFlow'].uuid, value: 'USSD'})
      expect([h.getters['flow/hasTextMode'], h.getters['flow/hasVoiceMode']]).toEqual([true, false])
    })

    it('builds activeFlowContainer from the container fields and flows', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      expect(h.getters['flow/activeFlowContainer']).toEqual({
        isCreated: false,
        specification_version: '1.0.0-rc4',
        uuid: '3666a05d-3792-482b-8f7f-9e2472e4f027',
        name: 'TODO',
        description: 'TODO',
        vendor_metadata: {},
        flows: [flow],
      })
    })

    it('treats the active flow as invalid when any block validation status is invalid', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      expect(h.getters['flow/isActiveFlowValid']).toBe(true)
      await h.dispatch('validation/validate_block', {block})
      expect(h.getters['flow/isActiveFlowValid']).toBe(false)
      expect(h.getters['flow/isActiveFlowConsideredValidOnCreationForm']).toBe(false)
    })
  })

  describe('mutations', () => {
    it('sets the first block id when the first block is added and not afterwards', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      h.commit('flow/flow_addBlock', {block: {uuid: 'b1', exits: []}})
      h.commit('flow/flow_addBlock', {block: {uuid: 'b2', exits: []}})
      expect(flow.first_block_id).toBe('b1')
      expect(flow.blocks.map((b: any) => b.uuid)).toEqual(['b1', 'b2'])
    })

    it('throws when adding a null block', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      expect(() => h.commit('flow/flow_addBlock', {block: null})).toThrow('Unable to add null block to flow')
    })

    it('removes only the block when the flow_removeBlock mutation is committed', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      h.commit('flow/flow_addBlock', {block: {uuid: 'b1', exits: []}})
      h.commit('flow/flow_addBlock', {block: {uuid: 'b2', exits: [{uuid: 'e', destination_block: 'b1'}]}})
      h.commit('flow/flow_removeBlock', {blockId: 'b1'})
      expect(flow.blocks.map((b: any) => b.uuid)).toEqual(['b2'])
      expect(flow.first_block_id).toBe('b1')
      expect(flow.blocks[0].exits[0].destination_block).toBe('b1')
      expect(() => h.commit('flow/flow_removeBlock', {blockId: 'missing'})).toThrow('absent from flow')
    })

    it('writes the simple flow fields', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      const flowId = flow.uuid
      h.commit('flow/flow_addBlock', {block: {uuid: 'b1', exits: []}})
      h.commit('flow/flow_setLabel', {flowId, label: 'My flow!'})
      h.commit('flow/flow_setNameFromLabel', {flowId, label: 'My flow!'})
      h.commit('flow/flow_setInteractionTimeout', {flowId, value: 60})
      h.commit('flow/flow_setExitBlockId', {flowId, blockId: 'b1'})
      h.commit('flow/flow_setFirstBlockId', {flowId, blockId: 'b1'})
      h.commit('flow/flow_updateVendorMetadataByPath', {flowId, path: 'a.b', value: 1})
      h.commit('flow/flow_updateBlockCoordinates', {flowId, blockId: 'b1', coordinates: {x: 3, y: 4}})
      expect(flow).toMatchObject({
        label: 'My flow!', name: 'Myflow', interaction_timeout: 60, exit_block_id: 'b1', first_block_id: 'b1', vendor_metadata: {a: {b: 1}},
      })
      expect(flow.blocks[0].ui_metadata).toEqual({canvas_coordinates: {x: 3, y: 4}})
      h.commit('flow/flow_removeVendorMetadataByPath', {flowId, path: 'a.b'})
      expect(flow.vendor_metadata).toEqual({a: {}})
    })

    it('wraps a single mode or language in an array', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      h.commit('flow/flow_setSupportedMode', {flowId: flow.uuid, value: 'SMS'})
      h.commit('flow/flow_setLanguages', {flowId: flow.uuid, value: {id: 'x'}})
      expect(flow.supported_modes).toEqual(['SMS'])
      expect(flow.languages).toEqual([{id: 'x'}])
    })

    it('replaces flows and stamps savedAt only for save actions when the container is set', () => {
      const h = createHarness()
      h.commit('flow/flow_setFlowContainer', {flowContainer: {isCreated: true, flows: [{uuid: 'a'}]}})
      expect(h.state.flow.savedAt).toBeNull()
      expect(h.state.flow.isCreated).toBe(true)
      h.commit('flow/flow_setFlowContainer', {flowContainer: {isCreated: false, flows: []}, isFromSaveAction: true})
      expect(typeof h.state.flow.savedAt).toBe('string')
    })

    it('resets and merges state', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      h.commit('flow/flow_resetFlowState', {first_flow_id: 'x'})
      expect(h.state.flow.first_flow_id).toBe('x')
      expect(h.state.flow.flows).toHaveLength(1)
      h.commit('flow/flow_resetStates')
      expect(h.state.flow.flows).toEqual([])
      h.commit('flow/flow_updateCreatedState', true)
      h.commit('flow/flow_setActiveFlowId', {flowId: 'y'})
      expect([h.state.flow.isCreated, h.state.flow.first_flow_id]).toEqual([true, 'y'])
    })
  })

  describe('flow_removeBlock action', () => {
    it('removes the block, its validation, orphaned resources and every reference to it', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      const a = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      const b = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      h.commit('flow/block_setBlockExitDestinationBlockId', {blockId: b.uuid, exitId: b.exits[0].uuid, destinationBlockId: a.uuid})
      h.commit('flow/flow_setExitBlockId', {flowId: flow.uuid, blockId: a.uuid})
      h.commit('builder/activateBlock', {blockId: a.uuid})
      await h.dispatch('validation/validate_block', {block: a})
      await h.dispatch('flow/flow_removeBlock', {blockId: a.uuid})
      await Promise.resolve()
      expect(flow.blocks.map((x: any) => x.uuid)).toEqual([b.uuid])
      expect(flow.first_block_id).toBe(b.uuid)
      expect(flow.exit_block_id).toBeUndefined()
      expect(flow.blocks[0].exits[0].destination_block).toBeUndefined()
      expect(flow.resources.map((r: any) => r.uuid)).toEqual([b.config.prompt])
      expect(h.state.validation.validationStatuses[`block/${a.uuid}`]).toBeUndefined()
      expect(h.state.builder.activeBlockId).toBeNull()
    })
  })

  describe('duplication', () => {
    it('duplicates a block with new uuids, a copied prompt, a copy label and no destinations', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      const original = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      await h.dispatch('flow/block_setLabel', {blockId: original.uuid, value: 'Greeting'})
      h.commit('flow/block_setBlockExitDestinationBlockId', {blockId: original.uuid, exitId: original.exits[0].uuid, destinationBlockId: original.uuid})
      h.commit('flow/flow_updateBlockCoordinates', {flowId: flow.uuid, blockId: original.uuid, coordinates: {x: 100, y: 200}})
      const copy = await h.dispatch('flow/flow_duplicateBlock', {blockId: original.uuid})
      expect(copy.uuid).not.toBe(original.uuid)
      expect(copy.label).toBe('(Copy) Greeting')
      expect(copy.name).toBe('copy__greeting')
      expect(copy.exits[0].uuid).not.toBe(original.exits[0].uuid)
      expect('destination_block' in copy.exits[0]).toBe(false)
      expect(copy.config.prompt).not.toBe(original.config.prompt)
      expect(flow.resources).toHaveLength(2)
      expect(copy.ui_metadata.canvas_coordinates).toEqual({x: 220, y: 334})
      expect(await h.dispatch('flow/flow_generateLabelForBlockDuplicate', {blockId: original.uuid})).toBe('(Copy 2) Greeting')
    })

    it('throws when duplicating an unknown resource', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      await expect(h.dispatch('flow/flow_duplicateResource', {resourceUuid: 'nope'})).rejects.toThrow('Resource with uuid is not found: nope')
    })
  })

  describe('selection', () => {
    it('duplicates, clears and removes the selected blocks', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      const a = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log'})
      const b = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log'})
      h.commit('flow/flow_updateBlockCoordinates', {flowId: flow.uuid, blockId: a.uuid, coordinates: {x: 0, y: 0}})
      h.commit('flow/flow_updateBlockCoordinates', {flowId: flow.uuid, blockId: b.uuid, coordinates: {x: 10, y: 0}})
      await h.dispatch('flow/block_select', {blockId: a.uuid})
      await h.dispatch('flow/block_select', {blockId: b.uuid})
      const copies = await h.dispatch('flow/flow_duplicateAllSelectedBlocks')
      expect(h.state.flow.selectedBlocks).toEqual(copies)
      expect(flow.blocks).toHaveLength(4)
      await h.dispatch('flow/flow_removeAllSelectedBlocks')
      expect(flow.blocks.map((x: any) => x.uuid)).toEqual([a.uuid, b.uuid])
      expect(h.state.flow.selectedBlocks).toEqual([])
      await h.dispatch('flow/block_select', {blockId: a.uuid})
      await h.dispatch('flow/flow_clearMultiSelection')
      expect(h.state.flow.selectedBlocks).toEqual([])
    })
  })

  describe('modes and languages', () => {
    it('adds and removes resource variants for the new modes, keeping choice resources', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h, {modes: ['SMS']})
      const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
      const resource = () => flow.resources.find((r: any) => r.uuid === block.config.prompt)
      expect(resource().values.map((v: any) => [v.modes, v.content_type])).toEqual([[['SMS'], 'TEXT']])
      await h.dispatch('flow/flow_updateModes', {flowId: flow.uuid, newModes: ['IVR', 'USSD']})
      expect(resource().values.map((v: any) => [v.modes, v.content_type, v.language_id])).toEqual([
        [['IVR'], 'AUDIO', 'eng'],
        [['USSD'], 'TEXT', 'eng'],
      ])
      expect(h.state.validation.validationStatuses[`block/${block.uuid}`]).toBeDefined()
      expect(h.state.validation.validationStatuses[`resource/${block.config.prompt}`]).toBeDefined()
    })

    it('creates a blank resource with one empty value per mode, language and content type', async () => {
      const h = createHarness()
      await createActiveFlow(h, {modes: ['SMS', 'IVR', 'USSD']})
      const resource = await h.dispatch('flow/flow_createBlankResource')
      expect(resource.values).toEqual([
        {language_id: 'eng', value: '', content_type: 'TEXT', modes: ['SMS']},
        {language_id: 'eng', value: '', content_type: 'AUDIO', modes: ['IVR']},
        {language_id: 'eng', value: '', content_type: 'TEXT', modes: ['USSD']},
      ])
    })
  })

  describe('persistence', () => {
    it('stores the container in the store and stamps savedAt when there is no persist route', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      const container = h.getters['flow/activeFlowContainer']
      const result = await h.dispatch('flow/flow_persist', {persistRoute: undefined, flowContainer: container})
      expect(result).toEqual(h.getters['flow/activeFlowContainer'])
      expect(typeof h.state.flow.savedAt).toBe('string')
    })

    it('posts a new container without isCreated, then stores the response and marks it created', async () => {
      const h = createHarness()
      const flow = await createActiveFlow(h)
      const requests = fakeHttp(({data}) => [200, {data: {...data.data, flows: [{...data.data.flows[0], label: 'from server'}]}}])
      const container = h.getters['flow/activeFlowContainer']
      const result = await h.dispatch('flow/flow_persist', {persistRoute: '/persist', flowContainer: container})
      expect(requests.map((r) => [r.method, r.url, 'isCreated' in r.data.data])).toEqual([['post', '/persist', false]])
      expect(requests[0].data.data.flows[0].uuid).toBe(flow.uuid)
      expect(h.state.flow.isCreated).toBe(true)
      expect(result.flows[0].label).toBe('from server')
    })

    it('uses put once created and returns null while keeping the created state on a server error', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      h.commit('flow/flow_updateCreatedState', true)
      const requests = fakeHttp(() => [500, 'boom'])
      const result = await h.dispatch('flow/flow_persist', {persistRoute: '/persist', flowContainer: h.getters['flow/activeFlowContainer']})
      expect(result).toBeNull()
      expect(requests[0].method).toBe('put')
      expect(h.state.flow.isCreated).toBe(true)
    })

    it('fetches a container and stores it as created', async () => {
      const h = createHarness()
      fakeHttp(() => [200, {data: {isCreated: false, flows: [{uuid: 'fetched', blocks: [], resources: [], languages: [], supported_modes: []}]}}])
      const result = await h.dispatch('flow/flow_fetch', {fetchRoute: '/fetch'})
      expect(result.flows[0].uuid).toBe('fetched')
      expect(h.state.flow.isCreated).toBe(true)
      expect(h.state.flow.flows[0].uuid).toBe('fetched')
    })

    it('records a container_import validation error when an import is rejected', async () => {
      const h = createHarness()
      await createActiveFlow(h)
      fakeHttp(() => [422, {error: 'bad import'}])
      const result = await h.dispatch('flow/flow_persistImport', {persistRoute: '/import', flowContainer: h.getters['flow/activeFlowContainer']})
      expect(result).toBeNull()
      expect(h.state.validation.validationStatuses.container_import.ajvErrors).toEqual([
        {dataPath: '/container', keyword: 'backend_error', message: 'bad import'},
      ])
    })
  })
})
