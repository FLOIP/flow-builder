import {defineStore} from 'pinia'
import {ErrorObject} from 'ajv'
import {IBlock, IContainer, IFlow, ILanguage, IResource, SupportedContentType, SupportedMode} from '@floip/flow-runner'
import {cloneDeep, each, filter, forIn, get, includes, intersection, isEmpty, map, uniqBy, update} from 'lodash'
import {
  debugValidationStatus,
  extractResourceVariantIndex,
  flatValidationStatuses,
  getLocalizedAjvErrors,
  getLocalizedBackendErrors,
  getOrCreateContainerImportValidator,
  getOrCreateFlowValidator,
  getOrCreateLanguageValidator,
  getOrCreateResourceValidator,
  isNotUndefined,
} from '@/store/validation/validationHelpers'
import {useFlowStore} from '@/store/flow'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

export interface IIndexedString {
  [key: string]: string,
}

export interface IValidationStatusContext {
  resourceUuid?: string,
  isOrphanResource?: boolean,
}

/**
 * Is valid by mode OR languageId
 *
 * eg:
 * {
 *   mode: {
 *     "USSD": 12 // there are 12 invalid resources for USSD mode
 *   },
 *   languageId: {
 *     "eng": 34 // there are 34 invalid resources for "eng" language
 *   }
 * }
 */
export interface IInvalidResourcesCounterBy {
  mode?: {[key: string]: number},
  languageId?: {[key: string]: number},
}

export interface IValidationStatus {
  isValid: boolean | PromiseLike<any>,
  ajvErrors?: null | Array<ErrorObject>,
  type: string,
  label?: string,
  context?: IValidationStatusContext,
  invalidCounterBy?: IInvalidResourcesCounterBy,
}

export interface IValidationState {
  // important context for future debug or testing, keys are index like `flow/flowId
  validationStatuses: { [key: string]: IValidationStatus },
}

