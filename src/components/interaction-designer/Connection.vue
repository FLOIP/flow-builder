<template>
  <span
    class="connection"
    :reposition-hook="repositionHook" />
</template>

<script lang="ts">
export const colorStates = {
  ON_HOVER: '#A31E65',
  CONNECTING: '#10661E',
  // For states: Disconnected, Connected, Extremity element in focus
  DEFAULT: '#707070',
}
</script>

<script setup lang="ts">
/* eslint-disable @typescript-eslint/explicit-module-boundary-types,@typescript-eslint/strict-boolean-expressions */
import {computed, nextTick, onBeforeUnmount, onMounted} from 'vue'
import LeaderLine from 'leader-line'
import {set} from 'lodash'
import {IBlock, IBlockExit} from '@floip/flow-runner'
import {IConnectionContext, useBuilderStore} from '@/store/builder'
import {BLOCK_RESET_CONNECTIONS} from './block/Block.vue'

interface ILeaderLineOptions {
  color: string,
  endPlugColor?: string,
  endPlugSize: number,
  endSocket: string,
  gradient?: true,
  outline?: boolean,
  outlineColor?: string,
  path: string,
  size: number,
  startPlug: string,
  startPlugColor?: string,
  startSocket: string,
}

const props = withDefaults(defineProps<{
  exit: IBlockExit,
  repaintCacheKeyGenerator: Function,
  source?: IBlock | null,
  target?: IBlock | null,
  position?: { x: number, y: number } | null,
  color?: string,
}>(), {
  source: undefined,
  target: undefined,
  position: undefined,
  color: undefined,
})

const emit = defineEmits<{
  lineMouseIn: [],
  lineMouseOut: [],
  lineMouseClickedIn: [],
  lineMouseClickedOut: [],
}>()

const builder = useBuilderStore()

// The leader-line library has no types yet; kept out of reactivity on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let line: any = undefined
let isPermanentlyActive = false

const hasDestination = computed((): boolean => props.exit.destination_block != null)

/**
 * these options come from the Leader-line doc: https://anseki.github.io/leader-line/#options
 */
const options = computed((): ILeaderLineOptions => ({
  startPlug: 'square',
  color: props.color!,
  startSocket: 'bottom',
  endSocket: 'top',
  size: 4,
  path: 'grid',
  endPlugSize: 1,
}))

const onHoverOptions = computed((): Partial<ILeaderLineOptions> => ({
  color: colorStates.ON_HOVER,
}))

const connectionContext = computed((): IConnectionContext => ({
  sourceId: props.source?.uuid ?? '',
  targetId: props.target?.uuid ?? '',
  exitId: props.exit?.uuid ?? '',
}))

const sourceElementId = computed(() => `exit/${props.exit.uuid}`)

const targetElementId = computed(() => {
  const {exit} = props
  return exit.destination_block
    ? `block/${exit.destination_block}/handle`
    : `exit/${exit.uuid}/pseudo-block-handle`
})

// todo: externalize as `positionCacheKey` + deprecate `position` prop
//       but rather include that in `positionCacheKey`'s domain definition
const repositionHook = computed((): string | null => {
  if (!props.repaintCacheKeyGenerator) {
    return null
  }

  // @note - intentional side-effect; todo: move this into the store responding to data changes
  void nextTick(() => {
    reposition()
  })

  // generate drafts while 'between exits' or 'source/destination unknown'
  const source = props.source || {
    ...set({}, 'ui_metadata.canvas_coordinates.x', props.position?.x),
    ...set({}, 'ui_metadata.canvas_coordinates.y', props.position?.y),
  }

  const target = props.target || {
    ...set({}, 'ui_metadata.canvas_coordinates.x', props.position?.x),
    ...set({}, 'ui_metadata.canvas_coordinates.y', props.position?.y),
  }

  return props.repaintCacheKeyGenerator(source, target)
    .join('\n')
})

onMounted(() => {
  const blockPaddingOffset = {x: '50%', y: -7}
  const start = document.getElementById(sourceElementId.value)
  const end = props.position
    ? document.getElementById(targetElementId.value)
    : LeaderLine.pointAnchor(document.getElementById(targetElementId.value), blockPaddingOffset)

  line = new LeaderLine(start, end, options.value)

  // The only way to identify current line so far: https://github.com/anseki/leader-line/issues/185
  const connectionElement: Element | null = document.querySelector('body>.leader-line:last-of-type')

  if (connectionElement !== null) {
    connectionElement.addEventListener('click', clickHandler, false)
    document.addEventListener('click', (event) => clickAwayHandler(connectionElement, event), false)
    connectionElement.addEventListener('mouseover', mouseOverHandler, false)
    connectionElement.addEventListener('mouseout', mouseOutHandler, false)
  }

  window.addEventListener('message', message => {
    if (message.data === BLOCK_RESET_CONNECTIONS) {
      resetActiveConnection()
    }
  })
})

onBeforeUnmount(() => {
  line.remove()
})

function reposition(): void {
  if (!line) {
    return
  }

  const position = line.position()

  console.debug('connection', 'repositioning', {
    sourceId: props.source?.uuid,
    targetId: props.target?.uuid,
    position,
    y: line.top,
    x: line.left,
  })
}

function mouseOverHandler(): void {
  // Do not handle anything if we don't have the destination yet
  if (!hasDestination.value) {
    return
  }

  line.setOptions(onHoverOptions.value)
  builder.activateConnection({connectionContext: connectionContext.value})
  emit('lineMouseIn')
}

function mouseOutHandler(): void {
  // Do not handle anything if we don't have the destination yet
  if (!hasDestination.value) {
    return
  }

  if (!isPermanentlyActive) {
    line.setOptions(options.value)
    builder.deactivateConnection({connectionContext: connectionContext.value})
  }
  emit('lineMouseOut')
}

function clickHandler(): void {
  isPermanentlyActive = true
  builder.activateConnection({connectionContext: connectionContext.value})
  builder.activateBlock({blockId: null})
  emit('lineMouseIn')
  emit('lineMouseClickedIn')
}

function clickAwayHandler(connectionElement: Element, event: Event): void {
  // Do not listen if the connection was not fully set
  // TODO: remove the document listener in case of performance issue on multiple blocks
  try {
    if (!line?.end) {
      return
    }
  } catch (e) {
    return
  }

  const isClickInside = connectionElement.contains(event.target as Element)

  if (!isClickInside) {
    resetActiveConnection()
  }
  emit('lineMouseOut')
}

function resetActiveConnection(): void {
  isPermanentlyActive = false

  try {
    line.setOptions(options.value)
  } catch (e) {
    // Suppressed: a runtime error surfaces here via vue-multiselect and does not affect the functionality.
  }

  builder.deactivateConnection({connectionContext: connectionContext.value})
  emit('lineMouseClickedOut')
}
</script>

<style lang="scss">
svg.leader-line {
  cursor: pointer;
}

// Considering the parent svg.leader-line has `pointer-events: none;`,
// this is important to listen SVG mouse events on shape only
svg.leader-line * {
  pointer-events: auto !important;
}
</style>
