import {ILanguage} from '@floip/flow-runner/dist/flow-spec/ILanguage'
import {defineStore} from 'pinia'
import {IBlock, IContainer, IContext} from '@floip/flow-runner'
import {cloneDeep, difference, differenceWith, find, findIndex, get, isEmpty, isEqual, join, keys, reject, set, uniq} from 'lodash'
import {ErrorObject} from 'ajv'
import Lang from '@/lib/filters/lang'
import {IContactPropertyMultipleChoice} from '../block-types/Core_SetContactPropertyStore.model'
import {IGroupOption} from '../block-types/Core_SetGroupMembershipStore'
import {
  checkSingleFlowOnly,
  detectedGroupChanges,
  detectedLanguageChanges,
  detectedPropertyChanges,
  getGroupBlocks,
  getPropertyBlocks,
  updateResourcesForLanguageMatch,
} from '../utils/importHelpers'
import {useValidationStore} from '@/store/validation'
import {useTreesStore} from '@/store/trees/trees'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ImportStoreContext = IImportState & {$state: IImportState} & Record<string, any>

// AJV keywords considered as important errors which should block an import
const TRUE_AJV_ERROR_KEY_WORDS = ['required', 'additionalProperties', 'minItems', 'error', 'backend_error']
// AJV dataPath part considered as important errors which should block an import
const TRUE_AJV_ERROR_DATA_PATH_PART = [
  // scenario eg.: `keyword = 'pattern', dataPath = 'flow/0/uuid'`
  'uuid',
]

export const getters = {
  hasSomethingToImport: (state: IImportState) => !isEmpty(state.flowJsonText),
  languagesMissing: (state: IImportState) => !isEmpty(state.missingLanguages),
  propertiesMissing: (state: IImportState) => !isEmpty(state.missingProperties),
  groupsMissing: (state: IImportState) => !isEmpty(state.missingGroups),
  isSafeToImport(this: ImportStoreContext): boolean {
    return Array.isArray(this.containerImportValidationTrueErrors)
      && this.containerImportValidationTrueErrors.length === 0
      && this.languagesMissing === false
      && this.propertiesMissing === false
      && this.groupsMissing === false
  },
  hasWarnings(this: ImportStoreContext): boolean {
    return this.containerImportValidationWarningErrors !== undefined
      && this.containerImportValidationWarningErrors.length > 0
  },
  containerImportValidationTrueErrors(this: ImportStoreContext): ErrorObject[] {
    return this.containerImportValidationErrors?.filter(
    (ajvError: ErrorObject) => TRUE_AJV_ERROR_KEY_WORDS.includes(ajvError.keyword)
      || TRUE_AJV_ERROR_DATA_PATH_PART.some((pathPart) => ajvError.dataPath.includes(pathPart)),
    )
  },
  containerImportValidationWarningErrors(this: ImportStoreContext): ErrorObject[] {
    return this.containerImportValidationErrors?.filter(
    (ajvError: ErrorObject) => !TRUE_AJV_ERROR_KEY_WORDS.includes(ajvError.keyword)
      && !TRUE_AJV_ERROR_DATA_PATH_PART.some((pathPart) => ajvError.dataPath.includes(pathPart)),
    )
  },
  containerImportValidationErrors(): ErrorObject[] {
    return useValidationStore().validationStatuses?.container_import?.ajvErrors ?? []
  },
}

