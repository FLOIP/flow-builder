import {useTreesStore} from '@/store/trees/trees'
import {useAudioStore} from '@/store/trees/audio'
import {IClipboardState, useClipboardStore} from '@/store/clipboard'
import {IUndoRedoState, useUndoRedoStore} from './undoRedo'
import {IFlowsState, useFlowStore} from './flow'
import {IBuilderState, useBuilderStore} from './builder'
import {IValidationState, useValidationStore} from './validation'

export * from './flow/utils'

/** Shape of the former Vuex root state, as seen by block-type modules through `rootState`. */
export interface IRootState {
  builder: IBuilderState,
  flow: IFlowsState,
  validation: IValidationState,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  trees: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  audio: any,
  clipboard: IClipboardState,
  undoRedo: IUndoRedoState,
}

/** The Pinia stores that replace the Vuex modules, keyed by their former module names. */
export const store = {
  modules: {
    builder: useBuilderStore,
    flow: useFlowStore,
    validation: useValidationStore,
    trees: useTreesStore,
    audio: useAudioStore,
    clipboard: useClipboardStore,
    undoRedo: useUndoRedoStore,
  },
}

export {
  useBuilderStore,
  useFlowStore,
  useValidationStore,
  useTreesStore,
  useAudioStore,
  useClipboardStore,
  useUndoRedoStore,
}
export {useImportStore} from './flow/views/import'
export {useFlightsStore} from './common/flight-monitor'
export {useMultimediaUploadStore} from './trees/multimediaUpload'
export {useAppContextStore} from './app-context'
export {createStoreCompat} from './compat'
export type {StoreCompat} from './compat'

export default store