export const stateFactory = (): IValidationState => ({
  validationStatuses: {} as { [key: string]: IValidationStatus },
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ValidationStoreContext = IValidationState & {$state: IValidationState} & Record<string, any>

export const validationGetters = {
  /**
   * Human readable errors, keys are index like `flow/flowId/path/to/prop`
   * check this repo to see more available example: https://github.com/ajv-validator/ajv-i18n/blob/master/messages/index.js
   * eg:
   * {
   *   "flow/1607666a-2216-4a17-b8ba-9eb861d72933/blocks/0/name": "should match pattern \"^[a-zA-Z_]\\w*$\"",
   *   "flow/1607666a-2216-4a17-b8ba-9eb861d72933/languages/0/iso_639_3": "should match pattern \"^[a-z][a-z][a-z]$\"",
   *   "block/a520eb17-49f0-4617-af18-b0d524f921ce#/required": "should have required property 'config', for params {\"missingProperty\":\"config\"}",
   *   "block/a520eb17-49f0-4617-af18-b0d524f921ce/name": "should match pattern \"^[a-zA-Z_]\\w*$\"",
   *   "block/a520eb17-49f0-4617-af18-b0d524f921ce/exits/1/tag": "should match pattern \"^[a-zA-Z_]\\w*$\"",
   *   "block/44663ef4-5e1f-4ead-a8e5-05d6f7d47f0d/name": "should match pattern \"^[a-zA-Z_]\\w*$\""
   * }
   *
   * Note that indexedErrors has more elements than validationStatuses.
   * And we do not consider validation errors from orphan resources
   */
  flattenErrorMessages(state: IValidationState): IIndexedString {
    const accumulator: IIndexedString = {}
    forIn(state.validationStatuses, (validationStatus: IValidationStatus, index: string) => {
      if (validationStatus.context?.isOrphanResource === undefined || validationStatus.context?.isOrphanResource !== true) {
        flatValidationStatuses({
          keyPrefix: index,
          errors: validationStatus.ajvErrors,
          accumulator,
        })
      }
    })
    return accumulator
  },

  choiceMimeType(): string {
    return 'text/plain;choice=true'
  },
}

export const validationMutations = {
  removeValidationStatusesFor(this: ValidationStoreContext, {key}: {key: string}) {
    delete this.validationStatuses[key]
  },
  /** Replaces both the Vuex mutation and the action of this name, which did the same. */
  resetValidationStatuses(this: ValidationStoreContext, {key}: {key: string}): void {
    this.validationStatuses[key] = {ajvErrors: []} as unknown as IValidationStatus
  },
  pushAjvErrorToValidationStatuses(this: ValidationStoreContext, {key, ajvError}: {key: string, ajvError: ErrorObject}): void {
    if (this.validationStatuses[key]?.ajvErrors == null) {
      this.validationStatuses[key] = {ajvErrors: []} as unknown as IValidationStatus
    }
    this.validationStatuses[key]!.ajvErrors!.push(ajvError)
  },
}

export const validationActions = {
  async validate_block(this: ValidationStoreContext, {block}: {block: IBlock}): Promise<IValidationStatus> {
    const schemaVersion = useFlowStore().activeFlowContainer.specification_version
    const status = await dispatchBlockTypeAction(block.type, 'validate', {block, schemaVersion})

    const key = `block/${block.uuid}`
    this.validationStatuses[key] = ({
      ...status,
      ajvErrors: getLocalizedAjvErrors(key, status.ajvErrors),
    })
    if (status.ajvErrors === null) {
      this.removeValidationStatusesFor({key})
    }

    this.cleanBackendAjvErrorsBasedOnFrontend({
      type: 'block',
      id: block.uuid,
      frontendAjvErrors: status.ajvErrors,
    })

    debugValidationStatus(this.validationStatuses[key], `validation status for ${key}`)
    return this.validationStatuses[key]
  },

  /**
   * Validate blocks from backend SAVE action.
   */
  async validate_allBlocksFromBackend(this: ValidationStoreContext): Promise<void> {
    await this.validate_fromBackend({type: 'block'})
    await this.validate_fromBackend({type: 'resource'})
  },

  /**
   * Validate block/resource from backend, using info from active flow's vendor_metadata:
   * floip: {
   *   ui_metadata:{
   *      validation_results: {
   *        blocks: {
   *          [`${block.uuid}`]: [{ message: 'validation error #1 from backend' },{ message: 'validation error #2 from backend' },]
   *        }
   *        resources: {
   *         [`${resource.uuid}`]: [{ message: 'validation error #1 from backend' },{ message: 'validation error #2 from backend' },]
   *        }
   *      }
   *   }
   * }
   */
  async validate_fromBackend(this: ValidationStoreContext, {type}: {type: 'block' | 'resource'}): Promise<void> {
    // Clean previous backend validation first
    Object.keys(this.validationStatuses).forEach((key: string) => {
      if (key.startsWith(`backend/${type}`)) {
        this.removeValidationStatusesFor({key})
      }
    })

    // New validations
    const backendErrorsList = get(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (useFlowStore().activeFlow?.vendor_metadata as any)?.floip?.ui_metadata?.validation_results,
      `${type}s`,
      {},
    ) as Record<string, {message: string, dataPath: string}[]>

    const orphanResourceUuids: IBlock['uuid'][] = useFlowStore().orphanResourceUuidsOnActiveFlow as IBlock['uuid'][]
    Object.keys(backendErrorsList).forEach((currentUuid) => {
      const backendKey = `backend/${type}/${currentUuid}`
      const frontendKey = `${type}/${currentUuid}`
      const currentBackendErrors = backendErrorsList[currentUuid]
      const currentFrontendValidationStatuses = get(this.validationStatuses, frontendKey, {} as IValidationStatus)
      const frontendDataPathList = map(currentFrontendValidationStatuses?.ajvErrors, 'dataPath')
      // consider only backend validations which are:
      // - unique (just in case the backend sends duplicate errors on same `dataPath`)
      // - not present in existing frontend validation statuses. This prioritizes frontend validations over backend's.
      //   But it also means the backend validation error never gets displayed after the user fixes the frontend validation error
      const finalErrors = uniqBy(currentBackendErrors, 'dataPath')
        .filter(({dataPath}) => !frontendDataPathList.includes(dataPath)) as { message: string, dataPath: string }[]

      this.validationStatuses[backendKey] = ({
        isValid: finalErrors === undefined || finalErrors.length === 0,
        ajvErrors: getLocalizedBackendErrors(backendKey, finalErrors),
        context: {
          isOrphanResource: orphanResourceUuids.includes(currentUuid),
        },
      } as IValidationStatus)

      debugValidationStatus(this.validationStatuses[backendKey], `${type} validation based on backend action`)
    })
  },

  /**
   * Clean backend validation from frontend validation errors.
   * This might be useful in case the frontend validation is triggered after the backend validation, eg: when loading a flow from backend
   */
  async cleanBackendAjvErrorsBasedOnFrontend(
    this: ValidationStoreContext,
    {type, id, frontendAjvErrors}: {type: 'block' | 'resource', id: IBlock['uuid'] | IResource['uuid'], frontendAjvErrors: ErrorObject[]},
  ): Promise<void> {
    if (isEmpty(frontendAjvErrors)) {
      return
    }

    const backendKey = `backend/${type}/${id}`
    const backendValidationStatuses = get(this.validationStatuses, backendKey, {} as IValidationStatus)
    if (isEmpty(backendValidationStatuses) || isEmpty(backendValidationStatuses?.ajvErrors)) {
      return
    }

    const frontendDataPathList = map(frontendAjvErrors, 'dataPath')
    const newBackendValidation = {
      ...backendValidationStatuses,
      ajvErrors: backendValidationStatuses.ajvErrors?.filter(({dataPath}) => !frontendDataPathList.includes(dataPath)),
    }
    this.validationStatuses[backendKey] = (newBackendValidation)
  },

  /**
   * Validate all existing blocks in current flow
   * This is useful when the flow has changed, and may affect blocks' validation
   */
  async validate_allBlocksWithinFlow(this: ValidationStoreContext): Promise<void> {
    await Promise.all(
      useFlowStore().activeFlow!.blocks.map(async (currentBlock: IBlock) => {
        await this.validate_block({block: currentBlock})
      }),
    )
  },

  async validate_flow(this: ValidationStoreContext, {flow}: {flow: IFlow}): Promise<IValidationStatus> {
    const validate = getOrCreateFlowValidator(useFlowStore().activeFlowContainer.specification_version)
    const key = `flow/${flow.uuid}`

    this.validationStatuses[key] = ({
      isValid: validate(flow),
      ajvErrors: getLocalizedAjvErrors(key, validate.errors),
      type: 'flow',
    })

    debugValidationStatus(this.validationStatuses[key], 'flow validation status')
    return this.validationStatuses[key]
  },

  /**
   * Validate the whole container for import purpose, including all contents like: flows, blocks, etc
   * Assuming the provided container is a valid JSON
   */
  async validate_containerImport(this: ValidationStoreContext, {flowContainer}: { flowContainer: IContainer }): Promise<IValidationStatus> {
    // We do not add the uuid in key as it's hard coded in flow state for now
    const key = 'container_import'

    // At this stage we assume the container has the specification_version
    const validate = getOrCreateContainerImportValidator(useFlowStore().activeFlowContainer.specification_version)
    this.validationStatuses[key] = ({
      isValid: validate(flowContainer),
      ajvErrors: getLocalizedAjvErrors(key, validate.errors),
      type: 'container_import',
    })

    debugValidationStatus(this.validationStatuses[key], 'flow container validation status')
    return this.validationStatuses[key]
  },

  async validate_new_language(this: ValidationStoreContext, {language}: { language: ILanguage }): Promise<IValidationStatus> {
    const validate = getOrCreateLanguageValidator(useFlowStore().activeFlowContainer.specification_version)
    const index = 'language/new_language'
    this.validationStatuses[index] = ({
      isValid: validate(language),
      ajvErrors: validate.errors,
    } as IValidationStatus)

    debugValidationStatus(this.validationStatuses[index], 'language validation status')
    return this.validationStatuses[index]
  },
  validation_removeNewLanguageValidation(this: ValidationStoreContext): void {
    const index = 'language/new_language'
    delete this.validationStatuses[index]
  },

  async validate_resource(this: ValidationStoreContext, {resource}: {resource: IResource}): Promise<IValidationStatus> {
    const validate = getOrCreateResourceValidator(useFlowStore().activeFlowContainer.specification_version)
    const key = `resource/${resource.uuid}`

    const isValid = validate(resource)

    validate.errors?.forEach(error => {
      if (error.keyword === 'pattern') {
        const index = extractResourceVariantIndex(error.dataPath)
        if (index !== undefined) {
          const {content_type: contentType} = resource.values[index]

          if (contentType === 'AUDIO') {
            error.keyword = 'pattern-ivr'
          }
        }
      }
    })

    const orphanResourceUuids: IBlock['uuid'][] = useFlowStore().orphanResourceUuidsOnActiveFlow as IBlock['uuid'][]
    this.validationStatuses[key] = ({
      isValid,
      ajvErrors: getLocalizedAjvErrors(key, validate.errors),
      type: 'resource',
      context: {
        isOrphanResource: orphanResourceUuids.includes(resource.uuid),
      },
      invalidCounterBy: await this.computeInvalidResourcesBy({errors: validate.errors, resource}),
    })

    this.cleanBackendAjvErrorsBasedOnFrontend({
      type: 'resource',
      id: resource.uuid,
      frontendAjvErrors: validate.errors,
    })

    debugValidationStatus(this.validationStatuses[key], 'resource validation status')
    return this.validationStatuses[key]
  },

  /**
   * Resources may have unsupported values, so we should only validate:
   * - values which correspond to supported modes (provided by user)
   * - values which correspond to supported content type: ['TEXT', 'AUDIO'] (hard coded in UI, see ResourceEditor component)
   * - values which correspond to supported languages
   *
   */
  async validate_resourcesOnSupportedValues(
    this: ValidationStoreContext,
    {resources, supportedModes, supportedLanguages}: {resources: IResource[], supportedModes: SupportedMode[], supportedLanguages: ILanguage[]},
  ): Promise<void> {
    if (!resources) {
      return
    }

    const resourcesWithSupportedValues = map(resources, (resource: IResource) => {
      const resourceWithNewValues = cloneDeep(resource)
      // only get values having supported modes and values which content type is supported by the UI
      resourceWithNewValues.values = filter(
        resource.values,
        (v) => {
          const hasSupportedLang = includes(map(supportedLanguages, 'id'), v.language_id)
          const isChoiceResource = v.mime_type === this.choiceMimeType
          const hasSupportedMode = !isEmpty(intersection(supportedModes, v.modes))
          const hasContentType = includes([SupportedContentType.TEXT, SupportedContentType.AUDIO], v.content_type)

          return isChoiceResource || (hasSupportedLang && hasSupportedMode && hasContentType)
        },
      )

      return resourceWithNewValues
    })

    await Promise.all(
      each(resourcesWithSupportedValues, async (currentResource) => {
        await this.validate_resource({resource: currentResource})
      }),
    )
  },

  /**
   * Compute how many resources are invalid and key them by mode and languageId
   * eg:
   * - if we have 02 languages FR, EN, 03 modes SMS, USSD, IVR, the 1st mode has a content on the 1st language
   * - then, we expect {"mode":{"SMS":1,"USSD":2,"IVR":2},"languageId":{"FR":2,"EN":3}}
   *
   * @param getters
   * @param rootGetters
   * @param errors
   * @param resource
   */
  async computeInvalidResourcesBy(
    this: ValidationStoreContext,
    {errors, resource}: {errors: ErrorObject[] | null, resource: IResource},
  ): Promise<IInvalidResourcesCounterBy> {
    const invalidCounterByMode: {[key: string]: number} = {}
    const invalidCounterByLang: {[key: string]: number} = {}

    const activeFlow = useFlowStore().activeFlow as IFlow
    const flowLanguageIds = activeFlow.languages.map(language => language.id)
    const flowModes = activeFlow.supported_modes

    errors
      ?.map(error => extractResourceVariantIndex(error.dataPath))
      .filter(isNotUndefined)
      .map(invalidVariantIndex => resource.values[invalidVariantIndex])
      .filter(invalidVariant => invalidVariant.mime_type !== this.choiceMimeType)

      .forEach(invalidVariant => {
        const languageId = invalidVariant.language_id
        const mode = invalidVariant.modes[0]
        if (!flowLanguageIds.includes(languageId) || !flowModes.includes(mode)) {
          console.warn('A resource variant exists that has unsupported mode or language:', invalidVariant)
          return
        }
        update(invalidCounterByMode, mode, (count: number) => (count ? count + 1 : 1))
        update(invalidCounterByLang, languageId, (count: number) => (count ? count + 1 : 1))
      })

    return {
      mode: invalidCounterByMode,
      languageId: invalidCounterByLang,
    } as IInvalidResourcesCounterBy
  },
}

export const useValidationStore = defineStore('validation', {
  state: stateFactory,
  getters: validationGetters,
  actions: {
    ...validationMutations,
    ...validationActions,
  },
})

export type ValidationStore = ReturnType<typeof useValidationStore>

export default useValidationStore
export * from './validationHelpers'