export const mutations = {
  setUpdating(this: ImportStoreContext, updatingStatus: any) {
    this.updating = updatingStatus
  },
  baseReset(this: ImportStoreContext) {
    this.flowContainer = null
    this.flowJsonText = ''
    this.flowSpecVersion = undefined
    this.propertyBlocks = []
    this.groupBlocks = []
  },
  resetLanguageMatching(this: ImportStoreContext) {
    this.matchingLanguages = []
    this.missingLanguages = []
    this.existingLanguagesWithoutMatch = []
  },
  resetPropertyMatching(this: ImportStoreContext) {
    this.matchingLanguages = []
    this.blocksMissingProperties = {}
    this.missingProperties = []
    this.existingPropertiesWithoutMatch = []
  },
  resetGroupMatching(this: ImportStoreContext) {
    this.matchingGroups = []
    this.blocksMissingGroups = {}
    this.missingGroups = []
    this.existingGroupsWithoutMatch = []
  },
  addMissingLanguage(this: ImportStoreContext, language: any) {
    this.missingLanguages.push(language)
  },
  setMissingLanguages(this: ImportStoreContext, languages: any) {
    this.missingLanguages = languages
  },
  setMatchingLanguages(this: ImportStoreContext, languages: any) {
    this.matchingLanguages = languages
  },
  setExistingLanguagesWithoutMatch(this: ImportStoreContext, languages: any) {
    this.existingLanguagesWithoutMatch = languages
  },
  /**
   * Set languages for the 1st flow
   * Imports can only contain 01 flow.
   * @param languages
   */
  setImportedFlowLanguages(this: ImportStoreContext, languages: any) {
    if (this.flowContainer) {
      this.flowContainer.flows[0].languages = languages
    } else {
      throw new Error('flowContainer is not set')
    }
  },
  /**
   * Set resources for the 1st flow
   * Imports can only contain 01 flow.
   * @param resources
   */
  setImportedFlowResources(this: ImportStoreContext, resources: any) {
    if (this.flowContainer) {
      this.flowContainer.flows[0].resources = resources
    } else {
      throw new Error('flowContainer is not set')
    }
  },
  addFlowLanguage(this: ImportStoreContext, language: any) {
    if (this.flowContainer) {
      this.flowContainer.flows[0].languages.push(language)
    } else {
      throw new Error('flowContainer is not set')
    }
  },
  setFlowJsonText(this: ImportStoreContext, text: any) {
    this.flowJsonText = text
  },
  setFlowContainer(this: ImportStoreContext, flowContainer: any) {
    this.flowContainer = flowContainer
  },
  setFlowContainerBlocks(this: ImportStoreContext, blocks: any) {
    if (this.flowContainer) {
      set(this.flowContainer as object, 'flows[0].blocks', blocks)
    }
  },
  setFlowSpecVersion(this: ImportStoreContext, version: any) {
    this.flowSpecVersion = version
  },
  setGroupBlocks(this: ImportStoreContext, groupBlocks: any) {
    this.groupBlocks = groupBlocks
  },
  setPropertyBlocks(this: ImportStoreContext, propertyBlocks: any) {
    this.propertyBlocks = propertyBlocks
  },
  setBlocksMissingProperties(this: ImportStoreContext, blocksMissingProperties: any) {
    this.blocksMissingProperties = blocksMissingProperties
  },
  setMissingProperties(this: ImportStoreContext, missingProperties: any) {
    this.missingProperties = missingProperties
  },
  setMatchingProperties(this: ImportStoreContext, matchingProperties: any) {
    this.matchingProperties = matchingProperties
  },
  setExistingPropertiesWithoutMatch(this: ImportStoreContext, existingPropertiesWithoutMatch: any) {
    this.existingPropertiesWithoutMatch = existingPropertiesWithoutMatch
  },
  setBlocksMissingGroups(this: ImportStoreContext, blocksMissingGroups: any) {
    this.blocksMissingGroups = blocksMissingGroups
  },
  setMissingGroups(this: ImportStoreContext, missingGroups: any) {
    this.missingGroups = missingGroups
  },
  setMatchingGroups(this: ImportStoreContext, matchingGroups: any) {
    this.matchingGroups = matchingGroups
  },
  setExistingGroupsWithoutMatch(this: ImportStoreContext, existingGroupsWithoutMatch: any) {
    this.existingGroupsWithoutMatch = existingGroupsWithoutMatch
  },
}

