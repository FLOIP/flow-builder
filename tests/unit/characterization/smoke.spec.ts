import {createActiveFlow, createHarness} from './harness'

describe('harness', () => {
  it('creates an active flow and adds a message block when the built-in block types are installed', async () => {
    const h = createHarness()
    const flow = await createActiveFlow(h)
    const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
    expect(h.getters['flow/activeFlow'].uuid).toBe(flow.uuid)
    expect(h.getters['flow/activeFlow'].blocks.map((b: any) => b.uuid)).toEqual([block.uuid])
  })
})
