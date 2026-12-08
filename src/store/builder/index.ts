import {filter, flatMap, isEqual, keyBy, map, mapValues, unionWith, reject} from 'lodash'
import {toRaw} from 'vue'
import {defineStore} from 'pinia'
import {IBlock, IBlockExit, IBlockUIMetadataCanvasCoordinates, IContext, ValidationException} from '@floip/flow-runner'
import {IDeepBlockExitIdWithinFlow} from '@/store/flow/block'
import {routeFrom} from '@/lib/mixins/Routes'
import InProgressAction from '@/components/notification/InProgressAction.vue'
import Lang from '@/lib/filters/lang'
import {useNotifier} from '@/lib/notifications'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'
import {BlockTypeModule, registerBlockType} from '@/store/flow/block-types/registry'

// The "Saving" text flashes too quickly w/o actual backend interaction
export const SAVING_ANIMATION_DURATION = 1000

// todo migrate these to flight-monitor
export enum OperationKind {
  CONNECTION_CREATE = 'CONNECTION_CREATE',
  // todo: we can now skip updating vuex on-the-fly and rather await a drop
  BLOCK_RELOCATE = 'BLOCK_RELOCATE',
}

export interface IConnectionCreateOperation {
  kind: OperationKind.CONNECTION_CREATE,
  data: null | {
    source: IDeepBlockExitIdWithinFlow,
    // todo: rename to startingPosition
    position: IPosition,
    targetId: IBlock['uuid'] | null,
  },
}

export interface IConnectionContext {
  sourceId: IBlock['uuid'],
  targetId: IBlock['uuid'],
  exitId: IBlockExit['uuid'],
}

export type SupportedOperation = IConnectionCreateOperation

