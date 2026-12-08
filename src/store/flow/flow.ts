import {toRaw} from 'vue'
import axios from 'axios'
import {
  findBlockWith,
  findFlowWith,
  getActiveFlowFrom,
  IBlock,
  IChoice,
  IContext,
  IFlow,
  ILanguage,
  IResource,
  IResourceValue,
  SupportedMode,
  ValidationException,
} from '@floip/flow-runner'
import {IdGeneratorUuidV4} from '@floip/flow-runner/dist/domain/IdGeneratorUuidV4'
import moment from 'moment'
import {
  castArray,
  clone,
  cloneDeep,
  defaults,
  differenceWith,
  every,
  forEach,
  get,
  has,
  includes,
  intersection,
  merge,
  omit,
  sortBy,
} from 'lodash'
import {ErrorObject} from 'ajv'
import {cleanupFlowBeforePersisting, discoverContentTypesFor} from '@/store/flow/utils/resourceHelpers'
import {computeBlockCanvasCoordinates, useBuilderStore} from '@/store/builder'
import {ConfigFieldType, removeFlowValueByPath, updateFlowValueByPath} from '@/store/flow/utils/vuexBlockAndFlowHelpers'
import type {FlowStoreContext, IFlowContainer, IFlowsState} from '@/store/flow/index'
import {prefixBlockLabelWithNextAvailableCopyNumber} from '@/store/flow/utils/blockLabelHelpers'
import {generateBlockCodeFromLabel} from '@/utils/string-utils'
import {useValidationStore} from '@/store/validation'
import {useTreesStore} from '@/store/trees/trees'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {mergeFlowContainer} from './utils/importHelpers'

export const stateFactory = (): IFlowsState => ({
  isCreated: false,
  savedAt: null,
  //TODO - think about how to make this dynamic
  specification_version: '1.0.0-rc4',
  //For now we'll hard code this as it doesn't yet have a function
  //Even import shouldn't override it I think even though a container is required
  container_uuid: '3666a05d-3792-482b-8f7f-9e2472e4f027',
  flows: [],

  first_flow_id: null,
  // todo: not quite right -- pulled from IContext
  nested_flow_block_interaction_id_stack: [],
  selectedBlocks: [],
})

const asContext = (state: IFlowsState): IContext => state as unknown as IContext

/** Identity that sees through reactive proxies, which Vue 2 did not have. */
const isSameRaw = (a: unknown, b: unknown): boolean => toRaw(a) === toRaw(b)

export const getters = {
  //We allow for an attempt to get a flow which doesn't yet exist in the state - e.g. the first_flow_id doesn't correspond to a flow
  activeFlow(state: IFlowsState): IFlow | undefined {
    if (state.flows?.length) {
      try {
        return getActiveFlowFrom(asContext(state))
      } catch (err) {
        return undefined
      }
    } else {
      return undefined
    }
  },
  blockUuidsOnActiveFlow(this: FlowStoreContext): IBlock['uuid'][] {
    return this.activeFlow?.blocks
  },
  isActiveFlowValid(this: FlowStoreContext): boolean {
    const {validationStatuses} = useValidationStore()
    const flowValidationResult = get(validationStatuses, `flow/${this.activeFlow.uuid}`)
    if (flowValidationResult && !flowValidationResult.isValid) {
      return false
    }

    // check if all blocks are valid
    return every(
      this.activeFlow.blocks,
      (block: IBlock) => {
        const currentValidation = get(validationStatuses, `block/${block.uuid}`)
        // should be valid if we don't have associated validation in validationStatuses
        return currentValidation != null ? Boolean(currentValidation.isValid) : true
      },
    )
  },
  //TODO: when IFlow interface is fixed in https://viamoinc.atlassian.net/browse/VMO-5581
  // remove isActiveFlowConsideredValidOnCreationForm, and change every references to isActiveFlowValid
  isActiveFlowConsideredValidOnCreationForm(this: FlowStoreContext): boolean {
    const flowValidationResult = get(useValidationStore().validationStatuses, `flow/${this.activeFlow.uuid}`)
    // true if we only have 1 validation error (it's related to '/first_block_id')
    return Boolean(this.isActiveFlowValid) || (Boolean(flowValidationResult) && flowValidationResult.ajvErrors?.length === 1)
  },
  //TODO - is the IContext equivalent to the Flow Container? Can we say that it should be?
  activeFlowContainer(state: IFlowsState): IFlowContainer {
    return {
      isCreated: state.isCreated,
      specification_version: state.specification_version,
      uuid: state.container_uuid,
      name: 'TODO',
      description: 'TODO',
      vendor_metadata: {},
      flows: state.flows,
    } as unknown as IFlowContainer
  },
  hasTextMode(this: FlowStoreContext): boolean {
    return [SupportedMode.USSD, SupportedMode.SMS].some((mode) => includes(this.activeFlow.supported_modes || [], mode))
  },
  hasVoiceMode(this: FlowStoreContext): boolean {
    return includes(this.activeFlow.supported_modes || [], SupportedMode.IVR)
  },
  hasOfflineMode(this: FlowStoreContext): boolean {
    return includes(this.activeFlow.supported_modes || [], SupportedMode.OFFLINE)
  },
  currentFlowsState(state: IFlowsState): IFlowsState {
    return state
  },
}

