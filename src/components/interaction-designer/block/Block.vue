<template>
  <div
    :id="`block/${block.uuid}`"
    :ref="`block/${block.uuid}`"
    class="block"
    :data-cy="`block--${block.uuid}`"
    @click.stop="selectBlock"
    @mouseenter="setIsMouseOnBlock(true)"
    @mouseleave="setIsMouseOnBlock(false)">
    <plain-draggable
      v-if="hasLayout"
      ref="draggable"
      class="block-draggable"
      :class="{
        'is-active': isBlockActivated,
        'source-block-having-active-connection': isAssociatedWithActiveConnectionAsSourceBlock,
        'target-block-having-active-connection': isAssociatedWithActiveConnectionAsTargetBlock,
        'target-block-waiting-for-connection': isWaitingForConnection,
        'has-toolbar': isBlockSelected || shouldShowBlockEditorForCurrentBlock,
        ['has-exits']: hasExitsShown,
        ['has-multiple-exits']: hasMultipleExitsShown,
        [`has-${numberOfExitsShown}-exits`]: true,
        [`category-${blockClasses[block.type].category}`]: true,
      }"
      :start-x="x"
      :start-y="y"
      :is-editable="builder.isEditable"
      @dragged="onMoved"
      @dragEnded="handleDraggableEndedForBlock"
      @destroyed="handleDraggableDestroyedForBlock"
      @mouseenter="isConnectionCreateActive && activateBlockAsDropZone()"
      @mouseleave="isConnectionCreateActive && deactivateBlockAsDropZone()">
      <header
        :id="`block/${block.uuid}/handle`"
        :data-cy="`block-handle--${block.uuid}`"
        class="block-target draggable-handle"
        :class="{
          'initial': false,
          'pending': isConnectionCreateActive,
          'fulfilled': false,
          'rejected': false,
          'activated': isBlockActivated,
        }">
        <block-toolbar
          :block="block"
          :is-activated-by-connection="isAssociatedWithActiveConnectionAsTargetBlock"
          :is-block-selected="isBlockSelected"
          :is-editor-visible="shouldShowBlockEditorForCurrentBlock"
          :is-waiting-for-connection="isWaitingForConnection"
          @after-block-duplicate="(payload: {duplicateBlockUuid: string}) => emit('after-block-duplicate', payload)" />

        <block-title :block="block" />

        <h3
          class="block-label"
          :style="{ maxWidth: `${labelContainerMaxWidth}px` }"
          :class="{'empty': !block.label}">
          {{ block.label ? block.label : trans('flow-builder.untitled-block') }}
        </h3>

        <slot name="after-label" />
      </header>

      <footer
        :id="`block/${block.uuid}/exits`"
        :ref="`block/${block.uuid}/exits`"
        :class="{'pointer-events-none': !builder.isEditable}"
        class="block-exits d-flex mt-1">
        <block-exit
          v-for="exit in block.exits"
          :id="`exit/${exit.uuid}`"
          :key="exit.uuid"
          :exit="exit"
          :block="block"
          :data-cy="`exit--${exit.uuid}`"
          @connection-create-start="setIsConnectionSource(true)"
          @connection-create-end="setIsConnectionSource(false)" />
      </footer>
    </plain-draggable>
  </div>
</template>

<script lang="ts">
export const BLOCK_RESET_CONNECTIONS = 'BLOCK_RESET_CONNECTIONS'
</script>

<script setup lang="ts">
/* eslint-disable @typescript-eslint/strict-boolean-expressions */
import {computed, nextTick, onMounted, onUpdated, ref, useTemplateRef, watch} from 'vue'
import {isNavigationFailure, NavigationFailureType, useRouter} from 'vue-router'
import {filter, forEach, includes, isNumber} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {OperationKind, useBuilderStore} from '@/store/builder'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'
import {trans} from '@/lib/filters/lang'

const LABEL_CONTAINER_MAX_WIDTH = 650

const props = defineProps<{
  block: IBlock,
  x: number,
  y: number,
}>()

const emit = defineEmits<{
  'after-block-duplicate': [payload: {duplicateBlockUuid: IBlock['uuid']}],
  'before-minimize': [],
  'before-expand': [],
}>()

