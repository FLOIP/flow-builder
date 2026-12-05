<template>
  <div
    v-if="activeFlow"
    class="builder-canvas no-select"
    data-cy="builder-canvas--page"
    :style="{ minWidth: `${canvasWidth}px` , minHeight: `${canvasHeight}px` }">
    <block
      v-for="block in activeFlow.blocks"
      :key="block.uuid"
      :block="block"
      :x="block.ui_metadata!.canvas_coordinates!.x"
      :y="block.ui_metadata!.canvas_coordinates!.y" />
  </div>
</template>

<script setup lang="ts">
import {computed, ComponentPublicInstance, getCurrentInstance, watch} from 'vue'
import {debounce, maxBy} from 'lodash'
import {useFlowStore} from '@/store/flow'
import {useBuilderStore} from '@/store/builder'

const MARGIN_HEIGHT_CORRECTION_PX = -10

//ideal value: the xDelta when we compute xPosition from existing active block
const MARGIN_WIDTH_CORRECTION_PX = 120

const DEBOUNCE_SCROLL_TIMER_MS = 300

const props = withDefaults(defineProps<{widthAdjustment?: number}>(), {widthAdjustment: 0})

const flow = useFlowStore()
const builder = useBuilderStore()
const instance = getCurrentInstance()

const activeFlow = computed(() => flow.activeFlow!)

// Refs named `block/<uuid>` (array, from v-for); each exposes the Block's `draggable` ref.
function blockRefFor(uuid?: string): ComponentPublicInstance[] | undefined {
  return instance?.proxy?.$refs[`block/${uuid}`] as ComponentPublicInstance[] | undefined
}

const blockAtTheLowestPosition = computed((): any => maxBy(activeFlow.value.blocks, 'ui_metadata.canvas_coordinates.y'))

const blockAtTheFurthestRightPosition = computed((): any => maxBy(activeFlow.value.blocks, 'ui_metadata.canvas_coordinates.x'))

const blockHeight = computed((): number => {
  const blockElementRef = blockRefFor(blockAtTheLowestPosition.value?.uuid)
  if (!blockElementRef) {
    console.debug(
      'Interaction Designer',
      'Unable to find DOM element corresponding to lowest block id: ',
      `block/${blockAtTheLowestPosition.value?.uuid}`,
    )
    // for UI scroll purpose
    const temporaryDummyHeight = 84
    return temporaryDummyHeight
  }
  return ((blockElementRef[0].$refs.draggable as ComponentPublicInstance).$el as HTMLElement).offsetHeight
})

const blockWidth = computed((): number => {
  const blockElementRef = blockRefFor(blockAtTheFurthestRightPosition.value?.uuid)

  if (!blockElementRef) {
    console.debug(
      'Interaction Designer',
      'Unable to find DOM element corresponding to furthest right block id: ',
      `block/${blockAtTheFurthestRightPosition.value?.uuid}`,
    )
    // for UI scroll purpose
    const temporaryDummyWidth = 110
    return temporaryDummyWidth
  }

  return ((blockElementRef[0].$refs.draggable as ComponentPublicInstance).$el as HTMLElement).offsetWidth
})

const windowHeight = computed((): number => window.screen.availHeight)

const windowWidth = computed((): number => window.screen.availWidth)

const visibleBlockEditorWidth = computed((): number => {
  const blockEditorWidth = 365
  return builder.isBlockEditorOpen ? blockEditorWidth : 0
})

const canvasHeight = computed((): number => {
  if (activeFlow.value.blocks.length === 0) {
    return windowHeight.value
  }

  if (!blockAtTheLowestPosition.value) {
    console.debug('Interaction Designer', 'Unable to find block at the lowest position')
    return windowHeight.value
  }

  const yPosition: number = blockAtTheLowestPosition.value.ui_metadata.canvas_coordinates.y
  const scrollHeight = yPosition + MARGIN_HEIGHT_CORRECTION_PX

  if (scrollHeight < windowHeight.value) {
    return windowHeight.value
  }

  return scrollHeight
})

const canvasWidth = computed((): number => {
  if (activeFlow.value.blocks.length === 0) {
    return windowWidth.value - props.widthAdjustment
  }

  if (!blockAtTheFurthestRightPosition.value) {
    console.debug('Interaction Designer', 'Unable to find block at the furthest right position')
    return windowWidth.value - props.widthAdjustment
  }

  const xPosition: number = blockAtTheFurthestRightPosition.value.ui_metadata.canvas_coordinates.x
  const scrollWidth = xPosition + blockWidth.value + MARGIN_WIDTH_CORRECTION_PX + visibleBlockEditorWidth.value

  if (scrollWidth < windowWidth.value) {
    return windowWidth.value - props.widthAdjustment
  }

  return scrollWidth - props.widthAdjustment
})

const debounceVerticalScroll = debounce(() => {
  window.scrollTo({
    top: canvasHeight.value,
  })
}, DEBOUNCE_SCROLL_TIMER_MS)

const debounceHorizontalScroll = debounce(() => {
  window.scrollTo({
    left: canvasWidth.value,
  })
}, DEBOUNCE_SCROLL_TIMER_MS)

watch(canvasHeight, (newValue) => {
  console.debug('canvas height changed to', newValue)
  debounceVerticalScroll()
})

watch(canvasWidth, (newValue) => {
  console.debug('canvas width changed to', newValue)
  debounceHorizontalScroll()
})
</script>

<style scoped lang="scss">
@import "../../scss/custom_variables";
.no-select * {
  -webkit-touch-callout: none; /* iOS Safari */
  -webkit-user-select: none; /* Safari */
  -khtml-user-select: none; /* Konqueror HTML */
  -moz-user-select: none; /* Old versions of Firefox */
  -ms-user-select: none; /* Internet Explorer/Edge */
  user-select: none; /* Non-prefixed version, currently supported by Chrome, Opera and Firefox */
}

.builder-canvas {
  /*standard proportion min-width and min-height here so that initial render on slower machines*/
  min-width: 1024px;
  min-height: 768px;
  background: $neutral-40;
}
</style>
