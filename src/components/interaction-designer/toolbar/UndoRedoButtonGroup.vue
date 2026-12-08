<template>
  <fieldset class="undo-redo-button-group btn-group" :disabled="isTreeSaving">
    <button
      v-tooltip.hover="undoTooltip"
      class="btn btn-sm btn-outline-primary"
      :disabled="!hasPreviousSnapshot"
      data-cy="undo--btn"
      @click.stop="handleUndo">
      <font-awesome-icon :icon="['fas', 'undo']" />
    </button>
    <button
      v-tooltip.hover="redoTooltip"
      class="btn btn-sm btn-outline-primary"
      :disabled="!hasFutureSnapshot"
      data-cy="redo--btn"
      @click.stop="handleRedo">
      <font-awesome-icon :icon="['fas', 'redo']" />
    </button>
  </fieldset>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {lang} from '@/lib/filters/lang'
import {BLOCK_RESET_CONNECTIONS} from '../block/Block.vue'
import {ISnapshot, useUndoRedoStore} from '@/store/undoRedo'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'

const undoRedo = useUndoRedoStore()
const flow = useFlowStore()
const trees = useTreesStore()
const router = useRouter()

const hasPreviousSnapshot = computed<boolean>(() => undoRedo.hasPreviousSnapshot)
const hasFutureSnapshot = computed<boolean>(() => undoRedo.hasFutureSnapshot)
const currentSnapshot = computed<ISnapshot>(() => undoRedo.currentSnapshot)
const isTreeSaving = computed<boolean>(() => trees.isTreeSaving)

// we need this check because if hasPreviousSnapshot/hasFutureSnapshot becomes false, the button gets disabled and the tooltip doesn't go away
const undoTooltip = computed<string>(() => (
  hasPreviousSnapshot.value ? lang.trans('flow-builder.undo') : ''
))
const redoTooltip = computed<string>(() => (
  hasFutureSnapshot.value ? lang.trans('flow-builder.redo') : ''
))

async function handleUndo(): Promise<void> {
  window.postMessage(BLOCK_RESET_CONNECTIONS, '*')
  undoRedo.undoAndUpdateState()
  await navigateToDeepLink()
}

async function handleRedo(): Promise<void> {
  window.postMessage(BLOCK_RESET_CONNECTIONS, '*')
  undoRedo.redoAndUpdateState()
  await navigateToDeepLink()
}

async function navigateToDeepLink(): Promise<void> {
  const {routeName, routeParams} = currentSnapshot.value as ISnapshot
  console.debug('navigating to', routeName, routeParams)

  if (routeName === null || routeName === undefined) {
    return
  }
  try {
    await router.push({
      name: routeName,
      params: {
        id: flow.activeFlow?.uuid || '',
        mode: 'edit',
        ...routeParams,
      },
    })
  } catch (err) {
    if ((err as Error).name !== 'NavigationDuplicated') {
      console.error(err)
    }
  }
}
</script>