export const actions = {
  async setFlowJson(this: ImportStoreContext, value: string) {
    useValidationStore().resetValidationStatuses({key: 'container_import'})
    this.setFlowJsonText(value)
    let flowContainer
    try {
      // check valid json
      flowContainer = JSON.parse(this.flowJsonText)
    } catch (e) {
      this.resetLanguageMatching()
      this.resetPropertyMatching()
      this.resetGroupMatching()
    }

    const hasProgrammaticError = await this.validate_containerImportWithProgrammaticLogic({
      key: 'container_import',
      flowContainer,
    })
    if (hasProgrammaticError === false) {
      return
    } else {
      const validationErrors = await useValidationStore().validate_containerImport({flowContainer})

      if (flowContainer !== undefined) {
        this.setFlowSpecVersion(flowContainer?.specification_version)
      }
    }

    if (this.isSafeToImport === false) {
      return
    }

    //We know it's valid JSON at least. Let's display it correctly formatted
    this.setFlowJsonText(JSON.stringify(flowContainer, null, 2))

    // Try to fix the imported container
    const oldFlowContainer = cloneDeep(this.flowContainer)
    const newFlowContainer = cloneDeep(flowContainer)
    this.setFlowContainer(flowContainer)

    if (detectedLanguageChanges({flowContainer: newFlowContainer, oldFlowContainer})) {
      await this.tryToFixLanguages(this.flowContainer)
    }
    // matching on "property_key" == "name" in builder.config.json
    const newPropertyBlocks = getPropertyBlocks(flowContainer)
    if (detectedPropertyChanges({newPropertyBlocks, oldPropertyBlocks: this.propertyBlocks})) {
      this.setPropertyBlocks(newPropertyBlocks)
      await this.tryToFixProperties(this.propertyBlocks)
    }
    // matching on "group_key" == "id" in builder.config.json
    const newGroupBlocks = getGroupBlocks(flowContainer)
    if (detectedGroupChanges({newGroupBlocks, oldGroupBlocks: this.groupBlocks})) {
      this.setGroupBlocks(newGroupBlocks)
      await this.tryToFixGroups(this.groupBlocks)
    }
    this.setFlowJsonText(JSON.stringify(this.flowContainer, null, 2))
  },
  async validate_containerImportWithProgrammaticLogic(
    this: ImportStoreContext,
    {key, flowContainer}: { key: string, flowContainer: IContainer },
  ): Promise<Boolean> {
    const dataPath = '/container'
    // we provide a keyword 'error' in ajvError to tell our error handler this should not be ignored (not like `pattern` keyword)
    const keyword = 'error'
    if (flowContainer === undefined) {
      useValidationStore().pushAjvErrorToValidationStatuses({
        key,
        ajvError: {dataPath, keyword, message: Lang.trans('flow-builder-validation.invalid-json-provided')} as ErrorObject,
      })
      return false
    } else {
      let isValid = true
      // We have a valid json file
      if (flowContainer.flows === undefined || flowContainer.flows?.length === 0) {
        useValidationStore().pushAjvErrorToValidationStatuses({
          key,
          ajvError: {dataPath, keyword, message: Lang.trans('flow-builder-validation.container-flow-is-empty')} as ErrorObject,
        })
        isValid = false
      }

      const supportedSpecVersions = useTreesStore().supportedFlowSpecVersionsForImport
      if (supportedSpecVersions === undefined
        || !Array.isArray(supportedSpecVersions)) {
        throw new Error('Please set the supportedFlowSpecVersionsForImport in flow config')
      }

      if (supportedSpecVersions.includes(flowContainer.specification_version) === false) {
        useValidationStore().pushAjvErrorToValidationStatuses({
          key,
          ajvError: {
            dataPath,
            keyword,
            message: `${Lang.trans('flow-builder-validation.non-supported-spec-version')}: ${flowContainer.specification_version}`,
          } as ErrorObject,
        })
        isValid = false
      }

      const uploadedBlockTypes = uniq(get(flowContainer, 'flows[0].blocks', []).map((block: IBlock) => block.type))
      const unsupportedBlockClasses = difference(uploadedBlockTypes, useTreesStore().blockClasses)
      if (!isEmpty(unsupportedBlockClasses) === true) {
        const unsupportedBlockClassesList = join(unsupportedBlockClasses, ', ')
        useValidationStore().pushAjvErrorToValidationStatuses({
          key,
          ajvError: {
            dataPath,
            keyword,
            message: `${Lang.trans('flow-builder-validation.unsupported-blocks-detected')}: ${unsupportedBlockClassesList}`,
          } as ErrorObject,
        })
        isValid = false
      }
      return isValid
    }
    return true
  },
  async tryToFixLanguages(this: ImportStoreContext, flowContainer: IContext) {
    const uploadLanguages: ILanguage[] = get(flowContainer, 'flows[0].languages', [])
    const matchingLanguages: ILanguage[] = []
    if (uploadLanguages) {
      uploadLanguages.forEach((language) => {
        const matchingLanguage = find(useTreesStore().languages, (orgLanguage) => isEqual(orgLanguage, language))
        if (!matchingLanguage) {
          // Unlike the others we don't reset this.
          // A previously unmatched language can only be fixed by updating or adding a language
          this.addMissingLanguage(language)
        } else {
          matchingLanguages.push(language)
        }
      })
      this.setMatchingLanguages(matchingLanguages)
      // Update the languages so we use the org settings for things like id and orgId
      this.setImportedFlowLanguages(this.matchingLanguages)
      this.setExistingLanguagesWithoutMatch(differenceWith(useTreesStore().languages, this.matchingLanguages, isEqual))
    }
  },
  async tryToFixProperties(this: ImportStoreContext, newPropertyBlocks: IBlock[]) {
    const matchingProperties: IContactPropertyMultipleChoice[] = []
    const blocksMissingProperties = cloneDeep(this.blocksMissingProperties)
    newPropertyBlocks.forEach((propertyBlock) => {
      const propertyIdentifier = get(propertyBlock, 'config.set_contact_property.property_key')
      if (propertyIdentifier) {
        const matchingProperty = find(useTreesStore().subscriberPropertyFields, (orgProperty) => isEqual(orgProperty.name, propertyIdentifier))
        if (!matchingProperty) {
          // Unlike the others we don't reset this.
          // A previously unmatched property can only be fixed by updating or adding a language
          //
          // Name is all we can get when there isn't a match
          // ...as the block sidebar gets the actual displayLabel by matching
          if (!get(blocksMissingProperties, propertyIdentifier)) {
            blocksMissingProperties[propertyIdentifier] = []
          }
          blocksMissingProperties[propertyIdentifier].push(propertyBlock.uuid)
        } else {
          matchingProperties.push(matchingProperty)
        }
      }
    })
    this.setBlocksMissingProperties(blocksMissingProperties)

    this.setMissingProperties(
      keys(this.blocksMissingProperties).map((propertyIdentifier) => ({
        name: propertyIdentifier,
        blockIds: this.blocksMissingProperties[propertyIdentifier],
      })),
    )
    this.setMatchingProperties(matchingProperties)
    // Update the languages so we use the org settings for things like id and orgId
    this.setExistingPropertiesWithoutMatch(differenceWith(useTreesStore().subscriberPropertyFields, this.matchingProperties, isEqual))
  },

  async tryToFixGroups(this: ImportStoreContext, newGroupBlocks: IBlock[]) {
    const matchingGroups: IGroupOption[] = []
    const blocksMissingGroups = cloneDeep(this.blocksMissingGroups)
    newGroupBlocks.forEach((groupBlock) => {
      const groupIdentifier = get(groupBlock, 'config.group_key')
      const groupName = get(groupBlock, 'config.group_name')
      if (groupIdentifier) {
        const matchingGroup = find(useTreesStore().groups, (orgGroup) => (isEqual(orgGroup.id, groupIdentifier)
          && isEqual(orgGroup.name, groupName)))
        if (!matchingGroup) {
          // Unlike the others we don't reset this.
          // A previously unmatched group can only be fixed by updating or adding a language
          if (!get(blocksMissingGroups, groupIdentifier)) {
            blocksMissingGroups[groupIdentifier] = {group_name: groupName, blockIds: []}
          }
          blocksMissingGroups[groupIdentifier].blockIds.push(groupBlock.uuid)
        } else {
          matchingGroups.push(matchingGroup)
        }
      }
    })
    this.setBlocksMissingGroups(blocksMissingGroups)

    this.setMissingGroups(
      keys(this.blocksMissingGroups).map((groupIdentifier) => ({id: groupIdentifier, ...this.blocksMissingGroups[groupIdentifier]})),
    )
    this.setMatchingGroups(matchingGroups)
    // Update the languages so we use the org settings for things like id and orgId
    this.setExistingGroupsWithoutMatch(differenceWith(useTreesStore().groups, this.matchingGroups, isEqual))
  },
  matchLanguage(this: ImportStoreContext, {oldLanguage, matchingNewLanguage}: {oldLanguage: ILanguage, matchingNewLanguage: ILanguage}) {
    this.addFlowLanguage(matchingNewLanguage)
    this.setImportedFlowResources(
      updateResourcesForLanguageMatch(get(this.flowContainer, 'flows.0.resources', []), oldLanguage.id, matchingNewLanguage.id),
    )
    this.setFlowJsonText(JSON.stringify(this.flowContainer, null, 2))
    this.setMissingLanguages(reject(this.missingLanguages, (language) => isEqual(language, oldLanguage)))
    this.tryToFixLanguages(this.flowContainer)
  },
  matchProperty(this: ImportStoreContext, {oldProperty, matchingNewProperty}: {oldProperty: {name: string, blockIds: string[]}, matchingNewProperty: {name: string}}) {
    const blocks = cloneDeep(get(this.flowContainer, 'flows[0].blocks'))
    if (!blocks) {
      return
    }
    oldProperty.blockIds.forEach((blockId: string) => {
      const blockIndex = findIndex(blocks, (block: IBlock) => block.uuid === blockId)
      if (blockIndex < 0) {
        return
      }
      set(blocks, `${blockIndex}.config.set_contact_property.property_key`, matchingNewProperty.name)
    })
    this.setFlowContainerBlocks(blocks)
    this.setFlowJsonText(JSON.stringify(this.flowContainer, null, 2))
    // missingProperties gets updated again when we validate below
    const newBlocksMissingProperties: { [key: string]: string[] } = {}
    this.setBlocksMissingProperties(keys(this.blocksMissingProperties).reduce((newBlocksMissingProperties, propertyIdentifier) => {
      if (oldProperty.name !== propertyIdentifier) {
        newBlocksMissingProperties[propertyIdentifier] = this.blocksMissingProperties[propertyIdentifier]
      }
      return newBlocksMissingProperties
    }, newBlocksMissingProperties))
    this.setPropertyBlocks(getPropertyBlocks(this.flowContainer as IContext))
    this.tryToFixProperties(this.propertyBlocks)
  },
  matchGroup(this: ImportStoreContext, {oldGroup, matchingNewGroup}: {oldGroup: {id: string, blockIds: string[]}, matchingNewGroup: IGroupOption}) {
    const blocks = cloneDeep(get(this.flowContainer, 'flows[0].blocks'))
    if (!blocks) {
      return
    }
    oldGroup.blockIds.forEach((blockId: string) => {
      const blockIndex = findIndex(blocks, (block: IBlock) => block.uuid === blockId)
      if (blockIndex < 0) {
        return
      }
      set(blocks, `${blockIndex}.config.group_key`, matchingNewGroup.id)
      set(blocks, `${blockIndex}.config.group_name`, matchingNewGroup.name)
    })
    this.setFlowContainerBlocks(blocks)
    this.setFlowJsonText(JSON.stringify(this.flowContainer, null, 2))
    // missingGroups gets updated again when we validate below
    const newBlocksMissingGroups: { [key: string]: { group_name: string, blockIds: string[] } } = {}
    this.setBlocksMissingGroups(keys(this.blocksMissingGroups).reduce((newBlocksMissingGroups, groupIdentifier) => {
      if (oldGroup.id !== groupIdentifier) {
        newBlocksMissingGroups[groupIdentifier] = this.blocksMissingGroups[groupIdentifier]
      }
      return newBlocksMissingGroups
    }, newBlocksMissingGroups))
    this.setGroupBlocks(getGroupBlocks(this.flowContainer as IContext))
    this.tryToFixGroups(this.groupBlocks)
  },
}

