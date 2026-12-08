import {defineStore} from 'pinia'
import {IFlowsState} from '@/store/flow'
import {cloneRaw} from '@/utils/clone'
import {difference, union} from 'lodash'
import {useFlowStore} from '@/store/flow'
import {useBuilderStore} from '@/store/builder'
import {getDeepLink} from '@/store/undoRedo/deeplink'
import {getChangedKeys} from './getChangedKeys'

const MAX_HISTORY_LENGTH = 100

export interface ISnapshotModules {
  flows: IFlowsState,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RouteParams = Record<string, any>

export interface ISnapshot {
  modules: ISnapshotModules,
  routeName: string | null,
  routeParams: RouteParams | null,
  timestamp: number,
}

export interface IUndoRedoState {
  snapshots: ISnapshot[],
  position: number,
}

function pack({modules, routeName, routeParams}: Omit<ISnapshot, 'timestamp'>): ISnapshot {
  return {
    modules: cloneRaw(modules),
    routeName,
    routeParams,
    timestamp: new Date().getTime(),
  }
}

function unpack(snapshot: ISnapshot): ISnapshotModules {
  return cloneRaw(snapshot?.modules ?? {} as ISnapshotModules)
}

function getChangedModulesKeys(snapshotA: ISnapshot, snapshotB: ISnapshot): string[] {
  const modulesA = unpack(snapshotA)
  const modulesB = unpack(snapshotB)

  return getChangedKeys(modulesA, modulesB)
}

function shouldAlwaysTriggerSnapshot(changedKeys: string[]): boolean {
  return changedKeys.some((key) => (
    /^flows.flows.\d+.blocks.\d+.exits.\d+.destination_block$/.test(key)
  ))
}

export const stateFactory = (): IUndoRedoState => ({
  snapshots: [],
  position: -1,
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UndoRedoStoreContext = IUndoRedoState & {$state: IUndoRedoState} & Record<string, any>

export const getters = {
  currentSnapshot(state: IUndoRedoState): ISnapshot {
    return state.snapshots[state.position]
  },
  previousSnapshot(state: IUndoRedoState): ISnapshot | null {
    return state.snapshots[state.position - 1] ?? null
  },
  futureSnapshot(state: IUndoRedoState): ISnapshot | null {
    return state.snapshots[state.position + 1] ?? null
  },
  hasCurrentSnapshot(this: UndoRedoStoreContext): boolean {
    return Boolean(this.currentSnapshot)
  },
  hasPreviousSnapshot(this: UndoRedoStoreContext): boolean {
    return Boolean(this.previousSnapshot)
  },
  hasFutureSnapshot(this: UndoRedoStoreContext): boolean {
    return Boolean(this.futureSnapshot)
  },
  previouslyChangedKeys(this: UndoRedoStoreContext): string[] {
    return getChangedModulesKeys(
      this.previousSnapshot as ISnapshot,
      this.currentSnapshot as ISnapshot,
    )
  },
}

export const mutations = {
  addSnapshot(this: UndoRedoStoreContext, snapshot: ISnapshot) {
    this.snapshots = [
      ...this.snapshots.slice(0, this.position + 1),
      snapshot,
    ]
      .slice(-MAX_HISTORY_LENGTH)

    this.position = this.snapshots.length - 1
  },
  patchSnapshot(this: UndoRedoStoreContext, snapshot: ISnapshot) {
    this.snapshots[this.position] = snapshot
  },
  resetSnapshots(this: UndoRedoStoreContext, snapshot: ISnapshot) {
    this.snapshots = [snapshot]
    this.position = 0
  },
  undo(this: UndoRedoStoreContext) {
    if (this.position > 0) {
      this.position -= 1
    } else {
      console.warn('Cannot undo, we have already reached the beginning of the history')
    }
  },
  redo(this: UndoRedoStoreContext) {
    if (this.position < this.snapshots.length - 1) {
      this.position += 1
    } else {
      console.warn('Cannot redo, we have already reached the end of the history')
    }
  },
}

export const actions = {
  async handleStateChange(this: UndoRedoStoreContext) {
    const flowState = useFlowStore().$state
    const currentModules: ISnapshotModules = cloneRaw({flows: this.currentSnapshot?.modules.flows ?? {}})
    const newModules: ISnapshotModules = cloneRaw({flows: flowState})
    const changedKeys = getChangedKeys(currentModules, newModules)

    if (changedKeys.length === 0) {
      return
    }

    let {routeName, routeParams} = getDeepLink({
      changedKeys,
      flows: flowState,
    })

    let isNewSnapshotFromPersistenceAction = false
    if (!(this.hasCurrentSnapshot as boolean)) {
      // If we don't have a current snapshot yet, we consider the new snapshot as from a persistence action
      isNewSnapshotFromPersistenceAction = true
    }
    const currentSavedAt = this.currentSnapshot?.modules.flows?.savedAt

    const newSavedAt = newModules.flows?.savedAt
    if (currentSavedAt !== newSavedAt && currentSavedAt !== undefined && newSavedAt !== undefined) {
      isNewSnapshotFromPersistenceAction = true
    }

    // if the action was from a persistence action, we don't want to change the route
    if (isNewSnapshotFromPersistenceAction) {
      routeName = this.currentSnapshot?.routeName ?? 'flow-canvas'
      routeParams = this.currentSnapshot?.routeParams ?? {}
    } else {
      routeName = routeName ?? 'flow-canvas'
      routeParams = {
        component: useBuilderStore().activeMainComponent!,
        ...routeParams,
      }
    }

    // format the snapshot
    const newSnapshot = pack({
      modules: newModules,
      routeName,
      routeParams,
    })

    // ####### force patch ##############
    if (isNewSnapshotFromPersistenceAction) {
      if (this.hasCurrentSnapshot as boolean) {
        this.patchSnapshot(newSnapshot)
      } else {
        // We cannot patch non-existing snapshots
        this.addSnapshot(newSnapshot)
      }
      return
    }

    // ######## choose between `patch` and `add` ############
    if (this.hasFutureSnapshot as boolean) {
      this.addSnapshot(newSnapshot)
      return
    }

    // We group changes by comparing sets of changed keys, and either
    // add a new snapshot or patch the current ones
    const previouslyChangedKeys = this.previouslyChangedKeys as string[]
    const differentKeys = union(
      difference(changedKeys, previouslyChangedKeys),
      difference(previouslyChangedKeys, changedKeys),
    )

    if (differentKeys.length > 0) {
      this.addSnapshot(newSnapshot)
      return
    }

    if (shouldAlwaysTriggerSnapshot(changedKeys)) {
      this.addSnapshot(newSnapshot)
      return
    }

    this.patchSnapshot(newSnapshot)
  },

  /**
   * Undo user's command
   */
  async undoAndUpdateState(this: UndoRedoStoreContext): Promise<void> {
    // eslint-disable-next-line
    if (!this.hasPreviousSnapshot) {
      console.warn('Cannot undo, the action history is empty or we have already reached the beginning of it')
      return
    }

    this.undo()
    const modules = unpack(this.currentSnapshot as ISnapshot)

    useFlowStore().flow_resetFlowState(modules.flows)
  },

  /**
   * Redo user's command
   */
  async redoAndUpdateState(this: UndoRedoStoreContext): Promise<void> {
    // eslint-disable-next-line
    if (!this.hasFutureSnapshot as boolean) {
      console.warn('Cannot redo, the action history is empty or we have already reached the end of it')
      return
    }

    this.redo()
    const modules = unpack(this.currentSnapshot as ISnapshot)

    useFlowStore().flow_resetFlowState(modules.flows)
  },
}

export const useUndoRedoStore = defineStore('undoRedo', {
  state: stateFactory,
  getters,
  actions: {
    ...mutations,
    ...actions,
  },
})

export type UndoRedoStore = ReturnType<typeof useUndoRedoStore>

export default useUndoRedoStore
