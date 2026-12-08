import {createActiveFlow, createHarness} from './harness'

describe('builder store', () => {
  it('starts with the recorded state', () => {
    const {draggableForExitsByUuid, ...state} = createHarness().state.builder
    expect(draggableForExitsByUuid).toEqual({})
    expect(state).toEqual({
      activeBlockId: null,
      isEditable: true,
      activeMainComponent: undefined,
      hasFlowChanges: false,
      activeConnectionsContext: [],
      operations: {CONNECTION_CREATE: {kind: 'CONNECTION_CREATE', data: null}, BLOCK_RELOCATE: null},
      isBlockEditorOpen: false,
      interactionDesignerHeaderBoundingClientRect: {},
      isConnectionCreationInProgress: false,
    })
  })

  it('resolves the active block and label maps from the active flow', async () => {
    const h = createHarness()
    await createActiveFlow(h)
    const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log', label: 'L'})
    expect(h.getters['builder/activeBlock']).toBeNull()
    h.commit('builder/activateBlock', {blockId: block.uuid})
    expect(h.getters['builder/activeBlock']).toBe(h.getters['flow/activeFlow'].blocks[0])
    expect(h.getters['builder/nodeLabelsById']).toEqual({[block.uuid]: 'L'})
    expect(h.getters['builder/exitLabelsById']).toEqual({[block.exits[0].uuid]: undefined})
  })

  it('toggles flags through mutations and coerces them to booleans through actions', async () => {
    const h = createHarness()
    h.commit('builder/setActiveMainComponent', {mainComponent: 'builder'})
    expect([h.getters['builder/isBuilderCanvasEnabled'], h.getters['builder/isResourceViewerCanvasEnabled']]).toEqual([true, false])
    await h.dispatch('builder/setIsEditable', 0)
    await h.dispatch('builder/setHasFlowChanges', 'yes')
    h.commit('builder/setIsBlockEditorOpen', true)
    h.commit('builder/setIsConnectionCreationInProgress', {value: true})
    h.commit('builder/setInteractionDesignerHeaderBoundingClientRect', {top: 1})
    expect(h.getters['builder/isEditable']).toBe(false)
    expect(h.getters['builder/hasFlowChanges']).toBe(true)
    expect(h.getters['builder/interactionDesignerHeaderBoundingClientRect']).toEqual({top: 1})
    expect([h.state.builder.isBlockEditorOpen, h.state.builder.isConnectionCreationInProgress]).toEqual([true, true])
    h.commit('builder/resetBuilderState', {activeBlockId: 'z'})
    expect(h.state.builder.activeBlockId).toBe('z')
  })

  it('activates and deactivates connections', () => {
    const h = createHarness()
    const first = {sourceId: 'a', targetId: 'b', exitId: 'e1'}
    const second = {sourceId: 'a', targetId: 'c', exitId: 'e2'}
    h.commit('builder/activateConnection', {connectionContext: first})
    h.commit('builder/activateConnection', {connectionContext: second})
    expect(h.state.builder.activeConnectionsContext).toEqual([second, first])
    h.commit('builder/deactivateConnection', {connectionContext: second})
    expect(h.state.builder.activeConnectionsContext).toEqual([first])
    h.commit('builder/deactivateConnectionFromExitUuid', {exitUuid: 'e1'})
    expect(h.state.builder.activeConnectionsContext).toEqual([])
  })

  it('connects an exit to the target block through the connection-create operation', async () => {
    const h = createHarness()
    await createActiveFlow(h)
    const source = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log'})
    const target = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log'})
    await h.dispatch('builder/initializeConnectionCreateWith', {block: source, exit: source.exits[0], position: {x: 1, y: 2}})
    await h.dispatch('builder/setConnectionCreateTargetBlock', {block: target})
    expect(h.state.builder.operations.CONNECTION_CREATE.data).toEqual({source: {blockId: source.uuid, exitId: source.exits[0].uuid}, position: {x: 1, y: 2}, targetId: target.uuid})
    await h.dispatch('builder/setConnectionCreateTargetBlockToNullFrom', {block: target})
    expect(h.state.builder.operations.CONNECTION_CREATE.data.targetId).toBeNull()
    await h.dispatch('builder/setConnectionCreateTargetBlock', {block: target})
    await h.dispatch('builder/applyConnectionCreate')
    expect(h.getters['flow/activeFlow'].blocks[0].exits[0].destination_block).toBe(target.uuid)
    expect(h.state.builder.operations.CONNECTION_CREATE.data).toBeNull()
    await h.dispatch('builder/removeConnectionFrom', {block: source, exit: source.exits[0]})
    expect(h.getters['flow/activeFlow'].blocks[0].exits[0].destination_block).toBeUndefined()
  })

  it('throws when the connection-create operation is used before initialization', async () => {
    const h = createHarness()
    await expect((async () => h.dispatch('builder/applyConnectionCreate'))()).rejects.toThrow('Unable to complete uninitialized operation')
    await expect((async () => h.dispatch('builder/initializeConnectionCreateWith', {block: {}, exit: {}, position: null}))()).rejects.toThrow('Unable to create connection without source')
  })

  it('moves a block', async () => {
    const h = createHarness()
    await createActiveFlow(h)
    const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'Core.Log'})
    await h.dispatch('builder/setBlockPositionTo', {position: {x: 5, y: 6}, block})
    expect(h.getters['flow/activeFlow'].blocks[0].ui_metadata).toEqual({canvas_coordinates: {x: 5, y: 6}})
  })

  it('skips saving when the builder is not editable', async () => {
    const h = createHarness()
    h.commit('builder/setIsEditable', false)
    expect(await h.dispatch('builder/persistFlowAndHandleUiState')).toBeUndefined()
  })
})