export interface IImportState {
  matchingLanguages: ILanguage[],
  missingLanguages: ILanguage[],
  existingLanguagesWithoutMatch: ILanguage[],
  blocksMissingProperties: { [key: string]: string[] },
  missingProperties: { name: string, blockIds: string[] }[],
  matchingProperties: IContactPropertyMultipleChoice[],
  existingPropertiesWithoutMatch: IContactPropertyMultipleChoice[],
  blocksMissingGroups: { [key: string]: { group_name: string, blockIds: string[] } },
  missingGroups: { id: string, group_name: string, blockIds: string[] }[],
  matchingGroups: IGroupOption[],
  existingGroupsWithoutMatch: IGroupOption[],
  flowContainer: IContext | null,
  flowJsonText: string,
  flowSpecVersion: string | undefined,
  propertyBlocks: IBlock[],
  groupBlocks: IBlock[],
  updating: boolean,
}

export const stateFactory = (): IImportState => ({
  matchingLanguages: [],
  missingLanguages: [],
  existingLanguagesWithoutMatch: [],
  blocksMissingProperties: {},
  missingProperties: [],
  matchingProperties: [],
  existingPropertiesWithoutMatch: [],
  blocksMissingGroups: {},
  missingGroups: [],
  matchingGroups: [],
  existingGroupsWithoutMatch: [],
  flowContainer: null,
  flowJsonText: '',
  flowSpecVersion: undefined,
  propertyBlocks: [],
  groupBlocks: [],
  updating: false,
})

export const useImportStore = defineStore('flow/import', {
  state: stateFactory,
  getters,
  actions: {
    ...mutations,
    ...actions,
  },
})

export type ImportStore = ReturnType<typeof useImportStore>

export default useImportStore
