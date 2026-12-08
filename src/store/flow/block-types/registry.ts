/**
 * Block-type stores keep their Vuex module shape (`{getters, mutations, actions}` taking a Vuex-style
 * context) so hosts can keep cloning and overriding them. This registry runs them on top of Pinia.
 */
import {markRaw, shallowReactive} from 'vue'
import {createStoreCompat, StoreCompat} from '@/store/compat'

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface BlockTypeContext {
  state: Record<string, never>,
  getters: Record<string, any>,
  rootState: any,
  rootGetters: Record<string, any>,
  commit: (type: string, payload?: unknown, options?: {root?: boolean}) => void,
  dispatch: (type: string, payload?: unknown, options?: {root?: boolean}) => Promise<any>,
}

export interface BlockTypeModule {
  namespaced?: boolean,
  state?: unknown,
  getters?: Record<string, (state: any, getters: any, rootState: any, rootGetters: any) => any>,
  mutations?: Record<string, (state: any, payload?: any) => void>,
  actions?: Record<string, (context: BlockTypeContext, payload?: any) => any>,
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const modules = shallowReactive(new Map<string, BlockTypeModule>())
const mutationListeners = new Set<(type: string) => void>()

export function hasBlockType(type: string): boolean {
  return modules.has(type)
}

/** Registers the module for `type` unless one is registered already, as Vuex `hasModule || registerModule` did. */
export function registerBlockType(type: string, module: BlockTypeModule): void {
  if (!modules.has(type)) {
    modules.set(type, markRaw(module))
  }
}

export function unregisterBlockType(type: string): void {
  modules.delete(type)
}

/** Forgets every registered block type and mutation listener; for tests. */
export function resetBlockTypeRegistry(): void {
  modules.clear()
  mutationListeners.clear()
}

export function registeredBlockTypes(): string[] {
  return [...modules.keys()]
}

/** Called with `flow/<type>/<mutation>` after a block-type mutation runs; the undo/redo subscriber listens here. */
export function onBlockTypeMutation(listener: (type: string) => void): () => void {
  mutationListeners.add(listener)
  return () => mutationListeners.delete(listener)
}

function requireModule(type: string): BlockTypeModule {
  const module = modules.get(type)
  if (module === undefined) {
    throw new Error(`[flow-builder] block type "${type}" is not installed`)
  }
  return module
}

function createContext(type: string, compat: StoreCompat): BlockTypeContext {
  const state = {} as Record<string, never>
  const context: BlockTypeContext = {
    state,
    getters: new Proxy({}, {
      get: (_target, name) => blockTypeGetter(type, String(name), compat),
    }),
    get rootState() {
      return compat.state
    },
    rootGetters: compat.getters,
    commit: (name, payload, options) => (options?.root
      ? compat.commit(name, payload)
      : commitBlockTypeMutation(type, name, payload)),
    dispatch: (name, payload, options) => (options?.root
      ? compat.dispatch(name, payload)
      : dispatchBlockTypeAction(type, name, payload)),
  }
  return context
}

export function blockTypeGetter(type: string, name: string, compat: StoreCompat = createStoreCompat()): unknown {
  const getter = requireModule(type).getters?.[name]
  if (getter === undefined) {
    return undefined
  }
  const context = createContext(type, compat)
  return getter(context.state, context.getters, compat.state, compat.getters)
}

export function commitBlockTypeMutation(type: string, name: string, payload?: unknown): void {
  const mutation = requireModule(type).mutations?.[name]
  if (mutation === undefined) {
    console.error(`[flow-builder] unknown mutation type: flow/${type}/${name}`)
    return
  }
  mutation({}, payload)
  mutationListeners.forEach((listener) => listener(`flow/${type}/${name}`))
}

/** Runs a block-type action and always returns a promise, as Vuex `dispatch` did. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function dispatchBlockTypeAction(type: string, name: string, payload?: unknown): Promise<any> {
  const action = requireModule(type).actions?.[name]
  if (action === undefined) {
    console.error(`[flow-builder] unknown action type: flow/${type}/${name}`)
    return Promise.resolve(undefined)
  }
  // A synchronous throw propagates synchronously, as it did through Vuex.
  return Promise.resolve(action(createContext(type, createStoreCompat()), payload))
}

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
/** Vuex-compatible names for the block-type module types, so existing module files keep their annotations. */
export type ActionContext<_S = unknown, _R = unknown> = BlockTypeContext
export type ActionTree<_S = unknown, _R = unknown> = Record<string, (context: BlockTypeContext, payload?: any) => any>
export type GetterTree<_S = unknown, _R = unknown> = Record<string, (state: any, getters: any, rootState: any, rootGetters: any) => any>
export type MutationTree<_S = unknown> = Record<string, (state: any, payload?: any) => void>
export type Module<_S = unknown, _R = unknown> = BlockTypeModule
/* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
