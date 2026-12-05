import {createActiveFlow, createHarness, waitForUndoSnapshot} from './harness'

describe('undoRedo store', () => {
  it('handles snapshots through its mutations, capping position at both ends', () => {
    const h = createHarness()
    const snap = (n: number) => ({modules: {flows: {n}}, routeName: null, routeParams: null, timestamp: n})
    h.commit('undoRedo/addSnapshot', snap(1))
    h.commit('undoRedo/addSnapshot', snap(2))
    h.commit('undoRedo/addSnapshot', snap(3))
    h.commit('undoRedo/undo')
    h.commit('undoRedo/undo')
    h.commit('undoRedo/undo')
    expect(h.state.undoRedo.position).toBe(0)
    h.commit('undoRedo/redo')
    h.commit('undoRedo/addSnapshot', snap(4))
    expect(h.state.undoRedo.snapshots.map((s: any) => s.timestamp)).toEqual([1, 2, 4])
    h.commit('undoRedo/patchSnapshot', snap(5))
    expect(h.state.undoRedo.snapshots.map((s: any) => s.timestamp)).toEqual([1, 2, 5])
    expect([h.getters['undoRedo/hasPreviousSnapshot'], h.getters['undoRedo/hasFutureSnapshot']]).toEqual([true, false])
    h.commit('undoRedo/redo')
    expect(h.state.undoRedo.position).toBe(2)
    h.commit('undoRedo/resetSnapshots', snap(9))
    expect([h.state.undoRedo.snapshots.length, h.state.undoRedo.position]).toEqual([1, 0])
  })

  it('keeps at most 100 snapshots', () => {
    const h = createHarness()
    for (let i = 0; i < 105; i += 1) {
      h.commit('undoRedo/addSnapshot', {modules: {flows: {}}, routeName: null, routeParams: null, timestamp: i})
    }
    expect(h.state.undoRedo.snapshots).toHaveLength(100)
    expect(h.state.undoRedo.snapshots[0].timestamp).toBe(5)
    expect(h.state.undoRedo.position).toBe(99)
  })

  it('takes one debounced snapshot per burst of flow mutations and undoes and redoes the flow state', async () => {
    const h = createHarness()
    h.commit('builder/setActiveMainComponent', {mainComponent: 'builder'})
    const flow = await createActiveFlow(h)
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(1)

    h.commit('flow/flow_setLabel', {flowId: flow.uuid, label: 'one'})
    h.commit('flow/flow_setLabel', {flowId: flow.uuid, label: 'two'})
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(2)
    expect(h.getters['undoRedo/currentSnapshot'].routeName).toBe('flow-details')

    h.commit('flow/flow_setInteractionTimeout', {flowId: flow.uuid, value: 5})
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(3)

    h.commit('flow/flow_setInteractionTimeout', {flowId: flow.uuid, value: 6})
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(3)

    await h.dispatch('undoRedo/undoAndUpdateState')
    expect(h.getters['flow/activeFlow'].label).toBe('two')
    expect(h.getters['flow/activeFlow'].interaction_timeout).toBe(null)
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.position).toBe(1)

    await h.dispatch('undoRedo/redoAndUpdateState')
    expect(h.getters['flow/activeFlow'].interaction_timeout).toBe(6)
    await h.dispatch('undoRedo/redoAndUpdateState')
    expect(h.state.undoRedo.position).toBe(2)
  })

  it('patches instead of adding when the change comes from a save', async () => {
    const h = createHarness()
    h.commit('builder/setActiveMainComponent', {mainComponent: 'builder'})
    const flow = await createActiveFlow(h)
    await waitForUndoSnapshot()
    h.commit('flow/flow_setLabel', {flowId: flow.uuid, label: 'edited'})
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(2)
    await h.dispatch('flow/flow_persist', {persistRoute: undefined, flowContainer: h.getters['flow/activeFlowContainer']})
    h.commit('flow/flow_setInteractionTimeout', {flowId: flow.uuid, value: 1})
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(2)
    expect(h.getters['undoRedo/currentSnapshot'].modules.flows.flows[0].interaction_timeout).toBe(1)
  })

  it('does not snapshot direct state writes made inside actions without a commit', async () => {
    const h = createHarness()
    await h.dispatch('flow/flow_addBlankFlow')
    await waitForUndoSnapshot()
    expect(h.state.undoRedo.snapshots).toHaveLength(0)
  })
})