/** Former Vuex mutations; names are kept so the undo/redo subscriber and the Vuex-style compat can find them. */
export const mutations = {
  flow_resetStates(this: FlowStoreContext) {
    Object.assign(this.$state, stateFactory())
  },
  //TODO - consider if this is correct? This only gets what the current flow needs and removes from the store any other flows
  //That means the flow list page (which we will build the production version of later) will get cleared of all flows if we continue with the current model - see the temporary page /src/views/Home.vue - unless we fetch the list again
  //That doesn't make sense if we run the builder standalone - without a fetch of the flows list
  flow_setFlowContainer(this: FlowStoreContext, {flowContainer, isFromSaveAction}: {flowContainer: IFlowContainer, isFromSaveAction?: boolean}) {
    const persistedState = flowContainer
    this.isCreated = persistedState.isCreated
    this.flows = persistedState.flows
    if (isFromSaveAction !== undefined) {
      this.savedAt = new Date().toISOString()
    }
  },
  flow_resetFlowState(this: FlowStoreContext, flowState: Partial<IFlowsState>) {
    Object.assign(this.$state, flowState)
  },
  //used to track whether we should put or post when persisting
  flow_updateCreatedState(this: FlowStoreContext, createdState: boolean) {
    this.isCreated = createdState
  },
  flow_setActiveFlowId(this: FlowStoreContext, {flowId}: { flowId: string }) {
    this.first_flow_id = flowId
  },
  flow_addBlock(this: FlowStoreContext, {flowId, block}: { flowId?: string, block: IBlock }) {
    if (block == null) {
      throw new ValidationException('Unable to add null block to flow')
    }

    const flow = findFlowWith(flowId || this.first_flow_id || '', asContext(this.$state))
    const length = flow.blocks.push(block)

    if (length === 1) {
      flow.first_block_id = block.uuid
    }
  },
  /** Removes the block from the list only; `flow_removeBlock` also cleans up references and validation. */
  flow_removeBlockRaw(this: FlowStoreContext, {flowId, blockId}: { flowId?: string, blockId: string }) {
    const flow = findFlowWith(flowId || this.first_flow_id || '', asContext(this.$state))
    const blockIndex = flow.blocks.findIndex((block) => block.uuid === blockId)

    if (blockIndex === -1) {
      throw new ValidationException(`Unable to delete block ${blockId} absent from flow ${flowId}`)
    }

    flow.blocks.splice(blockIndex, 1)
  },

  flow_setExitBlockId(this: FlowStoreContext, {flowId, blockId}: {flowId: string, blockId: string}) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    // @throws ValidationException when block absent
    const block: IBlock = findBlockWith(blockId, flow)
    flow.exit_block_id = block.uuid
  },

  flow_setFirstBlockId(this: FlowStoreContext, {flowId, blockId}: {flowId: string, blockId: string}) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    // @throws ValidationException when block absent
    const block: IBlock = findBlockWith(blockId, flow)
    flow.first_block_id = block.uuid
  },
  flow_setNameFromLabel(this: FlowStoreContext, {flowId, label}: {flowId: string, label: string}) {
    findFlowWith(flowId, asContext(this.$state)).name = label.replace(/\W+/g, '')
  },

  flow_setLabel(this: FlowStoreContext, {flowId, label}: {flowId: string, label: string}) {
    findFlowWith(flowId, asContext(this.$state)).label = label
  },

  flow_setInteractionTimeout(this: FlowStoreContext, {flowId, value}: {flowId: string, value: number}) {
    findFlowWith(flowId, asContext(this.$state)).interaction_timeout = value
  },

  flow_setSupportedMode(this: FlowStoreContext, {flowId, value}: {flowId: string, value: SupportedMode[] | SupportedMode}) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    // we should not sort nor rely on the modes' order because the flow spec doesn't enforce flow.supported_modes to be ordered
    flow.supported_modes = castArray(value)
  },

  flow_setLanguages(this: FlowStoreContext, {flowId, value}: {flowId: string, value: ILanguage[] | ILanguage}) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    // we should not sort nor rely on the languages' order because the flow spec doesn't enforce flow.languages to be ordered
    flow.languages = castArray(value)
  },

  flow_updateVendorMetadataByPath(
    this: FlowStoreContext,
    {flowId, path, value}: {flowId: string, path: string, value: ConfigFieldType},
  ) {
    updateFlowValueByPath(this.$state, flowId, `vendor_metadata.${path}`, value)
  },

  flow_removeVendorMetadataByPath(this: FlowStoreContext, {flowId, path}: { flowId: string, path: string }) {
    removeFlowValueByPath(this.$state, flowId, `vendor_metadata.${path}`)
  },

  flow_updateBlockCoordinates(
    this: FlowStoreContext,
    {flowId, blockId, coordinates}: { flowId: string, blockId: string, coordinates: {x: number, y: number} },
  ) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    const block: IBlock = findBlockWith(blockId, flow)

    block.ui_metadata = {
      canvas_coordinates: coordinates,
    }
  },
}

