import {IBlock, IContext, IFlow} from '@floip/flow-runner'
import {defineStore} from 'pinia'
import {actions as blockActions, getters as blockGetters, mutations as blockMutations} from './block'
import {actions as flowActions, getters as flowGetters, mutations as flowMutations, stateFactory} from './flow'
import {actions as resourceActions, getters as resourceGetters, mutations as resourceMutations} from './resource'

/** The container shape the store reads and persists: an `IContext` plus the builder's own flags. */
export type IFlowContainer = IContext & {isCreated: boolean, specification_version: string}

export interface IFlowsState {
  //Created is *not* the same as persisted. It does not guarantee the current state is saved to the server. Only that the currently active flow in the container was persisted - the persistFlow route was called with the container and the active flow uuid and the route response did not have an error status code
  isCreated: boolean,

  // to differentiate between the current flow and the last saved flow
  // useful for the undo/redo feature for eg.
  savedAt?: string | null,
  specification_version: string,
  container_uuid: string,
  flows: IFlow[],

  first_flow_id: string | null,
  // @note - for exciting future
  nested_flow_block_interaction_id_stack: string[],
  selectedBlocks: IBlock['uuid'][],
}

/**
 * `this` inside the flow store's getters and actions. Typed loosely because the store's own type
 * cannot be inferred while it is being defined.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FlowStoreContext = IFlowsState & {$state: IFlowsState} & Record<string, any>

export const getters = {
  ...flowGetters,
  ...blockGetters,
  ...resourceGetters,
}

export const mutations = {
  ...flowMutations,
  ...blockMutations,
  ...resourceMutations,
}

export const actions = {
  ...flowActions,
  ...blockActions,
  ...resourceActions,
}

/** Names of the former Vuex mutations; a call to one of these schedules an undo/redo snapshot. */
export const FLOW_MUTATION_NAMES: ReadonlySet<string> = new Set(Object.keys(mutations))

export const useFlowStore = defineStore('flow', {
  state: stateFactory,
  getters,
  actions: {
    ...mutations,
    ...actions,
  },
})

export type FlowStore = ReturnType<typeof useFlowStore>

export default useFlowStore
