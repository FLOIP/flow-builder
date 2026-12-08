import {mount, flushPromises} from '@vue/test-utils'
import {createMemoryHistory, createRouter} from 'vue-router'
import {getActivePinia} from 'pinia'
import {cloneDeep} from 'lodash'
import appConfig from '@/app.config.json'
import builderConfig from '@/builder.config.json'
import {createFlowBuilder} from '@/plugin'
import InteractionDesigner from '@/views/InteractionDesigner.vue'
import {routes} from '@/router/trees'
// jsdom has no layout or pointer events, and plain-draggable's `main` build is a browser global.
vi.mock('plain-draggable', () => ({
  default: class {
    left = 0

    top = 0

    position(): void {}

    setOptions(): void {}

    remove(): void {}
  },
}))

import {BUILT_IN_BLOCK_STORES, createActiveFlow, createHarness, wait} from '../characterization/harness'

// jsdom does not implement scrolling.
Element.prototype.scrollIntoView = () => undefined

describe('InteractionDesigner', () => {
  it('renders every built-in block type and its block editor without Vue warnings or errors when editing a flow', async () => {
    const h = createHarness()
    const flow = await createActiveFlow(h)
    for (const [index, type] of Object.keys(BUILT_IN_BLOCK_STORES).entries()) {
      // eslint-disable-next-line no-await-in-loop
      await h.dispatch('flow/flow_addBlankBlockByType', {type, ui_metadata: {canvas_coordinates: {x: 40 * index, y: 120 * index}}})
    }
    const router = createRouter({history: createMemoryHistory(), routes})
    await router.push(`/flows/${flow.uuid}/builder/edit`)

    const problems: string[] = []
    const wrapper = mount(InteractionDesigner, {
      props: {id: flow.uuid, mode: 'edit', mainComponent: 'builder', appConfig: cloneDeep(appConfig), builderConfig: cloneDeep(builderConfig)},
      attachTo: document.body,
      global: {
        plugins: [getActivePinia()!, router, createFlowBuilder()],
        config: {
          warnHandler: (message) => { problems.push(`warn: ${message}`) },
          errorHandler: (error) => { problems.push(`error: ${String((error as Error)?.stack ?? error)}`) },
        },
      },
    })
    await flushPromises()
    await wait(400)

    expect(problems).toEqual([])
    expect(wrapper.findAll('.block').length).toBeGreaterThanOrEqual(Object.keys(BUILT_IN_BLOCK_STORES).length)

    for (const block of h.getters['flow/activeFlow'].blocks) {
      // eslint-disable-next-line no-await-in-loop
      await router.push({name: 'block-selected-details', params: {id: flow.uuid, component: 'builder', mode: 'edit', blockId: block.uuid}})
      // eslint-disable-next-line no-await-in-loop
      await flushPromises()
      expect({type: block.type, problems}).toEqual({type: block.type, problems: []})
      expect(wrapper.find('.block-editor').exists(), `block editor for ${block.type}`).toBe(true)
    }
    wrapper.unmount()
  })
})
