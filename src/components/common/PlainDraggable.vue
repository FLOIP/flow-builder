<template>
  <div
    ref="root"
    class="plain-draggable">
    <slot />
  </div>
</template>

<script setup lang="ts">
import {onMounted, onUnmounted, onUpdated, useTemplateRef, watch} from 'vue'
import PlainDraggableLib from 'plain-draggable'
import {IPositionLeftTop} from '@/lib/types'

const props = withDefaults(defineProps<{
  startX?: number,
  startY?: number,
  isEditable: boolean,
  dragHandleId?: string,
}>(), {
  startX: undefined,
  startY: undefined,
  dragHandleId: undefined,
})

// The plain-draggable library has no types yet
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Draggable = any

const emit = defineEmits<{
  destroyed: [payload: {draggable: Draggable}],
  initialized: [payload: {draggable: Draggable}],
  dragged: [payload: {draggable: Draggable, position: IPositionLeftTop}],
  dragStarted: [payload: {draggable: Draggable, position: IPositionLeftTop}],
  dragEnded: [payload: {draggable: Draggable, position: IPositionLeftTop}],
}>()

const root = useTemplateRef<HTMLElement>('root')

let draggable: Draggable = null

watch(() => props.isEditable, (value) => {
  draggable.disabled = !value
})

function plainDraggableLibOptions(): Record<string, unknown> {
  const handle = props.dragHandleId !== undefined
    ? document.getElementById(props.dragHandleId)
    : root.value!.querySelectorAll('.draggable-handle')[0]

  return {
    containment: document.querySelector('.builder-canvas'),
    autoScroll: true,

    // prevent css translate() animations for move
    // they don't seem to be throttled enough for leaderline to follow tightly
    leftTop: false,
    // synced with src/store/builder/index.ts:isEditable=true
    disabled: false,
    onDrag: handleDragged,
    onDragStart: handleDragStarted,
    onDragEnd: handleDragEnded,
    left: props.startX,
    top: props.startY,

    handle,
  }
}

onMounted(() => {
  console.debug('PlainDraggable.vue', 'mounted')
  draggable = new PlainDraggableLib(root.value, plainDraggableLibOptions())
  handleInitialized()
})

onUpdated(() => {
  draggable.setOptions(plainDraggableLibOptions())
})

onUnmounted(() => {
  emit('destroyed', {draggable})
  draggable?.remove()
})

function handleInitialized(): void {
  // `draggable` reference to reposition if changed externally like:
  // https://www.npmjs.com/package/plain-draggable#position
  emit('initialized', {draggable})
}

function handleDragged(position: IPositionLeftTop): void {
  emit('dragged', {draggable, position})
}

function handleDragStarted(position: IPositionLeftTop): void {
  emit('dragStarted', {draggable, position})
}

function handleDragEnded(position: IPositionLeftTop): void {
  emit('dragEnded', {draggable, position})
}
</script>
