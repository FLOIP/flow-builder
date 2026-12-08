<template>
  <div
    v-if="flow.activeFlow"
    ref="interaction-designer-contents"
    class="interaction-designer interaction-designer-contents">
    <header
      ref="interaction-designer-header"
      class="interaction-designer-header">
      <slot name="toolbar">
        <tree-builder-toolbar />
      </slot>
    </header>

    <aside
      v-if="clipboard.isSimulatorActive"
      class="tree-sidebar-container"
      :class="{ 'slide-out': !route.meta.isSidebarShown,}">
      <div
        class="sidebar-cue"
        :class="{'sidebar-close': route.meta.isSidebarShown}"
        @click="showOrHideSidebar">
        <font-awesome-icon
          v-if="route.meta.isSidebarShown"
          :icon="['fac', 'minimize']"
          class="fa-btn" />
        <font-awesome-icon
          v-else
          :icon="['fac', 'expand']"
          class="fa-btn" />
      </div>

      <div
        class="tree-sidebar">
        <ClipboardRoot />
      </div>
    </aside>

    <main class="interaction-designer-main">
      <builder-canvas
        v-if="mainComponent === 'builder'"
        :width-adjustment="trees.builderWidthAdjustment"
        @click="handleCanvasSelected" />
      <resource-viewer
        v-else-if="mainComponent === 'resource-viewer'" />
      <div v-else>
        <div class="alert alert-danger">
          ERROR: component '{{ mainComponent }}' is not supported
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import {cloneDeep, debounce, endsWith, isEmpty, values} from 'lodash'
import {
  App,
  Component,
  computed,
  getCurrentInstance,
  onActivated,
  onBeforeMount,
  onBeforeUnmount,
  onMounted,
  toRaw,
  useTemplateRef,
  watch,
} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {IBlock, IFlow, IResources} from '@floip/flow-runner'
import {useRoutes} from '@/lib/mixins/Routes'
import {scrollBehavior, scrollBlockIntoView} from '@/router/helpers'
import ClipboardRoot from '@/components/interaction-designer/clipboard/ClipboardRoot.vue'
import {createStoreCompat} from '@/store/compat'
import {FLOW_MUTATION_NAMES, useFlowStore} from '@/store/flow'
import {useBuilderStore} from '@/store/builder'
import {useClipboardStore} from '@/store/clipboard'
import {useValidationStore} from '@/store/validation'
import {useTreesStore} from '@/store/trees/trees'
import {onBlockTypeMutation} from '@/store/flow/block-types/registry'

const props = withDefaults(defineProps<{
  id?: string,
  mode?: string,
  mainComponent?: string,
  appConfig?: object,
  builderConfig?: object,
}>(), {
  id: undefined,
  mode: undefined,
  mainComponent: undefined,
  appConfig: () => ({}),
  builderConfig: () => ({}),
})

const DEBOUNCE_VALIDATION_TIMER_MS = 300

const BUILT_IN_BLOCK_TYPES = import.meta.glob<{default: Component, install: (builder?: unknown) => void}>(
  '../components/interaction-designer/block-types/*Block.vue',
  {eager: true},
)

const flow = useFlowStore()
const builder = useBuilderStore()
const clipboard = useClipboardStore()
const validation = useValidationStore()
const trees = useTreesStore()
const route = useRoute()
const router = useRouter()
const {route: routeTo} = useRoutes()
const header = useTemplateRef<HTMLElement>('interaction-designer-header')
const app = getCurrentInstance()!.appContext.app

// ###### Validation API Watchers [
const debounceFlowValidation = debounce(async ({newFlow}: {newFlow?: IFlow}) => {
  if (newFlow !== undefined) {
    console.debug(
      'watch/activeFlow:', 'active flow has changed', `from ${props.mainComponent}.`,
      'Validating flow & supported resources ...',
    )
    await validation.validate_flow({flow: newFlow})
    await validation.validate_resourcesOnSupportedValues({
      resources: newFlow.resources,
      supportedModes: flow.activeFlow!.supported_modes,
      supportedLanguages: flow.activeFlow!.languages,
    })
  } else {
    console.warn('watch/activeFlow:', 'newFlow is undefined')
  }
}, DEBOUNCE_VALIDATION_TIMER_MS)

const debounceBlockValidation = debounce(() => {
  if (flow.activeFlow !== undefined) {
    console.debug('watch/activeFlow.blocks:', 'blocks inside active flow have changed', `from ${props.mainComponent}.`, 'Validating ...')
    validation.validate_allBlocksWithinFlow()
  } else {
    console.warn('watch/activeFlow.blocks:', 'activeFlow is undefined')
  }
}, DEBOUNCE_VALIDATION_TIMER_MS)

// needed to make comparison between new & old values on watcher
const blocksOnActiveFlowForWatcher = computed<IBlock[] | undefined>(() => cloneDeep(flow.activeFlow?.blocks))

