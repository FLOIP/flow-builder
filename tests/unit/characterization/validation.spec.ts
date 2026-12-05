import {createActiveFlow, createHarness} from './harness'

describe('validation store', () => {
  it('pushes, resets and removes ajv errors by key', async () => {
    const h = createHarness()
    h.commit('validation/pushAjvErrorToValidationStatuses', {key: 'k', ajvError: {dataPath: '/a', message: 'm1'}})
    h.commit('validation/pushAjvErrorToValidationStatuses', {key: 'k', ajvError: {dataPath: '/b', message: 'm2'}})
    expect(h.state.validation.validationStatuses.k).toEqual({ajvErrors: [{dataPath: '/a', message: 'm1'}, {dataPath: '/b', message: 'm2'}]})
    expect(h.getters['validation/flattenErrorMessages']).toEqual({'k/a': 'm1', 'k/b': 'm2'})
    await h.dispatch('validation/resetValidationStatuses', {key: 'k'})
    expect(h.state.validation.validationStatuses.k).toEqual({ajvErrors: []})
    h.commit('validation/removeValidationStatusesFor', {key: 'k'})
    expect(h.state.validation.validationStatuses).toEqual({})
    expect(h.getters['validation/choiceMimeType']).toBe('text/plain;choice=true')
  })

  it('leaves orphan-resource errors out of flattenErrorMessages', () => {
    const h = createHarness()
    h.commit('validation/pushAjvErrorToValidationStatuses', {key: 'r', ajvError: {dataPath: '/x', message: 'm'}})
    h.state.validation.validationStatuses.r.context = {isOrphanResource: true}
    expect(h.getters['validation/flattenErrorMessages']).toEqual({})
  })

  it('validates a flow against the schema and records the status', async () => {
    const h = createHarness()
    const flow = await createActiveFlow(h)
    const status = await h.dispatch('validation/validate_flow', {flow})
    expect(status.type).toBe('flow')
    expect(status.isValid).toBe(false)
    expect(status.ajvErrors.map((e: any) => e.dataPath)).toContain('/first_block_id')
    expect(h.state.validation.validationStatuses[`flow/${flow.uuid}`]).toBe(status)
  })

  it('validates a resource, counts invalid variants by mode and language, and flags orphans', async () => {
    const h = createHarness()
    await createActiveFlow(h, {modes: ['SMS', 'IVR']})
    const resource = await h.dispatch('flow/flow_addBlankResourceForEnabledModesAndLangs')
    const status = await h.dispatch('validation/validate_resource', {resource})
    expect(status.isValid).toBe(false)
    expect(status.context).toEqual({isOrphanResource: true})
    expect(status.invalidCounterBy).toEqual({mode: {SMS: 1, IVR: 1}, languageId: {eng: 2}})
    expect(status.ajvErrors.map((e: any) => [e.dataPath, e.keyword])).toEqual([['/values/0/value', 'minLength'], ['/values/1/value', 'minLength']])
  })

  it('records backend errors from flow vendor metadata unless the frontend already reports that path', async () => {
    const h = createHarness()
    const flow = await createActiveFlow(h)
    h.commit('validation/pushAjvErrorToValidationStatuses', {key: 'block/b1', ajvError: {dataPath: '/name', message: 'frontend'}})
    h.commit('flow/flow_updateVendorMetadataByPath', {
      flowId: flow.uuid,
      path: 'floip.ui_metadata.validation_results',
      value: {blocks: {b1: [{dataPath: '/name', message: 'dup'}, {dataPath: '/label', message: 'backend'}, {dataPath: '/label', message: 'twice'}]}},
    })
    await h.dispatch('validation/validate_allBlocksFromBackend')
    const status = h.state.validation.validationStatuses['backend/block/b1']
    expect(status.isValid).toBe(false)
    expect(status.ajvErrors.map((e: any) => [e.dataPath, e.message])).toEqual([['/label', 'flow-builder-validation.backend']])
    await h.dispatch('validation/cleanBackendAjvErrorsBasedOnFrontend', {type: 'block', id: 'b1', frontendAjvErrors: [{dataPath: '/label'}]})
    expect(h.state.validation.validationStatuses['backend/block/b1'].ajvErrors).toEqual([])
  })

  it('validates and clears a new language', async () => {
    const h = createHarness()
    await createActiveFlow(h)
    const status = await h.dispatch('validation/validate_new_language', {language: {id: 'x', label: 'X', iso_639_3: 'xx'}})
    expect(status.isValid).toBe(false)
    await h.dispatch('validation/validation_removeNewLanguageValidation')
    expect(h.state.validation.validationStatuses['language/new_language']).toBeUndefined()
  })

  it('validates an imported container', async () => {
    const h = createHarness()
    await createActiveFlow(h)
    const status = await h.dispatch('validation/validate_containerImport', {flowContainer: {}})
    expect([status.type, status.isValid]).toEqual(['container_import', false])
  })
})
