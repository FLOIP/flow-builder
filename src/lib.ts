import InteractionDesignerComponent from './views/InteractionDesigner.vue'
import FetchFlowComponent from './views/FetchFlow.vue'
import NewFlowComponent from './views/NewFlow.vue'
import ImportFlowComponent from './views/ImportFlow.vue'
import HomeComponent from './views/Home.vue'
import defaultLocalisationsJson from './assets/messages.json'
import {createFlowBuilder} from './plugin'

export {default as appConfig} from './app.config.json'
export {default as builderConfig} from './builder.config.json'

export const InteractionDesigner = InteractionDesignerComponent
export const FetchFlow = FetchFlowComponent
export const NewFlow = NewFlowComponent
export const ImportFlow = ImportFlowComponent
export const Home = HomeComponent
export const defaultLocalisations = defaultLocalisationsJson
export {createDefaultBlockTypeInstallerFor} from '@/store/builder'

// Plugin, global registrations and the pieces that replace Vue 2 globals
export {createFlowBuilder, components} from './plugin'
export type {FlowBuilderOptions} from './plugin'
export {setNotifier} from '@/lib/notifications'
export type {Notifier} from '@/lib/notifications'
export {vTooltip} from '@/lib/directives/tooltip'
export {vFocus} from '@/lib/directives/focus'
export {vFlowUploader} from '@/lib/mixins/FlowUploader'
export {trans, transIf, choice, useLang} from '@/lib/filters/lang'
export {useRoutes, routeFrom, interpolateRouteWith} from '@/lib/mixins/Routes'
export {usePermissions, can} from '@/lib/mixins/Permissions'
export {subscribeUndoRedo} from '@/lib/plugins/undo-redo-subscription'
export * from '@/components/ui'
export type {ModalEvent, ModalHandle} from '@/components/ui/modal'

// To allow importing of common components as named imports rather than part of default
export * from '@/components/common'
export * from '@/components/interaction-designer'
export * from '@/components/interaction-designer/block-types'
export * from '@/components/interaction-designer/block-editors'
export * from '@/components/interaction-designer/block'
export * from '@/components/interaction-designer/flow-editors'
export * from '@/components/interaction-designer/flow-editors/import'
export * from '@/components/interaction-designer/resource-editors'
export * from '@/components/interaction-designer/resource-viewer'
export * from '@/components/interaction-designer/toolbar'
export * from '@/store/flow/block-types'
export {
  registerBlockType,
  hasBlockType,
  dispatchBlockTypeAction,
  commitBlockTypeMutation,
  blockTypeGetter,
} from '@/store/flow/block-types/registry'
export type {BlockTypeContext, BlockTypeModule} from '@/store/flow/block-types/registry'
export * from '@/store'
export * from '@/router/helpers'
export * from '@/store/flow/utils/resourceHelpers'
export * from '@/store/flow/utils/importHelpers'
export * from '@/store/flow/utils/vuexBlockAndFlowHelpers'
export {default as flowBuilderStore} from '@/store'

// We may need those validation helpers to customize the validation in the consumer side
export * from '@/store/validation'
export * from './lib/validations'

export default createFlowBuilder
