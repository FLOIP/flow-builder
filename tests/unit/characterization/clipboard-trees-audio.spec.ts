import {createHarness} from './harness'

describe('clipboard store', () => {
  it('tracks simulator state and focused block data', async () => {
    const h = createHarness()
    await h.dispatch('clipboard/setSimulatorActive', true)
    expect(h.getters['clipboard/isSimulatorActive']).toBe(true)
    await h.dispatch('clipboard/addToBlocksData', {isFocused: false, prompt: {p: 1}})
    await h.dispatch('clipboard/addToBlocksData', {isFocused: false, prompt: {p: 2}})
    await h.dispatch('clipboard/setLastBlockEditable')
    expect(h.getters['clipboard/isBlockFocused'](1)).toBe(true)
    await h.dispatch('clipboard/setLastBlockUnEditable')
    await h.dispatch('clipboard/setIsFocused', {index: 0, value: true})
    expect([h.getters['clipboard/isBlockFocused'](0), h.getters['clipboard/isBlockFocused'](1)]).toEqual([true, false])
    expect(h.getters['clipboard/getBlockPrompt'](1)).toEqual({p: 2})
    await h.dispatch('clipboard/removeFromBlocksData', 1)
    expect(h.getters['clipboard/blocksData']).toHaveLength(1)
    h.commit('clipboard/setSimulatorActive', false)
    expect(h.state.clipboard.isSimulatorActive).toBe(false)
    await h.dispatch('clipboard/resetBlocksData')
    expect(h.state.clipboard.blocksData).toEqual([])
  })
})

describe('trees store', () => {
  it('is configured from app and builder config and exposes the root app context', () => {
    const h = createHarness()
    expect(h.getters.isConfigured).toBe(true)
    expect(h.state.trees.ui.isConfigured).toBe(true)
    expect(h.state.permissions).toBeDefined()
    expect(h.state.locale).toBe('en')
    expect(h.getters.blockClasses).toContain('MobilePrimitives.Message')
    expect(h.getters.subscriberPropertyFields).toEqual(h.state.trees.ui.subscriberPropertyFields)
  })

  it('answers feature flags from enabledFeatures', () => {
    const h = createHarness()
    expect(Boolean(h.getters.isFeatureTreeSaveEnabled)).toBe(true)
    h.commit('removeEnabledFeature', {value: 'treeSave'})
    expect(h.getters.isFeatureTreeSaveEnabled).toBeUndefined()
    h.commit('addEnabledFeature', {value: 'treeSave'})
    expect(h.getters.isFeatureTreeSaveEnabled).toBe('treeSave')
  })

  it('tracks saving and editability', async () => {
    const h = createHarness()
    h.commit('setTreeSaving', true)
    expect(h.state.trees.ui.isSaveCurrentlyInProgress).toBe(true)
    h.commit('updateIsEditable', {value: false})
    expect(h.getters.isEditable).toBe(false)
    await h.dispatch('setTreeUpdateConflictStatus', {treeUpdateConflict: {x: 1}})
    expect(h.state.trees.ui.treeUpdateConflict).toEqual({x: 1})
  })
})

describe('audio store', () => {
  it('lists the library and adds recorders without duplicates', () => {
    const h = createHarness()
    h.commit('pushAudioIntoLibrary', {uri: 'u1', id: 1})
    expect(h.getters.availableAudiosByUri.u1).toEqual({uri: 'u1', id: 1})
    h.commit('addRecorder', {id: 'r'})
    h.commit('addRecorder', {id: 'r'})
    expect(h.state.audio.recording.recorders).toEqual([{id: 'r'}])
    h.commit('setRecordingStatusFor', {key: 'k', value: true})
    expect(h.state.audio.recording.isCalling).toEqual({k: true})
  })
})