export interface IPosition {
  x: number,
  y: number,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Draggable = any

export interface IBuilderState {
  activeBlockId: IBlock['uuid'] | null,
  isEditable: boolean,
  activeMainComponent?: string,
  hasFlowChanges: boolean,
  activeConnectionsContext: IConnectionContext[],
  operations: {
    [OperationKind.CONNECTION_CREATE]: IConnectionCreateOperation,
    [OperationKind.BLOCK_RELOCATE]: null,
  },
  //this will be populated when we drag an exit
  draggableForExitsByUuid: Record<string, Draggable>,
  isBlockEditorOpen: boolean,
  interactionDesignerHeaderBoundingClientRect: DOMRect,
  isConnectionCreationInProgress: boolean,
}

export const stateFactory = (): IBuilderState => ({
  activeBlockId: null,
  isEditable: true,
  activeMainComponent: undefined,
  hasFlowChanges: false,
  activeConnectionsContext: [],
  operations: {
    [OperationKind.CONNECTION_CREATE]: {
      kind: OperationKind.CONNECTION_CREATE,
      data: null,
    },
    [OperationKind.BLOCK_RELOCATE]: null,
  },
  draggableForExitsByUuid: {},
  isBlockEditorOpen: false,
  interactionDesignerHeaderBoundingClientRect: {} as DOMRect,
  isConnectionCreationInProgress: false,
})

export type ConnectionLayout = any[]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BuilderStoreContext = IBuilderState & {$state: IBuilderState} & Record<string, any>

// `isEditable`, `hasFlowChanges` and `interactionDesignerHeaderBoundingClientRect` were getters
// returning the state key of the same name; Pinia exposes state directly, so they are gone.
export const getters = {
  activeBlock(this: BuilderStoreContext): IBlock | null {
    return this.activeBlockId ? this.blocksById[this.activeBlockId] : null
  },

  blocksById(): Record<string, IBlock> {
    const activeFlow = useFlowStore().activeFlow
    const {blocks} = activeFlow ? activeFlow : {blocks: []}
    return keyBy(blocks, 'uuid')
  },

  nodeLabelsById(): Record<string, string | undefined> {
    return mapValues(keyBy(useFlowStore().flows[0].blocks, 'uuid'), 'label')
  },

  exitLabelsById(): Record<string, unknown> {
    return mapValues(keyBy(flatMap(useFlowStore().flows[0].blocks, 'exits'), 'uuid'), 'label')
  },

  isBuilderCanvasEnabled: (state: IBuilderState): boolean => state.activeMainComponent === 'builder',

  isResourceViewerCanvasEnabled: (state: IBuilderState): boolean => state.activeMainComponent === 'resource-viewer',
}

/** Former Vuex mutations. */
export const mutations = {
  resetBuilderState(this: BuilderStoreContext, builderState: Partial<IBuilderState>) {
    Object.assign(this.$state, builderState)
  },
  activateBlock(this: BuilderStoreContext, {blockId}: { blockId: IBlock['uuid'] | null }) {
    this.activeBlockId = blockId

    // simulate engaging with specified block
    // FlowRunner.prototype.navigateTo(block, state as unknown as IContext)
  },

  activateConnection(this: BuilderStoreContext, {connectionContext}: {connectionContext: IConnectionContext}) {
    this.activeConnectionsContext = unionWith([connectionContext], this.activeConnectionsContext, (a, b) => toRaw(a) === toRaw(b))
  },

  setActiveMainComponent(this: BuilderStoreContext, {mainComponent}: {mainComponent: string | undefined}) {
    this.activeMainComponent = mainComponent
  },

  deactivateConnection(this: BuilderStoreContext, {connectionContext}: {connectionContext: IConnectionContext}) {
    this.activeConnectionsContext = filter(this.activeConnectionsContext, (context) => toRaw(context) !== toRaw(connectionContext))
  },

  deactivateConnectionFromExitUuid(this: BuilderStoreContext, {exitUuid}: {exitUuid: IBlockExit['uuid']}) {
    this.activeConnectionsContext = reject(this.activeConnectionsContext, (context) => context.exitId === exitUuid)
  },

  setIsConnectionCreationInProgress(this: BuilderStoreContext, {value}: {value: boolean}) {
    this.isConnectionCreationInProgress = value
  },

  setOperation(this: BuilderStoreContext, {operation}: { operation: SupportedOperation }) {
    this.operations[operation.kind] = operation
  },

  initDraggableForExitsByUuid(this: BuilderStoreContext) {
    this.draggableForExitsByUuid = {}
  },

  setIsBlockEditorOpen(this: BuilderStoreContext, value: boolean) {
    this.isBlockEditorOpen = value
  },

  setInteractionDesignerHeaderBoundingClientRect(this: BuilderStoreContext, value: DOMRect) {
    this.interactionDesignerHeaderBoundingClientRect = value
  },
}

export const actions = {
  removeConnectionFrom(this: BuilderStoreContext, {block: {uuid: blockId}, exit: {uuid: exitId}}: {block: IBlock, exit: IBlockExit}) {
    useFlowStore().block_setBlockExitDestinationBlockId({
      blockId,
      exitId,
      destinationBlockId: undefined,
    })
  },

  // @note: multiple connections can lead to same node, so it doesn't make sense to do a swap here; we'll be "appending"
  // when moving connection target: setExitDestination(exitId, destinationId)

  // todo: do operations warrant their own store? Maybe a generic store that handles a common behaviour
  /// ////////////////////////////////////////////////////////////////////////////////////////////////
  // [OperationKind.CONNECTION_CREATE] //////////////////////////////////////////////////////////////
  /// ////////////////////////////////////////////////////////////////////////////////////////////////

  initializeConnectionCreateWith(this: BuilderStoreContext, {
    block: {uuid: blockId},
    exit: {uuid: exitId},
    position,
  }: {block: IBlock, exit: IBlockExit, position: IPosition}) {
    if (!blockId || !exitId) {
      throw new ValidationException(`Unable to create connection without source: ${JSON.stringify({blockId, exitId})}`)
    }

    const operation: IConnectionCreateOperation = {
      kind: OperationKind.CONNECTION_CREATE,
      data: {source: {blockId, exitId}, position, targetId: null},
    }

    // this would be a flight-monitor create(key)

    this.setOperation({operation})
  },

  setConnectionCreateTargetBlock(this: BuilderStoreContext, {block}: {block: IBlock}) {
    const {data} = this.operations[OperationKind.CONNECTION_CREATE]
    if (!data) {
      throw new ValidationException(`Unable to modify uninitialized operation: ${JSON.stringify(data)}`)
    }

    const {source, position} = data
    const operation: IConnectionCreateOperation = {
      kind: OperationKind.CONNECTION_CREATE,
      data: {source, position, targetId: block.uuid},
    }

    this.setOperation({operation})
  },

  setConnectionCreateTargetBlockToNullFrom(this: BuilderStoreContext, {block}: {block: IBlock}) {
    const {data} = this.operations[OperationKind.CONNECTION_CREATE]
    if (!data) {
      throw new ValidationException(`Unable to modify uninitialized operation: ${JSON.stringify(data)}`)
    }

    const {source, targetId, position} = data
    if (!isEqual(targetId, block.uuid)) {
      throw new ValidationException('Unable to nullify exit relocation from different exit.')
    }

    const operation: IConnectionCreateOperation = {
      kind: OperationKind.CONNECTION_CREATE,
      data: {source, position, targetId: null},
    }

    this.setOperation({operation})
  },

  applyConnectionCreate(this: BuilderStoreContext) {
    const {data} = this.operations[OperationKind.CONNECTION_CREATE]
    if (!data) {
      throw new ValidationException(`Unable to complete uninitialized operation: ${JSON.stringify(data)}`)
    }

    const {
      source: {blockId, exitId},
      targetId: destinationBlockId,
    } = data

    useFlowStore().block_setBlockExitDestinationBlockId({blockId, exitId, destinationBlockId})

    const operation: IConnectionCreateOperation = {kind: OperationKind.CONNECTION_CREATE, data: null}
    this.setOperation({operation})
  },

  /** Replaces both the Vuex mutation and the action of this name; the action's boolean coercion is kept. */
  setIsEditable(this: BuilderStoreContext, value: unknown) {
    this.isEditable = Boolean(value)
  },

  /** Replaces both the Vuex mutation and the action of this name; the action's boolean coercion is kept. */
  setHasFlowChanges(this: BuilderStoreContext, value: unknown) {
    this.hasFlowChanges = Boolean(value)
  },

  /**
   * Persist flow and notify user with notifications, update needed UIs if needed
   */
  async persistFlowAndHandleUiState(this: BuilderStoreContext): Promise<IContext | undefined> {
    const trees = useTreesStore()
    const flow = useFlowStore()
    // Do not save if features not enabled or edit is not allowed
    if (trees.isFeatureTreeSaveEnabled === false || this.isEditable === false) {
      console.debug('skipping persistFlowAndHandleUiState')
      return undefined
    }

    const toast = useNotifier()
    trees.setTreeSaving(true)
    this.setIsEditable(false)
    const inProgress = toast.info({
      component: InProgressAction,
      props: {
        textContent: Lang.trans('flow-builder.saving-flow'),
      },
    }, {
      closeButton: false,
    })

    const persistFlowAndReturnNewContainer: Promise<IContext | null> = flow.flow_persist({
      persistRoute: routeFrom('flows.persistFlow', {}, trees.ui.routes),
      flowContainer: flow.activeFlowContainer,
    })

    const keepAnimatingIfPersistWasTooFast = new Promise(resolve => setTimeout(resolve, SAVING_ANIMATION_DURATION))

    const [newFlowContainer] = await Promise.all([
      persistFlowAndReturnNewContainer,
      keepAnimatingIfPersistWasTooFast,
    ])

    if (newFlowContainer === null || newFlowContainer === undefined) {
      // A console error was logged in the flow/flow_persist, but we need to notify users here
      toast.error(`${Lang.trans('flow-builder.error-while-saving-flow')}`)
    } else {
      toast.success(`${Lang.trans('flow-builder.flow-saved')}`, {
        timeout: 3000,
        hideProgressBar: true,
      })
    }

    trees.setTreeSaving(false)
    this.setIsEditable(true)
    toast.dismiss(inProgress)

    return newFlowContainer ?? undefined
  },

  setBlockPositionTo(this: BuilderStoreContext, {position: {x, y}, block}: {position: IPosition, block: IBlock}) {
    const flow = useFlowStore()
    flow.flow_updateBlockCoordinates({
      flowId: flow.activeFlow!.uuid,
      blockId: block.uuid,
      coordinates: {x, y},
    })
  },
}

export const useBuilderStore = defineStore('builder', {
  state: stateFactory,
  getters,
  actions: {
    ...mutations,
    ...actions,
  },
})

export type BuilderStore = ReturnType<typeof useBuilderStore>

/**
 * Returns an installer that registers a block type's store module. The installer's argument is ignored;
 * it used to be the component whose `$store` received the module.
 */
export function createDefaultBlockTypeInstallerFor(
  blockType: IBlock['type'],
  storeForBlockType: BlockTypeModule,
): (_builder?: unknown) => void {
  return () => {
    if (storeForBlockType === undefined || blockType === undefined) {
      // If this error happens, try to not import function from '@/lib' but directly from the file
      console.error('createDefaultBlockTypeInstallerFor',
        'something weird is happening: the store is undefined',
        'which might cause',
        '"TypeError: rawModule is undefined"')
    }
    registerBlockType(blockType, storeForBlockType)
  }
}

export function generateConnectionLayoutKeyFor(source: IBlock, target: IBlock): ConnectionLayout {
  console.debug('store/builder', 'generateConnectionLayoutKeyFor', source.uuid, target.uuid)
  return [
    // coords
    [source?.ui_metadata?.canvas_coordinates?.x, source?.ui_metadata?.canvas_coordinates?.y],
    [target?.ui_metadata?.canvas_coordinates?.x, target?.ui_metadata?.canvas_coordinates?.y],

    // block titles
    source.label,
    target.label,

    // todo: this needs to be a computed prop // possibly on store as getter by blockId ?

    // other exit titles
    ...map(source.exits, 'name'),
    ...map(target.exits, 'name'),
  ]
}

export function computeBlockCanvasCoordinates(prevBlock?: IBlock | null): IBlockUIMetadataCanvasCoordinates {
  const blockWidth = 220
  const blockHeight = 124
  const xDelta = 120
  const yDelta = 134
  const xPrevBlock = prevBlock?.ui_metadata?.canvas_coordinates?.x
  const yPrevBlock = prevBlock?.ui_metadata?.canvas_coordinates?.y

  if (xPrevBlock == null || yPrevBlock == null) {
    const viewportCenter = getViewportCenter()
    return {
      x: viewportCenter.x - Math.round(blockWidth / 2),
      y: viewportCenter.y - Math.round(blockHeight / 2),
    }
  } else {
    return {
      x: xPrevBlock + xDelta,
      y: yPrevBlock + yDelta,
    }
  }
}

export function getViewportCenter(): IPosition {
  const builderCanvasElement = document.getElementsByClassName('builder-canvas')[0]
  const canvasRect = builderCanvasElement.getBoundingClientRect()

  const sideBarElement = document.getElementsByClassName('tree-sidebar-container')[0]
  const rightSidebarWidth = sideBarElement !== undefined ? sideBarElement.clientWidth : 0

  const visibleCanvasWidth = window.innerWidth - rightSidebarWidth - canvasRect.left
  const visibleCanvasHeight = window.innerHeight - canvasRect.top

  // We should add top and left toolbar sizes back (canvasRect.left & canvasRect.top),
  // because block's coordinates are based on plain-draggable and so are relative to the document, not the builder canvas.
  const x = Math.round(canvasRect.left + visibleCanvasWidth / 2 + window.scrollX)
  const y = Math.round(canvasRect.top + visibleCanvasHeight / 2 + window.scrollY)

  return {x, y}
}
