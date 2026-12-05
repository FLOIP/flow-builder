import {createActiveFlow, createHarness} from './harness'

describe('flow store: resource', () => {
  async function flowWithResource(modes = ['SMS', 'IVR']) {
    const h = createHarness()
    const flow = await createActiveFlow(h, {modes})
    const resource = await h.dispatch('flow/flow_addBlankResourceForEnabledModesAndLangs')
    return {h, flow, resource: flow.resources.find((r: any) => r.uuid === resource.uuid)}
  }

  it('sets a value matching the language, content type and mode filter, writing empty string for falsy values', async () => {
    const {h, resource} = await flowWithResource()
    const filter = {language_id: 'eng', content_type: 'TEXT', modes: ['SMS']}
    await h.dispatch('flow/resource_setValue', {resourceId: resource.uuid, filter, value: 'Hello'})
    expect(resource.values[0].value).toBe('Hello')
    await h.dispatch('flow/resource_setValue', {resourceId: resource.uuid, filter, value: null})
    expect(resource.values[0].value).toBe('')
  })

  it('creates a variant when none matches the filter, or sets the existing one', async () => {
    const {h, resource} = await flowWithResource(['SMS'])
    await h.dispatch('flow/resource_setOrCreateValueModeSpecific', {resourceId: resource.uuid, filter: {language_id: 'eng', content_type: 'TEXT', modes: ['USSD']}, value: 'ussd'})
    await h.dispatch('flow/resource_setOrCreateValueModeSpecific', {resourceId: resource.uuid, filter: {language_id: 'eng', content_type: 'TEXT', modes: ['SMS']}, value: 'sms'})
    expect(resource.values.map((v: any) => [v.modes, v.value])).toEqual([[['SMS'], 'sms'], [['USSD'], 'ussd']])
  })

  it('splits a multi-mode variant into a single-mode variant when a mode-specific value is set', async () => {
    const {h, resource} = await flowWithResource(['SMS'])
    h.commit('flow/resource_setModesOnFlow', {
      flowId: h.getters['flow/activeFlow'].uuid,
      resourceId: resource.uuid,
      filter: {language_id: 'eng', content_type: 'TEXT', modes: ['SMS']},
      modes: ['SMS', 'USSD'],
    })
    await h.dispatch('flow/resource_setValueModeSpecific', {resourceId: resource.uuid, filter: {language_id: 'eng', content_type: 'TEXT', modes: ['USSD']}, value: 'only ussd'})
    expect(resource.values.map((v: any) => [v.modes, v.value])).toEqual([[['SMS'], ''], [['USSD'], 'only ussd']])
  })

  it('refuses to set empty modes', async () => {
    const {h, resource} = await flowWithResource(['SMS'])
    expect(() => h.commit('flow/resource_setModesOnFlow', {
      flowId: h.getters['flow/activeFlow'].uuid, resourceId: resource.uuid, filter: {modes: ['SMS']}, modes: [],
    })).toThrow('`mode` is required')
  })

  it('removes variants and lists orphan resources', async () => {
    const {h, resource} = await flowWithResource()
    await h.dispatch('flow/resource_removeVariants', {resourceId: resource.uuid, variants: [resource.values[0]]})
    expect(resource.values.map((v: any) => v.modes)).toEqual([['IVR']])
    const block = await h.dispatch('flow/flow_addBlankBlockByType', {type: 'MobilePrimitives.Message'})
    expect(h.getters['flow/resourceUuidsOnActiveFlow']).toEqual([resource.uuid, block.config.prompt])
    expect(h.getters['flow/nonOrphanResourceUuidsOnActiveFlow']).toEqual([block.config.prompt])
    expect(h.getters['flow/orphanResourceUuidsOnActiveFlow']).toEqual([resource.uuid])
    expect(Object.keys(h.getters['flow/resourcesByUuidOnActiveFlow'])).toEqual([resource.uuid, block.config.prompt])
    await h.dispatch('flow/flow_removeOrphanedResourcesAndRelatedValidationsOnActiveFlow')
    expect(h.getters['flow/resourceUuidsOnActiveFlow']).toEqual([block.config.prompt])
  })

  it('creates a resource with empty values by default', async () => {
    const h = createHarness()
    expect(await h.dispatch('flow/resource_createWith', {props: {uuid: 'r'}})).toEqual({uuid: 'r', values: []})
  })
})