const flow = useFlowStore()
const builder = useBuilderStore()
const trees = useTreesStore()
const router = useRouter()
const draggableRef = useTemplateRef<{$el: HTMLElement}>('draggable')

const labelContainerMaxWidth = ref(LABEL_CONTAINER_MAX_WIDTH)
const blockWidth = ref(0)
const isConnectionSource = ref(false)
const isMouseOnBlock = ref(false)

builder.initDraggableForExitsByUuid()

const blockClasses = computed(() => trees.ui.blockClasses)

const blockExitsLength = computed(() => props.block.exits.length)

// With the `Default` exit
const numberOfExitsShown = computed(() => props.block.exits.length)

const hasExitsShown = computed(() => numberOfExitsShown.value > 0)

const hasMultipleExitsShown = computed(() => numberOfExitsShown.value > 1)

const hasLayout = computed(() => isNumber(props.x) && isNumber(props.y))

const isAssociatedWithActiveConnection = computed(() => !!filter(
  builder.activeConnectionsContext,
  (context) => context.sourceId === props.block.uuid || context.targetId === props.block.uuid,
).length)

const isAssociatedWithActiveConnectionAsSourceBlock = computed(() => !!filter(
  builder.activeConnectionsContext,
  (context) => context.sourceId === props.block.uuid,
).length)

const isAssociatedWithActiveConnectionAsTargetBlock = computed(() => !!filter(
  builder.activeConnectionsContext,
  (context) => context.targetId === props.block.uuid,
).length)

const isWaitingForConnection = computed(() => !isConnectionSource.value
  && isMouseOnBlock.value
  && builder.isConnectionCreationInProgress)

const isBlockSelected = computed(() => includes(flow.selectedBlocks, props.block.uuid))

const isConnectionCreateActive = computed(() => !!builder.operations[OperationKind.CONNECTION_CREATE].data)

const isBlockActivated = computed(() => {
  const {activeBlockId} = builder
  if ((activeBlockId && activeBlockId === props.block.uuid) || isAssociatedWithActiveConnection.value) {
    return true
  }

  const {data} = builder.operations[OperationKind.CONNECTION_CREATE]
  return data?.targetId === props.block.uuid
})

const shouldShowBlockEditorForCurrentBlock = computed(() => builder.isBlockEditorOpen
  && builder.activeBlockId === props.block.uuid)

function setIsMouseOnBlock(value: boolean): void {
  isMouseOnBlock.value = value
}

function setIsConnectionSource(value: boolean): void {
  isConnectionSource.value = value
}

function updateLabelContainerMaxWidth(exitsLength = blockExitsLength.value, isRemoving = false): void {
  // one exit
  const blockExitElement = document.querySelector(`#block\\/${props.block.uuid} .block-exit`) as HTMLElement

  if (!blockExitElement) {
    console.debug('blockExitWidth', 'DOM not ready yet on', `#block\\/${props.block.uuid} .block-exit`)
    return
  }

  // This allows us to shrink .block-exit into the min-width before extending the block label container
  // Removing exit
  if (isRemoving) {
    // -1: to force having LABEL_CONTAINER_MAX_WIDTH as possible
    if (LABEL_CONTAINER_MAX_WIDTH < (exitsLength - 1) * blockExitElement.offsetWidth) {
      // but set with `n x {outer width}`
      labelContainerMaxWidth.value = (exitsLength - 1) * blockExitElement.offsetWidth
      return
    }
    // Adding new exit
  } else if (LABEL_CONTAINER_MAX_WIDTH < exitsLength * blockExitElement.clientWidth) {
    // but set with `n x {outer width}`
    labelContainerMaxWidth.value = exitsLength * blockExitElement.offsetWidth
    return
  }

  labelContainerMaxWidth.value = LABEL_CONTAINER_MAX_WIDTH
}

function activateBlockAsDropZone(): void {
  builder.setConnectionCreateTargetBlock({block: props.block})
}

function deactivateBlockAsDropZone(): void {
  if (builder.operations[OperationKind.CONNECTION_CREATE].data?.targetId !== null) {
    builder.setConnectionCreateTargetBlockToNullFrom({block: props.block})
  }
}

