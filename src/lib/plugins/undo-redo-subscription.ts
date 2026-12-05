import {debounce} from 'lodash'
import {Pinia} from 'pinia'
import {FLOW_MUTATION_NAMES, useFlowStore} from '@/store/flow'
import {useUndoRedoStore} from '@/store/undoRedo'
import {onBlockTypeMutation} from '@/store/flow/block-types/registry'

export const UNDO_REDO_SNAPSHOT_DEBOUNCE_MS = 100

const subscribed = new WeakSet<object>()

/**
 * Takes an undo/redo snapshot after flow changes, debounced so a cascade of updates is one step.
 * Like the Vuex plugin it replaces, only former mutations count, not direct state writes in actions.
 * Idempotent per Pinia instance.
 */
export function subscribeUndoRedo(pinia?: Pinia): void {
  const flow = useFlowStore(pinia)
  if (subscribed.has(flow)) {
    return
  }
  subscribed.add(flow)

  const undoRedo = useUndoRedoStore(pinia)
  const handleStateChangeDebounced = debounce(() => {
    undoRedo.handleStateChange()
  }, UNDO_REDO_SNAPSHOT_DEBOUNCE_MS)

  flow.$onAction(({name, after}) => {
    if (name !== 'flow_resetFlowState' && FLOW_MUTATION_NAMES.has(name)) {
      after(() => handleStateChangeDebounced())
    }
  }, true)
  onBlockTypeMutation(() => handleStateChangeDebounced())
}