export const actions = {
  /**
   * Persistence for IMPORT action
   */
  async flow_persistImport(this: FlowStoreContext, {persistRoute, flowContainer}: {persistRoute?: string, flowContainer: IFlowContainer}): Promise<IContext | null> {
    flowContainer = mergeFlowContainer(this.activeFlowContainer, flowContainer) as IFlowContainer
    const restVerb = flowContainer.isCreated ? 'put' : 'post'
    const oldCreatedState = flowContainer.isCreated
    if (!persistRoute) {
      console.info('Flow persistence route not configured correctly in builder.config.json. Falling back to vuex store')
      this.flow_setFlowContainer({
        flowContainer,
        isFromSaveAction: true,
      })
      return this.activeFlowContainer
    }
    try {
      const {data: {data: createdContainer}} = await axios[restVerb](
        persistRoute,
        {data: omit(flowContainer, ['isCreated'])},
      )

      this.flow_setFlowContainer({
        flowContainer: createdContainer,
        isFromSaveAction: true,
      })
      this.flow_updateCreatedState(true)
      await useValidationStore().validate_allBlocksFromBackend()
      return this.activeFlowContainer
    } catch (error: any) {
      console.error('Server error persisting flow:', error)
      this.flow_updateCreatedState(oldCreatedState)
      useValidationStore().pushAjvErrorToValidationStatuses({
        key: 'container_import',
        ajvError: {
          dataPath: '/container',
          keyword: 'backend_error',
          message: error.response.data?.error ?? error.response.data,
        } as ErrorObject,
      })
      return null
    }
  },

  /**
   * Persistence for SAVE action
   */
  async flow_persist(this: FlowStoreContext, {persistRoute, flowContainer}: {persistRoute?: string, flowContainer: IFlowContainer}): Promise<IContext | null> {
    const restVerb = flowContainer.isCreated ? 'put' : 'post'
    const oldCreatedState = flowContainer.isCreated
    if (!persistRoute) {
      console.info('Flow persistence route not configured correctly in builder.config.json. Falling back to vuex store')
      this.flow_setFlowContainer({
        flowContainer,
        isFromSaveAction: true,
      })
      return this.activeFlowContainer
    }

    // Clean orphan resources first, eg: old orphan resources, or orphan resource after the import
    this.flow_removeOrphanedResourcesAndRelatedValidationsOnActiveFlow()

    try {
      const {data: {data: container}} = await axios[restVerb](
        persistRoute,
        {data: omit(cleanupFlowBeforePersisting(flowContainer, useValidationStore().choiceMimeType), ['isCreated'])},
      )
      this.flow_setFlowContainer({
        flowContainer: container,
        isFromSaveAction: true,
      })
      this.flow_updateCreatedState(true)
      await useValidationStore().validate_allBlocksFromBackend()
      return this.activeFlowContainer
    } catch (error: any) {
      this.flow_updateCreatedState(oldCreatedState)
      console.error(`Server error persisting flow: "${get(error, 'response.data')}". Status: ${error.response.status}`)
      return null
    }
  },
  //TODO - In future there may be a use case for not blowing away all flows and resources but this isn't needed yet
  //see comment on flow_setFlowContainer
  async flow_fetch(this: FlowStoreContext, {fetchRoute}: {fetchRoute?: string}): Promise<IFlow | null> {
    if (!fetchRoute) {
      console.info('Flow fetch route not configured correctly in builder.config.json. Falling back to vuex store')
      return this.activeFlow
    }
    try {
      const {data: {data: container}} = await axios.get(fetchRoute)
      this.flow_setFlowContainer({
        flowContainer: container,
      })
      this.flow_updateCreatedState(true)
      await useValidationStore().validate_allBlocksFromBackend()
      return container
    } catch (error: any) {
      console.info(`Server error fetching flow: "${get(error, 'response.data')}". Status: ${error.response.status}`)
      return null
    }
  },
  // todo: this `flow_` prefix doesn't follow suit
  // IContext-ish type
  //       because it's actually a method on the root state
  //       (same as mutation: `flow_activateBlock` and `flow_add`
  async flow_addBlankFlow(this: FlowStoreContext): Promise<IFlow> {
    const flow = await this.flow_createWith({props: {uuid: await (new IdGeneratorUuidV4()).generate()}})

    return this.flow_add({flow})
  },

  async flow_add(this: FlowStoreContext, {flow}: {flow: IFlow}): Promise<IFlow> {
    this.flows.push(flow)
    //TODO - understand why this was here? Surely we can have an active flow that isn't the first and only one?
    //if (length === 1) {
    this.first_flow_id = flow.uuid
    //}

    return flow
  },

  flow_removeBlock(this: FlowStoreContext, {flowId, blockId}: { flowId?: string, blockId: IBlock['uuid'] }) {
    const flow = findFlowWith(flowId || this.first_flow_id || '', asContext(this.$state))

    // Remove block & it's validation statuses
    this.flow_removeBlockRaw({flowId, blockId})
    useValidationStore().removeValidationStatusesFor({key: `block/${blockId}`})

    // remove resources when they become orphaned, i.e. after removing the block
    this.flow_removeOrphanedResourcesAndRelatedValidationsOnActiveFlow()

    // clean up stale references
    // 1. flow.first_block_id
    // 2. flow.exit_block_id
    // 3. flow.blocks.*.exits.*.destination_block
    // 4. activeBlockId (we should likely trail a ghost of previous selection and select that one next)
    const blocks = flow.blocks

    if (flow.first_block_id === blockId) {
      // todo: make this optional for builder
      flow.first_block_id = blocks.length ? blocks[0].uuid : ''
    }

    if (flow.exit_block_id === blockId) {
      flow.exit_block_id = undefined
    }

    forEach(blocks, ({exits}) => {
      const exitsTowardUs = exits.filter((exit) => exit.destination_block === blockId)
      forEach(exitsTowardUs, (exit) => {
        exit.destination_block = undefined
      })
    })

    useBuilderStore().activateBlock({blockId: null})
  },

  /**
   * Clean flow resources & related validations
   */
  async flow_removeResourcesAndRelatedValidationsOnActiveFlow(
    this: FlowStoreContext,
    {resourceUuids}: {resourceUuids: IResource['uuid'][]},
  ): Promise<void> {
    console.debug('trying to clean those resources:', resourceUuids)

    const flow: IFlow = this.activeFlow
    flow.resources = flow.resources.filter(item => !resourceUuids.includes(item.uuid))
    const validation = useValidationStore()
    resourceUuids.forEach(
      uuid => validation.removeValidationStatusesFor({key: `resource/${uuid}`}),
    )
  },

  async flow_removeOrphanedResourcesAndRelatedValidationsOnActiveFlow(this: FlowStoreContext): Promise<void> {
    await this.flow_removeResourcesAndRelatedValidationsOnActiveFlow({resourceUuids: this.orphanResourceUuidsOnActiveFlow})
  },

  async flow_addBlankBlockByType(this: FlowStoreContext, {type, ...props}: Partial<IBlock>): Promise<IBlock> {
    const block = await dispatchBlockTypeAction(type!, 'createWith', {
      props: {
        uuid: await (new IdGeneratorUuidV4()).generate(),
        ...props,
      },
    })

    // a key is prerequisite for reactivity, even optional params
    defaults(block, {
      label: undefined,
      semantic_label: undefined,
    })

    this.flow_addBlock({block})

    return block
  },

  async flow_addBlankResource(this: FlowStoreContext): Promise<IResource> {
    const resource = await this.resource_createWith({props: {uuid: await (new IdGeneratorUuidV4()).generate()}})
    this.resource_add({resource})

    return resource
  },
  async flow_addBlankResourceForEnabledModesAndLangs(this: FlowStoreContext): Promise<IResource> {
    const resource = await this.flow_createBlankResource()
    this.resource_add({resource})
    return resource
  },

  async flow_createBlankResource(this: FlowStoreContext): Promise<IResource> {
    const activeFlow: IFlow = this.activeFlow
    const modes = activeFlow.supported_modes
    const languageIds = activeFlow.languages.map(language => language.id)

    const values: IResourceValue[] = []
    languageIds.forEach(languageId => {
      modes.forEach(mode => {
        discoverContentTypesFor(mode)?.forEach((contentType) => {
          values.push({
            language_id: languageId,
            value: '',
            content_type: contentType,
            modes: [mode],
          })
        })
      })
    })

    return this.resource_createWith({
      props: {
        uuid: await (new IdGeneratorUuidV4()).generate(),
        values,
      },
    })
  },

  /** add (or remove) resource values, e.g. if a language or mode is added (or removed) from the flow */
  async flow_updateResourceValues(this: FlowStoreContext): Promise<void> {
    const activeFlow: IFlow = this.activeFlow
    const choiceMimeType = useValidationStore().choiceMimeType
    // ignore choice resources as they don't change
    const nonChoiceResources = activeFlow.resources.filter(resource =>
      resource.values.every(value => value.mime_type !== choiceMimeType))
    const modes = activeFlow.supported_modes
    const languages = activeFlow.languages.map(language => language.id)

    const promises: Promise<void>[] = []

    // remove unused variants
    nonChoiceResources.forEach(resource => {
      const variantsToRemove = resource.values.filter(variant => {
        const hasUnusedLanguage = !languages.includes(variant.language_id)
        const hasUnusedModes = intersection(variant.modes, modes).length === 0
        return (hasUnusedLanguage || hasUnusedModes)
      })
      promises.push(Promise.resolve(this.resource_removeVariants({resourceId: resource.uuid, variants: variantsToRemove})))
    })

    // add missing variants
    nonChoiceResources.forEach(resource => {
      modes.forEach(mode => {
        languages.forEach(language => {
          const variantForModeAndLanguage = resource.values.find(value => value.language_id === language && value.modes.includes(mode))
          if (variantForModeAndLanguage === undefined) {
            console.warn(`Adding missing variant: lang ${language}, mode: ${mode} for resource ${resource.uuid}`)

            discoverContentTypesFor(mode)?.forEach((content_type) => {
              promises.push(
                Promise.resolve(this.resource_createVariant({
                  resourceId: resource.uuid,
                  variant: {
                    content_type,
                    language_id: language,
                    modes: [mode],
                    value: '',
                  },
                })),
              )
            })
          }
        })
      })
    })

    await Promise.all(promises)
  },

  async flow_createWith(this: FlowStoreContext, {props}: { props: { uuid: string } & Partial<IFlow> }): Promise<IFlow> {
    const {ui} = useTreesStore()
    return {
      ...defaults(props, {
        name: '',
        // TODO: Remove this optional attribute once the findFlowWith( ) is able to mutate state when setting non existing key.
        label: '',
        last_modified: moment().toISOString(),
        interaction_timeout: ui.appWideInteractionTimeout,
        vendor_metadata: {},
        supported_modes: ui.defaultModes,
        languages: [],
        blocks: [],
        first_block_id: '',
        resources: [],
      }),
    } as IFlow
  },

  async flow_duplicateBlock(
    this: FlowStoreContext,
    {flowId, blockId}: {flowId?: string, blockId: IBlock['uuid']},
  ): Promise<IBlock> {
    const flow = findFlowWith(flowId || this.first_flow_id || '', asContext(this.$state))
    // @throws ValidationException when block absent
    const block: IBlock = findBlockWith(blockId, flow)

    const duplicatedBlock: IBlock = cloneDeep(block)
    duplicatedBlock.uuid = await (new IdGeneratorUuidV4()).generate()
    // note: make sure to call flow_generateLabelForBlockDuplicate before the duplicated block is added to flow.blocks
    duplicatedBlock.label = this.flow_generateLabelForBlockDuplicate({flowId, blockId})
    duplicatedBlock.name = generateBlockCodeFromLabel(duplicatedBlock.label)

    await Promise.all(
      duplicatedBlock.exits.map(async (item) => {
        item.uuid = await (new IdGeneratorUuidV4()).generate()
        delete item.destination_block
      }),
    )

    if (has(duplicatedBlock.config, 'prompt')) {
      duplicatedBlock.config.prompt = await this.flow_duplicateResource({resourceUuid: duplicatedBlock.config.prompt})
    }

    if (has(duplicatedBlock.config, 'choices')) {
      await Promise.all(
        (duplicatedBlock.config.choices as IChoice[])
          .map(async choice => {
            choice.prompt = await this.flow_duplicateResource({resourceUuid: choice.prompt})
          }),
      )
    }

    // Set UI positions
    merge(duplicatedBlock.ui_metadata, {
      canvas_coordinates: computeBlockCanvasCoordinates(block),
    })

    this.flow_addBlock({block: duplicatedBlock})

    return duplicatedBlock
  },

  /**
   * Call this before adding the duplicated block to the flow.blocks.
   * blockId is the uuid of the original block.
   */
  flow_generateLabelForBlockDuplicate(this: FlowStoreContext, {flowId, blockId}: {flowId?: string, blockId: IBlock['uuid']}): string | undefined {
    const flow = findFlowWith(flowId || this.first_flow_id || '', asContext(this.$state))
    const block: IBlock = findBlockWith(blockId, flow)

    if (block.label === undefined || block.label === '') {
      // this helps us trigger validation error for duplicated block's name if the original block had one
      return block.label
    } else {
      return prefixBlockLabelWithNextAvailableCopyNumber(block.label, flow.blocks.map(item => item.label))
    }
  },

  async flow_duplicateResource(this: FlowStoreContext, {resourceUuid}: {resourceUuid: IResource['uuid']}): Promise<IResource['uuid']> {
    const oldResource: IResource | undefined = this.resourcesByUuidOnActiveFlow[resourceUuid]
    if (oldResource === undefined) {
      throw new Error(`Resource with uuid is not found: ${resourceUuid}`)
    }

    const newResource: IResource = cloneDeep(oldResource)
    newResource.uuid = await (new IdGeneratorUuidV4()).generate()
    await this.resource_add({resource: newResource})

    return newResource.uuid
  },

  async flow_clearMultiSelection(this: FlowStoreContext) {
    forEach(this.selectedBlocks, (blockId: IBlock['uuid']) => {
      this.block_deselect({blockId})
    })
  },

  async flow_removeAllSelectedBlocks(this: FlowStoreContext) {
    const removeBlockActions = this.selectedBlocks.map((blockId: IBlock['uuid']) =>
      this.flow_removeBlock({blockId}))

    await Promise.all(removeBlockActions)

    this.selectedBlocks = []
  },

  async flow_duplicateAllSelectedBlocks(this: FlowStoreContext): Promise<string[]> {
    const newBlockUuids: string[] = []

    // We need to duplicate blocks one by one rather than in parallel
    // because blocks get prefixed with `(Copy N)` and need an up-to-date list of all block labels for that.
    // eslint-disable-next-line no-restricted-syntax
    for (const blockId of this.selectedBlocks) {
      // eslint-disable-next-line no-await-in-loop
      const duplicatedBlock: IBlock = await this.flow_duplicateBlock({blockId})
      newBlockUuids.push(duplicatedBlock.uuid)
    }

    // make a copy to isolate from block selection changes
    this.selectedBlocks = [...newBlockUuids]

    return newBlockUuids
  },

  async flow_updateModes(this: FlowStoreContext, {flowId, newModes}: {flowId: string, newModes: SupportedMode[]}) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    this.flow_setSupportedMode({flowId, value: newModes})

    const validation = useValidationStore()
    await this.flow_updateResourceValues()
    await validation.validate_allBlocksWithinFlow()
    await validation.validate_resourcesOnSupportedValues({
      resources: flow.resources,
      supportedModes: flow.supported_modes,
      supportedLanguages: flow.languages,
    })
  },

  async flow_updateLanguages(this: FlowStoreContext, {flowId, newLanguages}: {flowId: string, newLanguages: ILanguage[]}) {
    const flow: IFlow = findFlowWith(flowId, asContext(this.$state))
    const oldLanguages = clone(flow.languages)
    this.flow_setLanguages({flowId, value: newLanguages})

    const validation = useValidationStore()
    await this.flow_updateResourceValues()
    await this.block_updateBlocksAfterLanguagesChange({
      addedLanguageIds: differenceWith(newLanguages, oldLanguages, isSameRaw).map(lang => lang.id),
      removedLanguageIds: differenceWith(oldLanguages, newLanguages, isSameRaw).map(lang => lang.id),
    })
    await validation.validate_allBlocksWithinFlow()
    await validation.validate_resourcesOnSupportedValues({
      resources: flow.resources,
      supportedModes: flow.supported_modes,
      supportedLanguages: flow.languages,
    })
  },
}

/**
 * Sort languages to display them in a particular order
 *
 * Caution: use this in the UI only, "on the surface" - for consistent UX when the languages get rearranged.
 * In other cases, avoid sorting or relying on their order because the flow spec doesn't enforce it.
 */
export function orderLanguages(languages: ILanguage[]): ILanguage[] {
  return sortBy(languages, ['label'])
}

/**
 * Sort modes to display them in a particular order
 *
 * Caution: use this in the UI only, "on the surface" - for consistent UX when the modes get rearranged.
 * In other cases, avoid sorting or relying on their order because the flow spec doesn't enforce it.
 */
export function orderModes(modes: SupportedMode[]): SupportedMode[] {
  const order = [
    SupportedMode.IVR,
    SupportedMode.SMS,
    SupportedMode.USSD,
    SupportedMode.TEXT,
    SupportedMode.RICH_MESSAGING,
    SupportedMode.OFFLINE,
  ]
  return sortBy(modes, (item: SupportedMode) => order.indexOf(item))
}
