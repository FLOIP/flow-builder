import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'
import {createPinia} from 'pinia'
import BaseBlock from '@/components/interaction-designer/block-types/BaseBlock.vue'
import MessageBlock from '@/components/interaction-designer/block-types/MobilePrimitives_MessageBlock.vue'

const stub = (name: string) => defineComponent({name, render: () => h('div', {class: `stub-${name}`})})

const block = {uuid: 'b1', name: 'b1', type: 'MobilePrimitives.Message', config: {prompt: 'r1'}, exits: []}

const childStubs = Object.fromEntries([
  'LabelEditor', 'SemanticLabelEditor', 'NameEditor', 'BlockOutputBranchingConfig', 'Categorization',
  'GenericContactPropertyEditor', 'FirstBlockEditorButton', 'BlockId', 'PerLanguageResourceEditor',
].map((name) => [name, stub(name)]))

describe('MobilePrimitives_MessageBlock', () => {
  it('renders the globally registered BaseBlock when the host replaces it', () => {
    const wrapper = mount(MessageBlock, {
      props: {block},
      global: {plugins: [createPinia()], components: {...childStubs, BaseBlock: stub('HostBaseBlock')}},
    })
    expect(wrapper.find('.stub-HostBaseBlock').exists()).toBe(true)
  })

  it('renders the default branching and contact-property editors when no slot overrides them', () => {
    const wrapper = mount(MessageBlock, {
      props: {block, usesDefaultContactPropsEditor: true},
      global: {plugins: [createPinia()], components: {...childStubs, BaseBlock}},
    })
    expect(wrapper.find('.stub-BlockOutputBranchingConfig').exists()).toBe(true)
    expect(wrapper.find('.stub-GenericContactPropertyEditor').exists()).toBe(true)
    expect(wrapper.find('.stub-PerLanguageResourceEditor').exists()).toBe(true)
  })

  it('renders a host slot in place of the default branching editor', () => {
    const wrapper = mount(MessageBlock, {
      props: {block},
      slots: {branching: '<p class="host-branching" />'},
      global: {plugins: [createPinia()], components: {...childStubs, BaseBlock}},
    })
    expect(wrapper.find('.host-branching').exists()).toBe(true)
    expect(wrapper.find('.stub-BlockOutputBranchingConfig').exists()).toBe(false)
  })
})
