import {defineStore} from 'pinia'

/**
 * App config (locale, permissions, constants, ...) that `configure` used to merge into the Vuex root state.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const useAppContextStore = defineStore('appContext', {state: (): Record<string, any> => ({})})
