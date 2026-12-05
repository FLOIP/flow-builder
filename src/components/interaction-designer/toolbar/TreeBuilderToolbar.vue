<template>
  <div
    ref="builder-toolbar"
    class="tree-builder-toolbar d-flex flex-column">
    <div class="tree-builder-toolbar-main-menu d-flex flex-column">
      <div
        v-if="isExportVisible"
        class="flows-exporter alert alert-info">
        <h3>{{ trans('flow-builder.flow-exporter') }}</h3>
        <textarea
          :value="flow"
          class="flow-exporter"
          rows="15"
          disabled />
      </div>

      <div class="tree-workspace-panel-heading panel-heading w-100">
        <!--    <tree-update-conflict-modal/>-->
        <div class="tree-workspace-panel-heading-contents">
          <div class="btn-toolbar">
            <h4
              v-if="hasToolbarFlowTitle"
              v-tooltip.hover="activeFlow.label"
              class="text-primary mr-4 mb-0 flow-label">
              {{ activeFlow.label }}
            </h4>
            <div>
              <router-link
                v-if="hasToolbarHomeButton"
                v-tooltip.hover="trans('flow-builder.home')"
                :to="route('flows.home')!"
                class="mr-2">
                <font-awesome-icon
                  :icon="['fac', 'home']"
                  class="fa-btn" />
              </router-link>
              <router-link
                v-if="hasToolbarNewFlowButton"
                :to="route('flows.newFlow')!"
                class="btn btn-primary btn-sm mr-2">
                {{ trans('flow-builder.new-flow') }}
              </router-link>
              <button
                class="btn btn-sm"
                :class="{
                  'btn-outline-primary': hasToolbarNewFlowButton,
                  'btn-primary': !hasToolbarNewFlowButton }
                "
                data-cy="builder-toolbar--flow-details--btn"
                @click="showOrHideEditFlowModal">
                {{ trans('flow-builder.flow-details') }}
              </button>
              <FbModal
                ref="edit-flow-modal"
                data-cy="flow-editor--modal"
                ok-only
                :ok-title="trans('flow-builder.done')"
                @ok="showOrHideEditFlowModal"
                @shown="handleEditFlowModalShown"
                @hidden="handleEditFlowModalHidden">
                <template #modal-header>
                  <h2 class="mb-0">
                    {{ trans('flow-builder.flow-details') }}
                  </h2>
                  <button
                    type="button"
                    aria-label="Close"
                    class="close"
                    data-cy="flow-editor--modal--close-btn"
                    @click="showOrHideEditFlowModal">
                    ×
                  </button>
                </template>
                <flow-editor
                  :flow="activeFlow"
                  :did-user-submit="true"
                  flow-header="" />
              </FbModal>

              <div class="vertical-divider" />

              <div
                v-if="isResourceViewerEnabled"
                class="btn-group">
                <router-link
                  v-slot="{href}"
                  :to="treeUrl"
                  custom>
                  <a
                    :href="href"
                    :class="{active: isBuilderCanvasEnabled, disabled: isTreeSaving}"
                    class="btn btn-outline-primary btn-sm"
                    data-cy="builder-toolbar--builder-view--btn"
                    @click.prevent="handleFlowViewMenu">
                    {{ trans('flow-builder.flow-view') }}
                  </a>
                </router-link>
                <router-link
                  v-slot="{href}"
                  :to="resourceUrl"
                  custom>
                  <a
                    :href="href"
                    class="btn btn-outline-primary btn-sm"
                    :class="{active: isResourceViewerCanvasEnabled, disabled: isTreeSaving}"
                    data-cy="builder-toolbar--resource-view--btn"
                    @click.prevent="handleResourceViewMenu">
                    {{ trans('flow-builder.resource-view') }}
                  </a>
                </router-link>
              </div>

              <div
                v-if="!ui.isEditableLocked && !isResourceViewerCanvasEnabled"
                class="btn-group ml-3">
                <router-link
                  v-slot="{href}"
                  :to="viewModeUrl"
                  custom>
                  <a
                    v-tooltip.hover="trans('flow-builder.click-to-toggle-editing')"
                    :href="href"
                    class="btn btn-outline-primary btn-sm"
                    :class="{active: !isEditable, disabled: isTreeSaving}"
                    :aria-disabled="isTreeSaving"
                    :tabindex="isTreeSaving ? -1 : undefined"
                    @click.prevent="handlePersistFlow(viewModeUrl)">
                    {{ trans('flow-builder.view-mode') }}
                  </a>
                </router-link>
                <router-link
                  v-slot="{href}"
                  :to="editModeUrl"
                  custom>
                  <a
                    v-tooltip.hover="trans('flow-builder.click-to-toggle-editing')"
                    :href="href"
                    class="btn btn-outline-primary btn-sm"
                    :class="{active: isEditable, disabled: isTreeSaving}"
                    :aria-disabled="isTreeSaving"
                    :tabindex="isTreeSaving ? -1 : undefined"
                    @click.prevent="handlePersistFlow(editModeUrl)">
                    {{ trans('flow-builder.edit-mode') }}
                  </a>
                </router-link>
              </div>

              <div class="vertical-divider" />
              <UndoRedoButtonGroup />

              <slot name="extra-buttons" />
            </div>

            <div class="ml-auto">
              <button
                v-if="isBuilderCanvasEnabled && hasSimulator"
                type="button"
                class="btn btn-outline-primary btn-sm"
                @click="setSimulatorActive(true)">
                {{ trans('flow-builder.show-clipboard-simulator') }}
              </button>

              <div class="btn-group">
                <slot name="right-grouped-buttons" />
              </div>

              <button
                v-if="isBuilderCanvasEnabled && hasToolbarExportButton"
                class="btn btn-outline-primary btn-sm"
                :class="{active: isExportVisible}"
                @click="toggleExportVisibility">
                {{ trans('flow-builder.export') }}
              </button>

              <button
                v-if="isBuilderCanvasEnabled && isEditable && isFeatureTreeSaveEnabled"
                type="button"
                class="btn btn-sm ml-4 save-button"
                :class="{
                  'btn-outline-primary': !hasFlowChanges,
                  'btn-primary': hasFlowChanges
                }"
                :disabled="isSavingDisabled"
                data-cy="save--btn"
                @click="handlePersistFlow()">
                {{ saveButtonText }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!--TODO: Extract this div into a smaller component-->
      <div
        v-if="isBuilderCanvasEnabled && isEditable"
        class="tree-workspace-panel-heading panel-heading w-100 bg-white d-flex justify-content-start pt-0 pb-0"
        data-cy="blocks--menu">
        <div class="tree-workspace-panel-heading-contents">
          <ul class="nav">
            <li
              v-if="!isEmpty(blockClassesForContentCategory)"
              class="nav-item dropdown nav"
              data-cy="blocks--menu-item">
              <a
                class="nav-link dropdown-toggle"
                data-toggle="dropdown"
                href="#"
                role="button"
                aria-haspopup="true"
                aria-expanded="false"
                @mouseover="openDropdownMenu($event.target as HTMLElement)">
                <span class="nav-link-text">{{ trans('flow-builder.content') }}</span>
              </a>
              <div class="dropdown-menu mt-0">
                <template
                  v-for="(classDetails, className) in blockClassesForContentCategory"
                  :key="className">
                  <div
                    v-if="shouldDisplayDividerBefore(blockClassesForContentCategory, className)"
                    class="dropdown-divider" />
                  <a
                    v-if="isBlockAvailableByBlockClass[className]"
                    href="#"
                    class="dropdown-item"
                    :data-block-type="className"
                    :data-default-num-connections="classDetails['defaultConnections']"
                    data-cy="blocks--menu-item"
                    @click.prevent="handleAddBlockByTypeSelected(classDetails)">
                    {{ translateTreeClassName(className) }}
                  </a>
                </template>
                <slot name="extra-dropdown-items-for-category1" />
              </div>
            </li>
            <li
              v-if="!isEmpty(blockClassesForContactCategory)"
              class="nav-item dropdown"
              data-cy="blocks--menu-item">
              <a
                class="nav-link dropdown-toggle"
                data-toggle="dropdown"
                href="#"
                role="button"
                aria-haspopup="true"
                aria-expanded="false"
                @mouseover="openDropdownMenu($event.target as HTMLElement)">
                <span class="nav-link-text">{{ trans('flow-builder.contact') }}</span>
              </a>
              <div class="dropdown-menu mt-0">
                <template
                  v-for="(classDetails, className) in blockClassesForContactCategory"
                  :key="className">
                  <div
                    v-if="shouldDisplayDividerBefore(blockClassesForContactCategory, className)"
                    class="dropdown-divider" />
                  <a
                    v-if="isBlockAvailableByBlockClass[className]"
                    href="#"
                    class="dropdown-item"
                    :data-block-type="className"
                    :data-default-num-connections="classDetails['defaultConnections']"
                    data-cy="blocks--menu-item"
                    @click.prevent="handleAddBlockByTypeSelected(classDetails)">
                    {{ translateTreeClassName(className) }}
                  </a>
                </template>
                <slot name="extra-dropdown-items-for-category2" />
              </div>
            </li>
            <template v-if="!isEmpty(blockClassesForBranchingCategory)">
              <li
                v-if="Object.keys(blockClassesForBranchingCategory).length === 1"
                class="nav-item"
                data-cy="blocks--menu-item">
                <a
                  v-for="(classDetails, className) in blockClassesForBranchingCategory"
                  :key="className + 'item'"
                  class="nav-link single-menu"
                  href="#"
                  data-cy="blocks--menu-item"
                  @click.prevent="handleAddBlockByTypeSelected(classDetails)">
                  {{ trans('flow-builder.branching') }}
                </a>
              </li>
              <li
                v-else
                class="nav-item dropdown"
                data-cy="blocks--menu-item">
                <a
                  class="nav-link dropdown-toggle"
                  data-toggle="dropdown"
                  href="#"
                  role="button"
                  aria-haspopup="true"
                  aria-expanded="false"
                  @mouseover="openDropdownMenu($event.target as HTMLElement)">
                  <span class="nav-link-text">{{ trans('flow-builder.branching') }}</span>
                </a>
                <div class="dropdown-menu mt-0">
                  <template
                    v-for="(classDetails, className) in blockClassesForBranchingCategory"
                    :key="className">
                    <div
                      v-if="shouldDisplayDividerBefore(blockClassesForBranchingCategory, className)"
                      class="dropdown-divider" />
                    <a
                      v-if="isBlockAvailableByBlockClass[className]"
                      href="#"
                      class="dropdown-item"
                      :data-block-type="className"
                      :data-default-num-connections="classDetails['defaultConnections']"
                      data-cy="blocks--menu-item"
                      @click.prevent="handleAddBlockByTypeSelected(classDetails)">
                      {{ translateTreeClassName(className) }}
                    </a>
                  </template>
                  <slot name="extra-dropdown-items-for-category3" />
                </div>
              </li>
            </template>
            <li
              v-if="!isEmpty(blockClassesForDeveloperCategory)"
              class="nav-item dropdown"
              data-cy="blocks--menu-item">
              <a
                class="nav-link dropdown-toggle"
                data-toggle="dropdown"
                href="#"
                role="button"
                aria-haspopup="true"
                aria-expanded="false"
                @mouseover="openDropdownMenu($event.target as HTMLElement)">
                <span class="nav-link-text">{{ trans('flow-builder.advanced') }}</span>
              </a>
              <div class="dropdown-menu mt-0">
                <template
                  v-for="(classDetails, className) in blockClassesForDeveloperCategory"
                  :key="className">
                  <div
                    v-if="shouldDisplayDividerBefore(blockClassesForDeveloperCategory, className)"
                    class="dropdown-divider" />
                  <a
                    v-if="isBlockAvailableByBlockClass[className]"
                    href="#"
                    class="dropdown-item"
                    :data-block-type="className"
                    :data-default-num-connections="classDetails['defaultConnections']"
                    data-cy="blocks--menu-item"
                    @click.prevent="handleAddBlockByTypeSelected(classDetails)">
                    {{ translateTreeClassName(className) }}
                  </a>
                </template>
                <slot name="extra-dropdown-items-for-category5" />
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
    <div
      v-if="isBuilderCanvasEnabled"
      class="tree-builder-toolbar-alerts w-100">
      <selection-banner
        v-if="isEditable"
        @updated="handleHeightChangeFromDOM"
        @after-multiple-block-duplicate="(payload: {duplicateBlockUuids: string[]}) => emit('after-multiple-block-duplicate', payload)" />
      <error-notifications @updated="handleHeightChangeFromDOM" />
      <block-editor v-if="isBlockEditorOpen" />
    </div>
  </div>
</template>
<script setup lang="ts">
import {computed, onMounted, ref, useTemplateRef, watch} from 'vue'
import {RouteLocationRaw, RouteMeta, useRoute, useRouter} from 'vue-router'
import {identity, isEmpty, isNil, omit, pickBy as _pickBy, reduce} from 'lodash'
import fpFlow from 'lodash/fp/flow'
import pickBy from 'lodash/fp/pickBy'
import {IBlock} from '@floip/flow-runner'
import {FbModal} from '@/components/ui'
import type {ModalHandle} from '@/components/ui/modal'
import {trans} from '@/lib/filters/lang'
import {useRoutes} from '@/lib/mixins/Routes'
import {subscribeUndoRedo} from '@/lib/plugins/undo-redo-subscription'
import {computeBlockCanvasCoordinates, useBuilderStore} from '@/store/builder'
import {useFlowStore} from '@/store/flow'
import {useClipboardStore} from '@/store/clipboard'
import {useTreesStore} from '@/store/trees/trees'

const emit = defineEmits<{
  'after-multiple-block-duplicate': [payload: {duplicateBlockUuids: string[]}],
  'height-updated': [height: number],
}>()

const trees = useTreesStore()
const flowStore = useFlowStore()
const builder = useBuilderStore()
const clipboard = useClipboardStore()
const currentRoute = useRoute()
const router = useRouter()
const {route} = useRoutes()
const editFlowModal = useTemplateRef<ModalHandle>('edit-flow-modal')
const builderToolbar = useTemplateRef<HTMLElement>('builder-toolbar')

const isExportVisible = ref(false)
const height = ref(102)

subscribeUndoRedo()

const ui = computed(() => trees.ui)
const hasToolbarFlowTitle = computed<boolean>(() => trees.hasToolbarFlowTitle)
const hasToolbarHomeButton = computed<boolean>(() => trees.hasToolbarHomeButton)
const hasToolbarNewFlowButton = computed<boolean>(() => trees.hasToolbarNewFlowButton)
const hasToolbarExportButton = computed<boolean>(() => trees.hasToolbarExportButton)
const isTreeSaving = computed<boolean>(() => trees.isTreeSaving)
const isBlockAvailableByBlockClass = computed(() => trees.isBlockAvailableByBlockClass)
const isFeatureTreeSaveEnabled = computed(() => trees.isFeatureTreeSaveEnabled)
const isFeatureSimulatorEnabled = computed(() => trees.isFeatureSimulatorEnabled)
const isResourceViewerEnabled = computed(() => trees.isResourceViewerEnabled)

const activeFlow = computed(() => flowStore.activeFlow!)
const hasOfflineMode = computed(() => flowStore.hasOfflineMode)

const isEditable = computed(() => builder.isEditable)
const hasFlowChanges = computed(() => builder.hasFlowChanges)
const activeMainComponent = computed(() => builder.activeMainComponent)
const isBlockEditorOpen = computed(() => builder.isBlockEditorOpen)
const isBuilderCanvasEnabled = computed(() => builder.isBuilderCanvasEnabled)
const isResourceViewerCanvasEnabled = computed(() => builder.isResourceViewerCanvasEnabled)

function onMetaChanged(meta: RouteMeta): void {
  if (editFlowModal.value) {
    if (meta.isFlowEditorShown) {
      editFlowModal.value.show()
    } else {
      editFlowModal.value.hide()
    }
  }
}

watch(() => currentRoute.meta, onMetaChanged, {immediate: true, deep: true})

onMounted(() => {
  onMetaChanged(currentRoute.meta ?? {})
  if (!editFlowModal.value) {
    console.debug('Builder Toolbar', 'Unable to find the edit flow modal on mount - deep linking may not work')
  }
})

function handleEditFlowModalShown(): void {
  if (currentRoute.meta.isFlowEditorShown !== true) {
    router.replace({
      name: 'flow-details',
    })
  }
}

function handleEditFlowModalHidden(): void {
  if (currentRoute.meta.isFlowEditorShown === true) {
    router.replace({
      name: 'flow-canvas',
    })
  }
}

const flow = computed<string>(() => JSON.stringify(
  omit(flowStore.activeFlowContainer, 'isCreated'),
  null,
  2,
))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function removeNilValues(obj: any): Record<string, unknown> {
  return _pickBy(obj, identity)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function editTreeRoute({component = null, mode = null}: { component?: any, mode?: string | null } = {}): string {
  const context = removeNilValues({
    flowId: activeFlow.value?.uuid,
    component,
    mode,
  })
  return route('flows.editFlow', context) as string
}

const resourceUrl = computed(() => editTreeRoute({
  component: 'resource-viewer',
  mode: isEditable.value ? 'edit' : 'view',
}))

const treeUrl = computed(() => editTreeRoute({
  component: 'builder',
  mode: isEditable.value ? 'edit' : 'view',
}))

const editModeUrl = computed(() => editTreeRoute({
  component: activeMainComponent.value,
  mode: 'edit',
}))

const viewModeUrl = computed(() => editTreeRoute({
  component: activeMainComponent.value,
  mode: 'view',
}))

const saveButtonText = computed<string>(() => {
  if (isTreeSaving.value) {
    return trans('flow-builder.saving')
  } else if (hasFlowChanges.value) {
    return trans('flow-builder.save')
  } else {
    return trans('flow-builder.saved')
  }
})

const isSavingDisabled = computed(() => isTreeSaving.value === true || !hasFlowChanges.value)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ClassDetails = { [key: string]: any }

function hasClassDetail(classDetails: ClassDetails, attribute: string): boolean {
  return !isNil(classDetails[attribute]) && classDetails[attribute]
}

function hasMenuCategory(classDetails: ClassDetails, category: number): boolean {
  return hasClassDetail(classDetails, 'menu_category') && classDetails.menu_category === category
}

function blockClassesFor(isInCategory: (classDetails: ClassDetails) => boolean): ClassDetails {
  return fpFlow(
    pickBy((classDetails: ClassDetails) => !hasClassDetail(classDetails, 'hidden_in_menu')),
    pickBy(isInCategory),
  )(ui.value.blockClasses)
}

const blockClassesForContentCategory = computed(() => blockClassesFor((classDetails) => hasMenuCategory(classDetails, 1)))
const blockClassesForContactCategory = computed(() => blockClassesFor((classDetails) => hasMenuCategory(classDetails, 2)))
const blockClassesForBranchingCategory = computed(() => blockClassesFor(
  (classDetails) => hasMenuCategory(classDetails, 3) || hasClassDetail(classDetails, 'branchingMenu'),
))
const blockClassesForDeveloperCategory = computed(() => blockClassesFor((classDetails) => hasMenuCategory(classDetails, 5)))

const hasSimulator = computed(() => hasOfflineMode.value === true && isFeatureSimulatorEnabled.value === true)

function setSimulatorActive(value: boolean): void {
  clipboard.setSimulatorActive(value)
}

async function handleAddBlockByTypeSelected({type}: { type: IBlock['type'] }): Promise<void> {
  const {uuid: blockId} = await flowStore.flow_addBlankBlockByType({
    type,
    ui_metadata: {
      canvas_coordinates: computeBlockCanvasCoordinates(builder.activeBlock),
    },
  })
  builder.activateBlock({blockId})
  await router.push({
    name: 'block-selected-details',
    params: {blockId},
  })
}

async function handlePersistFlow(targetRoute?: RouteLocationRaw): Promise<void> {
  //TODO - hook into validation system when we have it - block the logic here if invalid.

  // Handle redundant navigation
  if (currentRoute.path === targetRoute) {
    return
  }

  //If we aren't in edit mode there should be nothing to persist
  if (isEditable.value) {
    const flowContainer = await builder.persistFlowAndHandleUiState()
    if (!flowContainer) {
      //TODO - hook into showing validation errors design when we have it
      //This won't show normal validation errors as the frontend should have caught them. We'll use this to show server errors.
    }
  }
  if (targetRoute) {
    await router.push(targetRoute)
  }
}

function showOrHideEditFlowModal(): void {
  editFlowModal.value?.toggle()
}

function openDropdownMenu(targetElement: HTMLElement): void {
  if (!targetElement.hasAttribute('aria-expanded')) {
    return
  }

  if (targetElement.getAttribute('aria-expanded') === 'true') {
    return
  }

  targetElement.click()
}

function toggleExportVisibility(): void {
  isExportVisible.value = !isExportVisible.value
}

function translateTreeClassName(className: string): string {
  return trans(`flow-builder.${className}`)
}

function shouldDisplayDividerBefore(blockClasses: ClassDetails, className: string): string {
  const shouldShowDividerBeforeBlock = _pickBy(
    blockClasses,
    (classDetails) => hasClassDetail(classDetails, 'divider_before'),
  )[className]
  return shouldShowDividerBeforeBlock && isBlockAvailableByBlockClass.value[className]
}

/** Call after the DOM has updated: it measures the rendered children. */
function handleHeightChangeFromDOM(): void {
  const elementRef = builderToolbar.value
  if (!elementRef) {
    console.debug('Interaction Designer', 'Unable to find DOM element corresponding to builder-toolbar')
  }

  const newHeight = reduce(
    elementRef!.childNodes,
    (sum, child) => sum + (child as HTMLElement).offsetHeight,
    0,
  )

  if (newHeight > 0) {
    height.value = newHeight
    emit('height-updated', height.value)
  }
}

function handleFlowViewMenu(): void {
  handlePersistFlow(treeUrl.value)
}

function handleResourceViewMenu(): void {
  handlePersistFlow(resourceUrl.value)
  // scroll back to the top left in case the window has scroll bars from the builder-canvas
  window.scrollTo(0, 0)
}
</script>

<style lang="scss">
@import "../../../scss/custom_variables";

.tree-builder-toolbar {
  .flows-exporter textarea {
    display: block;
    width: 100%;
  }
}

.viamo-app-container .tree-builder-toolbar {
  position: sticky;
  left: 0;
  padding-left: 94px;
  width: calc(100vw - 5px);
}

.tree-builder-toolbar-main-menu {
  background: $neutral-50;
}

.tree-builder-toolbar-alerts {
  background: $neutral-40;
}

.btn-toolbar > .flow-label {
  max-width: 25%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tree-workspace-panel-heading-contents .nav .nav-item a {
  display: flex;
  align-items: center;
  color: black;
}

.tree-workspace-panel-heading-contents .big-icon {
  width: 32px;
  height: 32px;
  vertical-align: middle;
}

.tree-workspace-panel-heading-contents .nav-link-text {
  vertical-align: middle;
}

.tree-workspace-panel-heading-contents .nav .nav-item.show>a:hover,
.tree-workspace-panel-heading-contents nav .nav-item.show>a:focus {
  color: #ffffff;
  background-color: $primary-600;
}

.tree-workspace-panel-heading-contents .dropdown-item:hover,
.tree-workspace-panel-heading-contents .dropdown-item:focus {
  color: #ffffff !important;
  background-color: $primary-600;
}

.vertical-divider {
  border-left: 1px solid #CCCCCC;
  display: inline;
  margin-left: 10px;
  margin-right: 10px;
}

.tree-builder-toolbar-main-menu .btn.btn-outline-primary {
  color: $primary-900;
  border-color: $primary-900;
  background-color: $white;

  &.active {
    border-color: $primary-900;
    &.disabled {
      color: $primary-900;
      background-color: $primary-100;
      opacity: 1;
    }
  }
}

.single-menu:hover {
  color: #ffffff !important;
  background-color: $primary-600;
}
</style>
