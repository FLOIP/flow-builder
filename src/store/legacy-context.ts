/**
 * Vuex-style action context for the legacy JavaScript stores (trees, audio, flights), so their
 * action bodies run unchanged on Pinia. New code calls store actions directly instead.
 */
import {createStoreCompat} from '@/store/compat'

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface LegacyContext {
  state: any,
  getters: any,
  rootState: any,
  rootGetters: Record<string, any>,
  commit: (type: string, payload?: unknown, options?: {root?: boolean}) => void,
  dispatch: (type: string, payload?: unknown, options?: {root?: boolean}) => Promise<any>,
}

/** `namespaced: false` mirrors a module registered without a namespace: unknown names fall through to the root. */
export function legacyContext(store: any, {namespaced}: {namespaced: boolean}): LegacyContext {
  const compat = createStoreCompat()
  const isLocal = (name: string, options?: {root?: boolean}): boolean => options?.root !== true
    && !name.includes('/')
    && (namespaced || typeof store[name] === 'function' || typeof store[`${name}Raw`] === 'function')

  return {
    state: store.$state,
    getters: store,
    rootState: compat.state,
    rootGetters: compat.getters,
    commit: (name, payload, options) => {
      if (isLocal(name, options)) {
        (store[`${name}Raw`] ?? store[name])(payload)
        return
      }
      compat.commit(name, payload)
    },
    dispatch: (name, payload, options) => (isLocal(name, options)
      ? Promise.resolve(store[name](payload))
      : compat.dispatch(name, payload)),
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