watch(() => flow.activeFlow, (newFlow) => debounceFlowValidation({newFlow}), {deep: true, immediate: true})
watch(blocksOnActiveFlowForWatcher, () => debounceBlockValidation(), {deep: true, immediate: true})
watch(() => flow.activeFlow?.resources, async (newResources?: IResources) => {
  console.debug('watch/activeFlow.resources:', 'resources inside active flow have changed', `from ${props.mainComponent}.`, 'Validating ...')
  if (flow.activeFlow !== undefined) {
    await validation.validate_resourcesOnSupportedValues({
      resources: newResources!,
      supportedModes: flow.activeFlow.supported_modes,
      supportedLanguages: flow.activeFlow.languages,
    })
  } else {
    console.warn('watch/activeFlow.resources:', 'activeFlow is undefined')
  }
}, {deep: true, immediate: true})
// ] ######### end Validation API Watchers

/** --------------------------------| has-editable-locked | not-editable-locked |
 | mode-is-absent+view-url-suffix   |        0            |     0               |
 | mode-is-absent+edit-url-suffix   |        0 (r=>view)  |     1               |
 | mode-is-absent+absent-url-suffix |        0 (r=>view)  |     0 (r=>view)     | <- Equivalent to /view
 | mode-is-view                     |        0            |     0               |
 | mode-is-view+edit-url-suffix     |        0            |     0               |
 | mode-is-edit                     |        0 (r=>view)  |     1               |
 | mode-is-edit+view-url-suffix     |        0 (r=>view)  |     1               |
 ------------------------------------------------------------------------------ */
function discoverIsEditableFrom(mode: string | undefined, hash: string, isEditableLocked: boolean): boolean {
  return !isEditableLocked && (
    mode === 'edit' || (!mode && endsWith(hash, '/edit'))
  )
}

function updateIsEditableFromParams(mode?: string): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isEditableLocked = Boolean((global as any).app.ui.isEditableLocked)
  const isEditable = Boolean(+discoverIsEditableFrom(mode, route.hash, isEditableLocked))
  builder.setIsEditable(isEditable)
}

/** Registers or replaces an app-level component; `app.component()` alone warns on replacement. */
function registerGlobalComponent(target: App, name: string, component: Component): void {
  const registry = target._context.components as Record<string, Component>
  registry[name] = component
}

async function registerBlockTypes(): Promise<void[]> {
  const blockInstallers = values(trees.ui.blockClasses).map(async (blockClass) => {
    const {type} = blockClass
    const normalizedType = type.replace('.', '_')
    const typeWithoutSeparators = type.replace('.', '')
    let {uiComponent} = blockClass
    if (blockClass.install === undefined) {
      const exported = BUILT_IN_BLOCK_TYPES[`../components/interaction-designer/block-types/${normalizedType}Block.vue`]
      blockClass.install = exported.install
      uiComponent = exported.default
    }
    blockClass.install(builderGlobal)
    // blockClasses sit in reactive store state; components must be registered unwrapped.
    registerGlobalComponent(app, `Flow${typeWithoutSeparators}`, toRaw(uiComponent))
  })
  return Promise.all(blockInstallers)
}

function replaceRouteInHistory(name: string): void {
  router.replace({name})
}

function handleCanvasSelected({target}: MouseEvent): void {
  if (!(target as Element).classList.contains('builder-canvas')) {
    console.debug('InteractionDesigner', 'Non-canvas selection mitigated')
    return
  }
  builder.setIsBlockEditorOpen(false)
  replaceRouteInHistory(route.meta?.isFlowEditorShown as boolean ? 'flow-details' : 'flow-canvas')
}

function showOrHideSidebar(): void {
  //TODO with simulator work
  // this.replaceRoute(this.$route.meta.isSidebarShown ? 'flow-canvas' : '???')
}

/** Former Vuex mutations that do not change flow data. */
const NON_CHANGING_FLOW_MUTATIONS = ['flow_updateCreatedState', 'flow_setActiveFlowId']

function handleFlowChange(name: string): void {
  // We overwrite flow container after saving, reset change state
  if (name === 'flow_setFlowContainer') {
    builder.setHasFlowChanges(false)
    return
  }
  if (!NON_CHANGING_FLOW_MUTATIONS.includes(name)) {
    builder.setHasFlowChanges(true)
  }
}

function onScroll(): void {
  if (builder.isBuilderCanvasEnabled && header.value) {
    // will be used to set other elements' position in the canvas (eg: for block editor)
    builder.setInteractionDesignerHeaderBoundingClientRect(header.value.getBoundingClientRect())
  }
}

