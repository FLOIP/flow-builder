import type {App, Component, Plugin} from 'vue'
import {FontAwesomeIcon} from '@/font-awesome-icon'
import {vTooltip} from '@/lib/directives/tooltip'
import {vFocus} from '@/lib/directives/focus'
import {vFlowUploader} from '@/lib/mixins/FlowUploader'
import {Notifier, setNotifier} from '@/lib/notifications'
import * as commonComponents from '@/components/common'
import * as interactionDesignerComponents from '@/components/interaction-designer'
import * as blockEditorsComponents from '@/components/interaction-designer/block-editors'
import * as blockTypesComponents from '@/components/interaction-designer/block-types'
import * as flowEditorsComponents from '@/components/interaction-designer/flow-editors'
import * as flowImportComponents from '@/components/interaction-designer/flow-editors/import'
import * as toolbarComponents from '@/components/interaction-designer/toolbar'
import * as blockComponents from '@/components/interaction-designer/block'
import * as resourceEditorsComponents from '@/components/interaction-designer/resource-editors'
import * as resourceViewerComponents from '@/components/interaction-designer/resource-viewer'
import InteractionDesigner from '@/views/InteractionDesigner.vue'
import FetchFlow from '@/views/FetchFlow.vue'
import NewFlow from '@/views/NewFlow.vue'
import ImportFlow from '@/views/ImportFlow.vue'
import Home from '@/views/Home.vue'

// The index files also export constants (`colorStates`, `BLOCK_RESET_CONNECTIONS`, enums); compiled SFCs carry `setup` or `render`.
const isComponent = (value: unknown): value is Component => typeof value === 'object' && value !== null
  && ('setup' in value || 'render' in value)

/** Every component flow-builder registers globally, by the name its templates use. */
export const components: Record<string, Component> = Object.fromEntries(Object.entries<unknown>({
  ...commonComponents,
  ...interactionDesignerComponents,
  ...blockEditorsComponents,
  ...blockTypesComponents,
  ...flowEditorsComponents,
  ...flowImportComponents,
  ...toolbarComponents,
  ...blockComponents,
  ...resourceEditorsComponents,
  ...resourceViewerComponents,
  InteractionDesigner,
  FetchFlow,
  NewFlow,
  ImportFlow,
  Home,
}).filter((entry): entry is [string, Component] => isComponent(entry[1]))) as Record<string, Component>

export interface FlowBuilderOptions {
  /** Replacements for built-in components, by registered name (e.g. `{Block: MyBlock}`). Templates resolve these globally. */
  components?: Record<string, Component>,
  /** Toast adapter with vue-toastification's `info/success/error/dismiss` API. */
  notifier?: Notifier,
}

/**
 * Vue plugin replacing the Vue 2 side effects of importing the library: global components,
 * the `FontAwesomeIcon` component and the `v-tooltip`, `v-focus` and `v-flow-uploader` directives.
 * Pinia must be installed on the app first.
 */
export function createFlowBuilder(options: FlowBuilderOptions = {}): Plugin {
  return {
    install(app: App) {
      setNotifier(options.notifier)
      app.component('FontAwesomeIcon', FontAwesomeIcon)
      app.directive('tooltip', vTooltip)
      app.directive('focus', vFocus)
      app.directive('flow-uploader', vFlowUploader)
      Object.entries({...components, ...options.components}).forEach(([name, component]) => {
        app.component(name, component)
      })
    },
  }
}

export default createFlowBuilder