function onMoved({position: {left: x, top: y}}: {position: {left: number, top: number}}): void {
  const {block} = props
  nextTick(() => {
    builder.setBlockPositionTo({position: {x, y}, block})

    forEach(builder.draggableForExitsByUuid, (draggable, key) => {
      try {
        draggable.position()
      } catch (e) {
        console.warn('Block', 'onMoved', 'positioning draggable on', key, 'can\'t access property "initElm", props is undefined')
      }
    })
    console.debug('Block', 'onMoved', 'positioned all of', builder.draggableForExitsByUuid)
  })
}

function selectBlock(): void {
  let shouldBlockEditorBeVisible
  if (builder.activeBlockId !== props.block.uuid) {
    shouldBlockEditorBeVisible = true
  } else {
    shouldBlockEditorBeVisible = !builder.isBlockEditorOpen
  }

  builder.setIsBlockEditorOpen(shouldBlockEditorBeVisible)

  let routerName
  if (builder.isBlockEditorOpen) {
    routerName = 'block-selected-details'
    emit('before-minimize')
  } else {
    routerName = 'block-selected'
    emit('before-expand')
  }

  router.replace({
    name: routerName,
    params: {blockId: props.block.uuid},
  }).then((failure) => {
    if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) {
      console.warn(failure)
    }
  }).catch((err) => {
    console.warn(err)
  })
}

function handleDraggableEndedForBlock(): void {
  console.debug('Block', 'handleDraggableEndedForBlock')
  forEach(props.block.exits, (exit) => {
    delete builder.draggableForExitsByUuid[exit.uuid]
  })
}

function handleDraggableDestroyedForBlock(): void {
  console.debug('Block', 'handleDraggableDestroyedForBlock')
  forEach(props.block.exits, (exit) => {
    delete builder.draggableForExitsByUuid[exit.uuid]
  })
}

watch(blockExitsLength, (newValue, oldValue) => {
  nextTick(() => {
    updateLabelContainerMaxWidth(newValue, newValue < oldValue)
  })
})

onMounted(() => {
  nextTick(() => {
    updateLabelContainerMaxWidth()
  })

  window.addEventListener('message', (message) => {
    if (message.data === BLOCK_RESET_CONNECTIONS) {
      builder.activeConnectionsContext.forEach((context) => {
        builder.deactivateConnectionFromExitUuid({exitUuid: context.exitId})
      })
    }
  })
})

onUpdated(() => {
  if (draggableRef.value) {
    blockWidth.value = draggableRef.value.$el.clientWidth
  }
})
</script>

<style lang="scss">
@import "../../../scss/custom_variables";

.btn-secondary.btn-flat {
  @extend .btn-secondary;
  background: transparent;
}

.block-editor {
  will-change: transform;
  -webkit-tap-highlight-color: transparent;
}

.pointer-events-none {
  pointer-events: none;
}

.block-draggable {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1*10;
  min-width: 200px;
  padding: 0.4em;
  padding-bottom: 0;
  scroll-margin: 35px;
  scroll-margin-top: 100px;

  background-color: rgba(255, 255, 255, 0.9);
  color: #575757;
  border: 1px solid #5b5b5b;

  border-radius: 0.3em;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.075);

  transition: opacity 200ms ease-in-out,
  background-color 200ms ease-in-out;

  .block-label {
    font-size: 14px;
    font-weight: normal;
    min-width: 200px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    &.empty {
      color: #aaa;
    }
  }

  .block-type {
    font-size: 11px;
    font-weight: bolder;
    margin-right: 1em;
    margin-bottom: 0.4em;
  }

  .block-target {
    min-height: 3em;
    padding: 0.1em;

    &:hover {
      border-radius: 0.3em;
      border-color: #5b5b5b;
    }
  }

  .block-exits {
    white-space: nowrap;
    position: relative;
    top: 0;
    gap: 0.4rem;
    margin-bottom: 0.4rem;
  }

  // state mutations

  &.is-active {
    box-shadow: 0 3px 6px #CACACA;
    border: 2px solid $danger-700;
  }

  &.target-block-having-active-connection {
    color: #fff;
    background: $primary-600;
    border: none;

    .block-label.empty {
      color: #fff;
    }
  }

  &.target-block-waiting-for-connection {
    color: #fff;
    background: $success-600;
    border: none;

    .block-label.empty {
      color: #fff;
    }
  }
}
</style>