// `this.mode` comes from captured param in js-routes
watch(() => props.mode, (newMode) => updateIsEditableFromParams(newMode))
watch(() => props.mainComponent, (newMainComponent) => builder.setActiveMainComponent({mainComponent: newMainComponent}))
watch(() => route.fullPath, () => {
  builder.activateBlock({blockId: (route.params.blockId as string) || null})
  if (route.meta?.isBlockEditorShown as boolean) {
    scrollBlockIntoView(route.params.blockId as string)
    builder.setIsBlockEditorOpen(true)
  }
})

onActivated(() => {
  // todo: remove once we have jsKey in our js-route
  trees.deselectBlocks()
})

// created
if ((!isEmpty(props.appConfig) && !isEmpty(props.builderConfig)) || !trees.isConfigured) {
  trees.configure({appConfig: props.appConfig, builderConfig: props.builderConfig})
}

// Global reference for the legacy tree model and helpers, which call `builder.$store` and `builder.$set`.
const builderGlobal = {
  $store: createStoreCompat(),
  $set: (target: Record<string, unknown>, key: string, value: unknown) => {
    target[key] = value
  },
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(global as any).builder = builderGlobal

// Maintain "hasFlowChanges": any former flow mutation is a change, as the Vuex subscriber counted them.
flow.$onAction(({name, after}) => {
  if (FLOW_MUTATION_NAMES.has(name)) {
    after(() => handleFlowChange(name))
  }
})
const stopBlockTypeMutationListener = onBlockTypeMutation(() => builder.setHasFlowChanges(true))

// Loads the legacy tree model asynchronously (it was a synchronous require); onMounted waits for it.
const treeModelReady = trees.initializeTreeModel()

updateIsEditableFromParams(props.mode)
builder.setActiveMainComponent({mainComponent: props.mainComponent})

onBeforeMount(() => {
  window.addEventListener('beforeunload', (event) => {
    if (builder.isEditable && builder.hasFlowChanges) {
      event.preventDefault()
      event.returnValue = ''
    }
  })
})

onMounted(async () => {
  window.addEventListener('scroll', onScroll, true)
  await treeModelReady

  //Ensure that the blocks are installed before activating the flow
  //Block stores are needed to ensure validations can run immediately
  await registerBlockTypes()
  flow.flow_setActiveFlowId({flowId: props.id!})

  // if nothing was found for the flow Id
  if (!flow.activeFlow) {
    flow.flow_setActiveFlowId({flowId: null as unknown as string})
    await router.replace(
      {
        path: routeTo('flows.fetchFlow', {flowId: props.id})!,
        query: {nextUrl: route.fullPath},
      },
    )
  }

  if (builder.isBuilderCanvasEnabled) {
    trees.deselectBlocks()
    trees.discoverTallestBlockForDesignerWorkspaceHeight({aboveTallest: true})

    setTimeout(() => {
      const {blockId, field} = route.params
      if (blockId) {
        builder.activateBlock({blockId: blockId as string})
        scrollBlockIntoView(blockId as string)
      }
      if (field) {
        scrollBehavior(route)
      }
      if (route.meta?.isBlockEditorShown as boolean) {
        builder.setIsBlockEditorOpen(true)
      }
    }, 500)
  }
  console.debug('Vuej tree interaction designer mounted!')
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll, true)
  stopBlockTypeMutationListener()
})
</script>

<style lang="scss">
  @import '../css/customized/vue-multiselect.css';
  @import '../css/customized/autosuggest.css';

  $sidebar-width: 365px;

  .interaction-designer-contents {
    min-height: 100vh;
    display:inline-block;
    margin: 0;
    padding: 0;
  }

  .interaction-designer-header {
    width: 100vw;
    position: sticky;
    top: 0;
    left: 0;
    display:inline-block;
    z-index: 4*10;
    margin-right: -100%;
  }

  .viamo-app-container .interaction-designer-header {
    margin-left: -100px;
  }

  .tree-sidebar-container {
    position: fixed;
    right: 0;
    top: 62px;
    z-index: 5*10;

    height: 100vh;
    width: $sidebar-width;
    overflow-y: scroll;

    padding: 1em;
    transition: right 200ms ease-in-out;

    .tree-sidebar {
      background-color: white;
      border: 1px solid #D6D0D0;
      border-radius: 0.3em;
      box-shadow: 0 3px 6px #CACACA;

      padding: 1em;
      margin-top: 2em;

      transition:
        200ms background-color ease-in-out,
        200ms border-color ease-in-out,
        200ms border-radius ease-in-out;
    }

    &.slide-out {
      right: -$sidebar-width;
    }
  }

  .sidebar-cue {
    cursor: pointer;
    background-color: #eee;
    padding: 5px;
    position: fixed;
    margin-top: 2em;
    right: 0;
  }

  .sidebar-close {
    right: 350px;
  }

  .interaction-designer-main {
    flex: 1;
  }

</style>
