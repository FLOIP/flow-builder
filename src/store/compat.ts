/**
 * Vuex-style access (`getters['flow/activeFlow']`, `dispatch('flow/flow_add', payload)`) over the Pinia
 * stores. Block-type modules run through it, and hosts can use it while moving off Vuex.
 * Former mutations that collided with an action of the same name are reached as `<name>Raw`.
 */
import {useFlowStore} from '@/store/flow'
import {useBuilderStore} from '@/store/builder'
import {useValidationStore} from '@/store/validation'
import {useUndoRedoStore} from '@/store/undoRedo'
import {useClipboardStore} from '@/store/clipboard'
import {useTreesStore} from '@/store/trees/trees'
import {useAudioStore} from '@/store/trees/audio'
import {useFlightsStore} from '@/store/common/flight-monitor'
import {useMultimediaUploadStore} from '@/store/trees/multimediaUpload'
import {useAppContextStore} from '@/store/app-context'
import {useImportStore} from '@/store/flow/views/import'
import {blockTypeGetter, commitBlockTypeMutation, dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface StoreCompat {
  state: any,
  getters: Record<string, any>,
  commit: (type: string, payload?: unknown) => void,
  dispatch: (type: string, payload?: unknown) => Promise<any>,
}

// Built on first use: this module sits in an import cycle with the stores, so a top-level map
// could capture `useFlowStore` and friends before they are initialised.
const namespacedStores = (): Record<string, () => any> => ({
  flow: useFlowStore,
  builder: useBuilderStore,
  validation: useValidationStore,
  undoRedo: useUndoRedoStore,
  clipboard: useClipboardStore,
  flights: useFlightsStore,
  multimediaUpload: useMultimediaUploadStore,
})

/** Modules that were registered without a namespace, so their members sat at the Vuex root. */
const rootStores = (): (() => any)[] => [useTreesStore, useAudioStore]

const moduleState = (): Record<string, () => any> => ({
  ...namespacedStores(),
  trees: useTreesStore,
  audio: useAudioStore,
})

type Target = {kind: 'store', store: any, name: string} | {kind: 'blockType', type: string, name: string}

function resolve(path: string): Target | undefined {
  const parts = path.split('/')
  if (parts.length === 3 && parts[0] === 'flow' && parts[1] === 'import') {
    return {kind: 'store', store: useImportStore(), name: parts[2]}
  }
  if (parts.length === 3 && parts[0] === 'flow') {
    return {kind: 'blockType', type: parts[1], name: parts[2]}
  }
  const useStore = namespacedStores()[parts[0]]
  if (parts.length === 2 && useStore !== undefined) {
    return {kind: 'store', store: useStore(), name: parts[1]}
  }
  if (parts.length === 1) {
    const store = rootStores().map((useStore) => useStore()).find((candidate) => path in candidate)
    return store === undefined ? undefined : {kind: 'store', store, name: path}
  }
  return undefined
}

export function createStoreCompat(): StoreCompat {
  const state = new Proxy({}, {
    get: (_target, key) => {
      if (key === 'flow') {
        // Vuex nested the flow/import module's state under the flow module's state.
        return new Proxy(useFlowStore().$state, {
          get: (flowState, flowKey) => (flowKey === 'import' ? useImportStore().$state : Reflect.get(flowState, flowKey)),
        })
      }
      const useStore = moduleState()[String(key)]
      return useStore === undefined ? useAppContextStore().$state[String(key)] : useStore().$state
    },
  })

  const getters = new Proxy({}, {
    get: (_target, path) => {
      const target = resolve(String(path))
      if (target === undefined) {
        return undefined
      }
      return target.kind === 'blockType'
        ? blockTypeGetter(target.type, target.name)
        : target.store[target.name]
    },
  })

  const commit = (path: string, payload?: unknown): void => {
    const target = resolve(path)
    if (target === undefined) {
      console.error(`[flow-builder] unknown mutation type: ${path}`)
      return
    }
    if (target.kind === 'blockType') {
      commitBlockTypeMutation(target.type, target.name, payload)
      return
    }
    const mutation = target.store[`${target.name}Raw`] ?? target.store[target.name]
    mutation(payload)
  }

  const dispatch = (path: string, payload?: unknown): Promise<any> => {
    const target = resolve(path)
    if (target === undefined) {
      console.error(`[flow-builder] unknown action type: ${path}`)
      return Promise.resolve(undefined)
    }
    if (target.kind === 'blockType') {
      return dispatchBlockTypeAction(target.type, target.name, payload)
    }
    return Promise.resolve(target.store[target.name](payload))
  }

  return {state, getters, commit, dispatch}
}
/* eslint-enable @typescript-eslint/no-explicit-any */
