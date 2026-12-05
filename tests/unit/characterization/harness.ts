/**
 * Store-neutral test harness: characterization specs talk to the stores only through
 * Vuex-style names (`commit('flow/flow_addBlock')`, `getters['flow/activeFlow']`), so the
 * same spec bodies run against the Vuex 3 modules and against their Pinia replacements.
 */
import Vue from 'vue'
import Vuex from 'vuex'
import {cloneDeep} from 'lodash'
import axios, {AxiosAdapter} from 'axios'
import {store as storeOptions} from '@/store'
import {VuexUndoRedoPlugin} from '@/lib/plugins/vuex-undo-redo-plugin'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'
import appConfig from '@/app.config.json'
import builderConfig from '@/builder.config.json'
import * as blockTypeStores from '@/store/flow/block-types'
import ImportStore from '@/store/flow/views/import'

Vue.use(Vuex)

export interface Harness {
  state: any,
  getters: Record<string, any>,
  commit: (type: string, payload?: unknown) => void,
  dispatch: (type: string, payload?: unknown) => Promise<any>,
  installBlockType: (type: string, module: any) => void,
}

export const BUILT_IN_BLOCK_STORES: Record<string, any> = {
  'Core.Case': blockTypeStores.Core_CaseBlockStore,
  'Core.Log': blockTypeStores.Core_LogBlockStore,
  'Core.Output': blockTypeStores.Core_OutputBlockStore,
  'Core.RunFlow': blockTypeStores.Core_RunFlowBlockStore,
  'Core.SetContactProperty': blockTypeStores.Core_SetContactPropertyBlockStore,
  'Core.SetGroupMembership': blockTypeStores.Core_SetGroupMembershipBlockStore,
  'MobilePrimitives.Message': blockTypeStores.MobilePrimitives_MessageBlockStore,
  'MobilePrimitives.SelectOneResponse': blockTypeStores.MobilePrimitives_SelectOneResponseBlockStore,
  'MobilePrimitives.SelectManyResponse': blockTypeStores.MobilePrimitives_SelectManyResponseBlockStore,
  'MobilePrimitives.NumericResponse': blockTypeStores.MobilePrimitives_NumericResponseBlockStore,
  'MobilePrimitives.OpenResponse': blockTypeStores.MobilePrimitives_OpenResponseBlockStore,
  'SmartDevices.LocationResponse': blockTypeStores.SmartDevices_LocationResponseBlockStore,
  'SmartDevices.PhotoResponse': blockTypeStores.SmartDevices_PhotoResponseBlockStore,
}

export function createHarness(): Harness {
  const store = new Vuex.Store({...cloneDeep(storeOptions), plugins: [VuexUndoRedoPlugin]} as any)
  store.commit('configure', {appConfig: cloneDeep(appConfig), builderConfig: cloneDeep(builderConfig)})

  const installBlockType = (type: string, module: any): void => {
    createDefaultBlockTypeInstallerFor(type, module)({$store: store} as any)
  }
  Object.entries(BUILT_IN_BLOCK_STORES).forEach(([type, module]) => installBlockType(type, module))
  // ImportFlow.vue registers the import module the same way when it is created.
  store.registerModule(['flow', 'import'], cloneDeep(ImportStore))

  return {
    state: store.state,
    getters: store.getters,
    commit: (type, payload) => store.commit(type, payload),
    dispatch: (type, payload) => store.dispatch(type, payload),
    installBlockType,
  }
}

export interface RecordedRequest {
  method: string,
  url: string,
  data: any,
}

/** Replaces axios' transport; `respond` returns `[status, body]`. */
export function fakeHttp(respond: (request: RecordedRequest) => [number, unknown]): RecordedRequest[] {
  const requests: RecordedRequest[] = []
  const adapter: AxiosAdapter = async (config) => {
    const request = {
      method: String(config.method),
      url: String(config.url),
      data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
    }
    requests.push(request)
    const [status, data] = respond(request)
    const response = {data, status, statusText: String(status), headers: {}, config, request: {}}
    if (status >= 400) {
      const error: any = new Error(`Request failed with status code ${status}`)
      error.response = response
      throw error
    }
    return response as any
  }
  axios.defaults.adapter = adapter
  return requests
}

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Snapshot debounce in the undo/redo subscriber is 100 ms. */
export const waitForUndoSnapshot = (): Promise<void> => wait(150)

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

/** Replaces generated uuids with stable placeholders, numbered by first appearance. */
export function normalizeUuids<T>(value: T): T {
  const seen = new Map<string, string>()
  const json = JSON.stringify(value, (_key, v) => (v === undefined ? '__undefined__' : v))
  return JSON.parse(json.replace(UUID, (uuid) => {
    if (!seen.has(uuid)) {
      seen.set(uuid, `uuid-${seen.size + 1}`)
    }
    return seen.get(uuid)!
  }))
}

/** Creates a flow with one language and the given modes, and makes it active. */
export async function createActiveFlow(
  h: Harness,
  {modes = ['SMS', 'IVR'], languages = [{id: 'eng', label: 'English', iso_639_3: 'eng'}]}: {modes?: string[], languages?: any[]} = {},
): Promise<any> {
  const flow = await h.dispatch('flow/flow_addBlankFlow')
  h.commit('flow/flow_setSupportedMode', {flowId: flow.uuid, value: modes})
  h.commit('flow/flow_setLanguages', {flowId: flow.uuid, value: languages})
  return h.getters['flow/activeFlow']
}
