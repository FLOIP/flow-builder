import axios from 'axios'
import lodash, {get, set} from 'lodash'

import {routeFrom} from '@/lib/mixins/Routes'
import {defineStore} from 'pinia'
import {legacyContext} from '@/store/legacy-context'
import {toPiniaActions} from '@/store/pinia-actions'
import {useAppContextStore} from '@/store/app-context'
import {useAudioStore} from '@/store/trees/audio'

import flow from 'lodash/fp/flow'
import pickBy from 'lodash/fp/pickBy'
import _every from 'lodash/fp/every'
import {bootstrapLegacyGlobalDependencies} from './bootstrap-legacy-global-dependencies'

const every = _every.convert({cap: false})

class ValidationError extends Error {
  constructor(validationResults) {
    super()
    this.validationResults = validationResults
  }
}

const legacyModule = {
  state() {
    return {
      tree: null,
      ui: {
        isConfigured: false,
        audioFiles: null,
        callCenterQueues: null,
        previousTreeJson: null,
        /** @note - `validationResults` has two states:
         *            (1) `null` - indicating we have yet to save the tree since loading the page
         *            (2) non-null or `[]` - indicating the tree has been saved and has gone through server-side validation */
        // todo: this is an empty list on page load, and shouldn't be?
        validationResults: null,
        originalTreeJsonValidationResults: null,
        selectedBlock: null,
        designerWorkspaceHeight: 1400,
        currentZoom: 1,
        treeUpdateConflict: null,
        enabledFeatures: [
          /** @see \Voto5\Http\Controllers\V3TreesController::get_editTree */
        ],
        isSaveCurrentlyInProgress: false,
        isEditable: true,
        subscriberPropertyFields: [],
        blockTags: [],
        supportedFlowSpecVersionsForImport: undefined,
      },
    }
  },

  getters: {
    isConfigured: ({ui}) => ui.isConfigured,
    isFeatureCallCenterQueuesEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'callCenterQueues'),
    isFeatureCallToRecordEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'callToRecord'),
    isFeatureMultimediaUploadEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'multimediaUpload'),
    isFeatureAddSubscriberPropertyFieldEnabled: ({ui}) => lodash.find(
      ui.enabledFeatures,
      (feature) => feature === 'addSubscriberPropertyField',
    ),
    isFeatureFloipPushEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'floipPush'),
    isFeatureTreeSaveEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'treeSave'),
    isFeatureAddLanguageOnImportEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'addLanguageOnImport'),
    isFeatureTreeSendEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'treeSend'),
    isFeatureTreeDuplicateEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'treeDuplicate'),
    isFeatureTreeViewVersionsEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'treeViewVersions'),
    isFeatureTreeDuplicateOfEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'treeDuplicateOf'),
    isResourceViewerEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'resourceViewer'),
    isFeatureUpdateInteractionTotalsEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'updateInteractionTotals'),
    isFeatureAudioUploadEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'audioUpload'),
    isFeatureSimulatorEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'simulator'),
    isFeatureViewResultsEnabled: ({ui}) => lodash.find(ui.enabledFeatures, (feature) => feature === 'viewResults'),

    hasCreateFlowTitle: ({ui}) => lodash.get(ui, 'pages.createFlow.hasPageTitle', true),
    hasImportFlowTitle: ({ui}) => lodash.get(ui, 'pages.importFlow.hasPageTitle', true),

    hasToolbarFlowTitle: ({ui}) => lodash.get(ui, 'toolbar.hasFlowTitle', true),
    hasToolbarHomeButton: ({ui}) => lodash.get(ui, 'toolbar.hasHomeButton', true),
    hasToolbarNewFlowButton: ({ui}) => lodash.get(ui, 'toolbar.hasNewFlowButton', true),
    hasToolbarExportButton: ({ui}) => lodash.get(ui, 'toolbar.hasExportButton', true),

    builderWidthAdjustment: ({ui}) => lodash.get(ui, 'pages.interactionDesigner.builderWidthAdjustment', 0),

    selectedBlock: ({tree, ui}) => lodash.find(get(tree, 'blocks', []), {jsKey: ui.selectedBlock}),

    subscriberPropertyFields: ({ui}) => lodash.get(ui, 'subscriberPropertyFields', []),

    subscriberPropertyFieldDataTypesMapping: ({ui}) => lodash.get(ui, 'subscriberPropertyFieldDataTypesMapping', {}),

    groups: ({ui}) => lodash.get(ui, 'groups', []),

    interactiveBlockClasses: ({ui}) => lodash.pickBy(ui.blockClasses, (value) => value.is_interactive),

    blockClasses: ({ui}) => lodash.keys(ui.blockClasses),

    supportedFlowSpecVersionsForImport: ({ui}) => ui.supportedFlowSpecVersionsForImport,

    interactiveBlocksInTree({tree}) {
      return lodash.filter(
        tree.blocks,
        (b) => lodash.includes(Object.keys(this.interactiveBlockClasses), b.type),
      )
    },

    isEditable: ({ui}) => !!ui.isEditable,

    // todo: trip a debounced version of this (for larger trees)
    // todo: which is faster lodash deep isEqual or JSON.stringify() ?
    hasChanges: ({tree, ui}) => ui.previousTreeJson !== JSON.stringify(tree),

    hasIssues({tree, ui}) {
      const {
        validationResults,
        originalValidationResults: validationResultsFromPageLoad,
        validationResults: hasSavedSinceLoad,
      } = ui

      return (hasSavedSinceLoad && !_.isEmpty(validationResults))
        || (!hasSavedSinceLoad && !_.isEmpty(validationResultsFromPageLoad))
        || !tree.blocks.length
    },

    isTreeSaving(state) {
      return state.ui.isSaveCurrentlyInProgress
    },

    hasClipboard: ({tree}) => tree.details.hasClipboard,

    isSelectedBlockSupportedForSummary({ui}) {
      const getters = this
      if (!getters.selectedBlock) {
        return false
      }
      return lodash.get(ui.blockClasses[getters.selectedBlock.type], 'isSummarizable', false)
    },

    canSelectedBlockSetSubscriberProperty({ui}) {
      const getters = this
      if (!getters.selectedBlock) {
        return false
      }
      return lodash.get(ui.blockClasses[getters.selectedBlock.type], 'canSetSubscriberProperty', false)
    },

    isBlockAvailableByBlockClass(state) {
      return lodash.mapValues(state.ui.blockClasses, (blockClass) => {
        const contentTypesToEnabledStatus = lodash.get(blockClass, 'isEnabledForContentType', [])

        return flow(
          pickBy((isEnabled, contentType) => state.tree.details[`has${lodash.startCase(contentType)}`]),
          every((isEnabled, contentType) => contentTypesToEnabledStatus[contentType]),
        )(contentTypesToEnabledStatus)
      })
    },

    // todo: is this an accurate inverse of trees::hasIssues from ResourceViewer ?
    isTreeValid(state) {
      return state.tree.blocks.length
        && !state.ui.originalTreeJsonValidationResults
        && lodash.isEmpty(state.ui.validationResults)
    },

    jsonValidationResults(state) {
      return state.ui.originalTreeJsonValidationResults
    },

    // Duplicating \Voto\Core\Trees\Tree::getTitle
    treeTitle: ({tree}) => tree.title || 'Untitled Tree',

    languages: ({ui}) => ui.languages || [],

    validationResults: ({ui}) => ui.validationResults,

    treeCreatedAt: ({tree}) => tree.createdAt.date,
    treeEditedAt: ({tree}) => tree.editedAt.date,
    treeUpdatedAt: ({tree}) => tree.updatedAt.date,

    supportedModes: ({ui}) => ui.supportedModes || [],
    defaultModes: ({ui}) => ui.defaultModes || [],
  },

  mutations: {
    addOrgLanguage(language) {
      const {ui} = this.$state
      const newLanguage = {...language}
      ui.languages.push(newLanguage)
    },

    setTreeSaving(isSaving) {
      const state = this.$state
      state.ui.isSaveCurrentlyInProgress = isSaving
    },

    // TODO: find a better place to put the configure, putting it inside trees store doesn't make sense
    configure({appConfig, builderConfig}) {
      const {ui} = this.$state
      const {
        app,
        __AUDIO__: audio,
        __TREES_UI__: uiOverrides,
        __APP__: appContext,
      } = bootstrapLegacyGlobalDependencies(appConfig, builderConfig)
      ui.isConfigured = true

      // expose permissions, etc (this used to be merged into the Vuex root state)
      lodash.merge(useAppContextStore().$state, appContext)
      lodash.merge(useAudioStore().$state, audio)

      // todo: audio recording feature is likely to be unavailable for standalone app - How do we want to isolate these?
      set(app, 'audioChoice.audioLibrary', audio.library)
      set(app, 'audioChoice.recorderList', audio.recording.recorders)

      lodash.merge(ui, lodash.merge(uiOverrides, {
        previousTreeJson: JSON.stringify(uiOverrides.originalTreeJson),
        validationResults: uiOverrides.originalValidationResults,
      }))
    },
    setWorkingTree({tree: treeData}) {
      const state = this.$state
      const tree = new app.Tree(treeData)
      /** @property app.tree
       *  @deprecated We'll only need this until we've eradicated references in legacy. */
      app.tree = tree
      state.tree = tree.attributes
    },

    setDesignerWorkspaceHeight({height}) {
      const {tree, ui} = this.$state
      ui.designerWorkspaceHeight = height
    },

    setSelectedBlock({jsKey}) {
      const {tree, ui} = this.$state
      ui.selectedBlock = jsKey || ''
    },

    deselectBlocks() {
      const {ui} = this.$state
      ui.selectedBlock = ''
    },

    updateTreeDetailsWith({key, value}) {
      const {tree, ui} = this.$state
      tree.details[key] = value
    },

    updateBlockCustomDataFor({jsKey, key, value}) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})
      block.customData[key] = value
    },

    updateBlockCustomDataWithNestedKeyFor({jsKey, nestedKey, value}) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})
      const customData = lodash.cloneDeep(block.customData)
      lodash.set(customData, nestedKey, value)
      block.customData = customData
    },

    updateBlockUiDataFor({jsKey, key, value}) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})
      block.uiData[key] = value
    },

    updateMaxNumericDigits({value}) {
      const {tree, ui} = this.$state
      const selectedBlock = lodash.find(tree.blocks, {jsKey: ui.selectedBlock})
      selectedBlock['customData.maxNumericDigits'] = value
    },

    updateBlockContentFor({
      type, langId, jsKey, value,
    }) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})
      // social has nested text content
      if (type === 'social') {
        if (!block.socialContent[langId]) {
          block.socialContent[langId] = {}
        }
        block.socialContent[langId]['text'] = value
      } else {
        block[`${type}Content`] = {
          ...block[`${type}Content`],
          ...{[langId]: value},
        }
      }
    },

    updateBlockFileContentFor({
      langId, jsKey, fileUrl, fileId, fileType, mimeType, contentType,
    }) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})

      const content = lodash.get(block, `${contentType}Content`)
      if (content[langId] === undefined) {
        content[langId] = {}
      }
      content[langId]['fileUrl'] = fileUrl
      content[langId]['fileId'] = fileId
      content[langId]['fileType'] = fileType
      content[langId]['mimeType'] = mimeType
    },

    updateBlockFileContentForAllLanguages({
      jsKey, fileUrl, fileId, fileType, mimeType, contentType,
    }) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})

      const content = lodash.get(block, `${contentType}Content`)

      content['allLanguagesFileUrl'] = fileUrl
      content['allLanguagesFileId'] = fileId
      content['allLanguagesFileType'] = fileType
      content['allLanguagesMimeType'] = mimeType
    },

    initBlockAutoGenStateFor({type, jsKey}) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})
      block[`${type}AutogenLangs`] = []
    },

    updateBlockAutoGenStateFor({
      type, langId, jsKey, value: enable,
    }) {
      const {tree, ui} = this.$state
      const block = lodash.find(tree.blocks, {jsKey})
      const i = block[`${type}AutogenLangs`].indexOf(+langId)
      const absent = i === -1

      if (enable) {
        absent && block[`${type}AutogenLangs`].push(+langId)
      } else {
        !absent && block[`${type}AutogenLangs`].splice(i, 1)
      }
    },

    updateReviewedStateFor({langId, jsKey, value}) {
      const {tree, ui} = this.$state
      const {customData: data} = lodash.find(tree.blocks, {jsKey})
      data.reviewed[langId] = value
    },

    updateIsEditable({value}) {
      const {ui} = this.$state
      ui.isEditable = value
    },

    addEnabledFeature({value}) {
      const {ui} = this.$state
      if (ui.enabledFeatures.indexOf(value) < 0) {
        ui.enabledFeatures.push(value)
      }
    },

    removeEnabledFeature({value}) {
      const {ui} = this.$state
      if (ui.enabledFeatures.indexOf(value) > -1) {
        ui.enabledFeatures = ui.enabledFeatures.filter((item) => item !== value)
      }
    },

    setContentTypeEnabled({contentType, isEnabled}) {
      const {tree} = this.$state
      tree[`has${lodash.upperFirst(contentType)}`] = +isEnabled
    },

    addSubscriberPropertyField({property}) {
      const {ui} = this.$state
      ui.subscriberPropertyFields.push(property)
    },

    addContactGroup({group}) {
      const {ui} = this.$state
      ui.groups.push(group)
    },

    setTreeUpdateConflictStatus({treeUpdateConflict}) {
      const state = this.$state
      state.ui.treeUpdateConflict = treeUpdateConflict
    },

    setInteractionTotals({interactionTotals}) {
      const state = this.$state
      state.ui['interactionTotals'] = interactionTotals
    },
  },

  actions: {
    async validateAndAddOrgLanguage({persistRoute, language}) {
      const {dispatch, commit} = legacyContext(this, {namespaced: false})
      const validationErrors = await dispatch('validation/validate_new_language', {language}, {root: true})
      if (!validationErrors.isValid) {
        return false
      }

      if (!persistRoute) {
        console.info('Language persistence route not configured correctly in builder.config.json. Falling back to vuex store')
        commit('addOrgLanguage', language)
        return language
      }
      try {
        const {data} = await axios.post(persistRoute, language)
        commit('addOrgLanguage', data)
        return language
      } catch (error) {
        console.info(`Server error persisting flow: "${get(error, 'response.data')}". Status: ${error.response.status}`)
        commit('flow/import/setFlowError', 'flow-builder.error-persisting-language', {root: true})
        return false
      }
    },
    async initializeTreeModel() {
      const {dispatch, state: {ui: {isTreeImport}}} = legacyContext(this, {namespaced: false})
      // Loaded on demand, as `require` did: both files attach themselves to globals when evaluated.
      await import('./10-trees-model')
      // todo: this is also included via `../public/dist/js/legacy/trees` on tree-builder
      //       but we don't include that beast in storybook b/c of global dependency hierarchy
      //       global lodash is the only dependency, and they magically attach themselves onto
      //       root self regardless of whether or not it's being managed by module loader.
      //       Odd behaviour, but works out in this case.
      await import('./12-trees-helpers')

      isTreeImport
        ? dispatch('initializeTreeModelFromImport')
        : dispatch('initializeTreeModelFromOriginalTreeJson')
    },

    // @note - these are the only actions that are outside the realm of an existing tree.
    initializeTreeModelFromOriginalTreeJson() {
      const {commit, dispatch, state: {ui}} = legacyContext(this, {namespaced: false})
      commit('setWorkingTree', {tree: ui.originalTreeJson})
      // => this kinda sucks, because now we're dispatching vuex notifications for all these upgrades
      dispatch('upgradeTreeModel')
    },

    initializeTreeModelFromImport() {
      const {commit, dispatch, state: {ui}} = legacyContext(this, {namespaced: false})
      const schema = app.Tree.createJsonSchemaFor(
        _.pluck(ui.languages, 'id'),
        _.keys(ui.blockClasses),
      )
      const tree = app.Tree._mergeAndSanitizeImportedInto(ui.originalTreeJson, ui.importTreeJson)

      try {
        app.Tree.validateTreeData(tree, schema)
        console.debug('Tree validation succeeded!')

        commit('setWorkingTree', {tree})
        // todo: this kinda sucks, because now we're dispatching vuex notifications for all these upgrades
        dispatch('upgradeTreeModel')
        dispatch('attemptImportPersistence')
      } catch (validation) {
        console.error('Tree validation failed!', validation)
        ui.originalTreeJsonValidationResults = validation
        // default initialization solely because a tree is prerequisite to continuation
        dispatch('initializeTreeModelFromOriginalTreeJson')
      }
    },

    async attemptImportPersistence() {
      const {
        dispatch, state: {
          ui, ui: {
            isTreeImport,
            originalTreeJsonValidationResults,
          },
        },
      } = legacyContext(this, {namespaced: false})
      const hasImportValidationErrors = !!originalTreeJsonValidationResults
      if (!isTreeImport || hasImportValidationErrors) {
        return
      }

      // persist imported tree with valid json
      const validationResults = await dispatch('attemptSaveTree')
      console.debug('Tree import save validation results', validationResults)
      // hook into validation rendering that happens once view is initialized
      ui.originalValidationResults = validationResults
    },

    // Hoist data to adhere to latest expectations
    upgradeTreeModel() {
      app.tree.upgrade()
    },

    discoverTallestBlockForDesignerWorkspaceHeight({buffer = 350, aboveTallest}) {
      const {commit, dispatch, state} = legacyContext(this, {namespaced: false})
      const
        initialHeight = aboveTallest ? app.tree.getTallestBlockPosition() : 0
      const minHeight = 1000
      const height = Math.max(buffer + initialHeight, minHeight)

      commit('setDesignerWorkspaceHeight', {height})
    },

    uiChanged({msg}) {
      const context = legacyContext(this, {namespaced: false})
      console.log('app.ui.change [via vuex.trees.uiChanged]', msg)
    },

    async attemptSaveTree() {
      const {dispatch, getters: {hasChanges, isFeatureTreeSaveEnabled}, state: {ui}} = legacyContext(this, {namespaced: false})
      if (!ui.isEditable || !hasChanges) {
        console.info('trees', 'Decided against unnecessary tree save!')
        // non-promise response implies no in-flight request -- aka no-op.
        return
      }

      if (!isFeatureTreeSaveEnabled) {
        console.info('Feature `treeSave` is disabled')
        return
      }

      /*
       * todo: we can't double-chain our jQuery adapter, unless we put more time into it -- then-ing off jQuery adapted
       *    results in another raw jQuery promise :P
       * todo: debounce this?
       */
      const {app} = global

      try {
        await dispatch('validateTree')
        dispatch('saveTree')
      } catch (error) {
        if (error instanceof ValidationError) {
          app.dataControl._setValidationResultsForUI(error.validationResults)
        } else {
          throw error
        }
      }
    },

    async saveTree() {
      // todo: we still need a timer for this on data change -- can this be done on a watcher rather than polling?
      const {app} = global
      await app.dataControl.send()
    },

    /**
     * Calls the supplied/injected validation function from __TREE_FEATURES__.validation.validate(), and returns the
     * array of validation results. This function is a pure function, and does not make changes to external data.
     *
     * @param dispatch
     * @param tree
     * @throws ValidationError If the validation fails, ValidationError will be thrown, which contains the
     *            ValidationResults
     * @returns {Promise<array>} a Promise that will return an array of the validation results.
     */
    async validateTree() {
      const {dispatch, state: {tree}} = legacyContext(this, {namespaced: false})
      const validate = lodash.get(global.__TREE_FEATURES__, 'validation.validate')
      if (validate) {
        await validate(tree)
      } else {
        await dispatch('validateFloipFlow')
      }
    },

    /**
     * Default Floip validation. If you want Floip Core validation to be run, your
     * __TREE_FEATURES__.validation.validate() function should call this one and add it's results to the value
     * returned from __TREE_FEATURES__.validation.validate(). This function is a pure function, and does not make
     * changes to external data.
     *
     * @throws ValidationError If the validation fails, ValidationError will be thrown, which contains the
     *            ValidationResults
     * @returns {Promise<array>} a Promise that will return an array of the validation results.
     */
    async validateFloipFlow() {
      /* TODO: (https://viamoinc.atlassian.net/browse/VMO-685) Create default FLOIP CORE Flow validation here and
       *   uncomment the below line after adding an implementation */
      // throw new ValidationError([])
    },

    setDefaultBlockRepeatValues({jsKey, values: defaults}) {
      const {commit, dispatch, state: {tree}} = legacyContext(this, {namespaced: false})
      const block = lodash.find(tree.blocks, {jsKey})

      for (const key in defaults) {
        !(key in block.customData) && commit('updateBlockCustomDataFor', {jsKey, key, value: defaults[key]})
      }
    },

    updateTextContent({
      type, jsKey, langId, value, disableAutoGen,
    }) {
      const {commit} = legacyContext(this, {namespaced: false})
      commit('updateBlockContentFor', {
        type, jsKey, langId, value,
      })
      commit('updateBlockAutoGenStateFor', {
        type, jsKey, langId, value: !disableAutoGen,
      })
      commit('updateReviewedStateFor', {jsKey, langId, value: false})
    },

    setContentFromQuestionText({jsKey}) {
      const {commit, dispatch, state: {tree}} = legacyContext(this, {namespaced: false})
      const block = lodash.find(tree.blocks, {jsKey})

      let generatedText = block.customData.title
      let isFirst
      let maxDigits

      // todo: Let's not hand-roll pluralization — https://laravel.com/docs/5.4/localization#pluralization
      const grammar = {
        EN: {
          starter: 'Reply ',
          connector: ' for ',
          separator: ', ',
          conclusion: '.',
          numericStart: 'Reply with up to ',
          numericEndPlural: ' digits.',
          numericEndSingular: ' digit.',
          validationCode: 'Please reply with your unique code',
        },
      }

      if (tree.details.hasSms || tree.details.hasUssd || tree.details.hasSocial || tree.details.hasClipboard) {
        // todo: push these customizations into custom handlers on particular block types
        if (block.type == 'MultipleChoiceQuestionBlock' || block.type == 'CollaborativeFilteringRatingBlock') {
          generatedText += ` ${grammar.EN.starter}`
          isFirst = 1

          // choices values

          block.customData.choices.forEach((choice, index) => {
            if (isFirst != 1) {
              generatedText += grammar.EN.separator
            }
            generatedText += _.parseInt(index + 1) + grammar.EN.connector + choice
            isFirst = 0
          })

          generatedText += grammar.EN.conclusion
        } else if (block.type == 'LocationBlock') {
          generatedText += ` ${grammar.EN.starter}`
          isFirst = 1

          // this is likely choice's name prop

          block.customData.choices.forEach((choice, index) => {
            // choiceResponse = $('#' + $(e).attr('id') + '_primaryoption').val()
            if (isFirst != 1) {
              generatedText += grammar.EN.separator
            }

            generatedText += _.parseInt(index + 1) + grammar.EN.connector + choice.name
            isFirst = 0
          })

          generatedText += grammar.EN.conclusion
        } else if (block.type == 'NumericQuestionBlock') {
          maxDigits = lodash.get(block, 'customData.maxNumericDigits')
          if (!maxDigits) {
            maxDigits = 3
          }

          if (maxDigits == '1') {
            generatedText += ` ${grammar.EN.numericStart}${maxDigits}${grammar.EN.numericEndSingular}`
          } else {
            generatedText += ` ${grammar.EN.numericStart}${maxDigits}${grammar.EN.numericEndPlural}`
          }
        } else if (block.type == 'IdValidationBlock') {
          generatedText = grammar.EN.validationCode
        }

        lodash.forEach(['sms', 'ussd', 'social', 'clipboard'], (contentType) => {
          if (tree.details[`has${lodash.upperFirst(contentType)}`] && block[`${contentType}AutogenLangs`].length) {
            _.each(block[`${contentType}AutogenLangs`], (languageId) => {
              dispatch('updateTextContent', {
                type: contentType,
                jsKey: block.jsKey,
                langId: languageId,
                value: generatedText,
              })

              dispatch('uiChanged', `Updated ${contentType} Content with auto-gen text: ${generatedText}`)
            })
          }
        })
      }
    },

    setBlockNumConnections({value: newNumConnections, jsKey}) {
      const {commit, dispatch, state} = legacyContext(this, {namespaced: false})
      console.debug('vuex.trees', 'setBlockNumConnections', newNumConnections, jsKey)

      // Remove any connection elements connected to the block
      // Remove the block from the UI
      // Change the data number of connections
      // Re-add the block to the UI
      // Re-display the connections going to it

      newNumConnections = _.parseInt(newNumConnections)

      // Make sure the new number of connections is a number
      if (!_.isFinite(newNumConnections)) {
        newNumConnections = 1
      }
      // Enforce appropriate limits on the number of connections:
      if (newNumConnections < 1) {
        newNumConnections = 1
      }

      const selectedBlockKey = jsKey || app.ui.selectedBlock
      const selectedBlock = app.tree.getBlock(selectedBlockKey)

      const {numConnections} = selectedBlock.uiData

      if (newNumConnections == numConnections) {
        // If there's no change, skip the intensive process of rebuilding all those connections
        console.log('No change in the number of connections.')
        return true
      }

      // Otherwise: change the connections!

      app.ui.lockConnections = 1

      // Remove the connections from each of the nodes at the bottom of the block
      _.each(_.range(1, numConnections + 1), (index) => {
        console.debug('Removing connections at', index, 'for', selectedBlockKey)
        // app.jsPlumb.detachAllConnections(selectedBlockKey + '_node_' + index);
      })

      // Remove any connections connected to the "target" / top of the block
      // Fortunately these call the jsPlumb binding for removing a connection
      // which in turn is set to remove the entry from the app.tree.get('connections') array. Yay!
      // app.jsPlumb.detachAllConnections(selectedBlockKey + '_target');

      // Update the actual block data to use the new number:
      selectedBlock.uiData.numConnections = newNumConnections

      // Remove any connections that are higher in outputKey (node) number than the new maximum numConnections:
      app.tree.filterBlockConnectionsAboveMax(selectedBlockKey)

      // Re-add disappeared connections?

      app.ui.lockConnections = 0

      // once in vuejs, can we'll be able to just do a [dis]connect via connections diff
      dispatch.bind(null, 'discoverTallestBlockForDesignerWorkspaceHeight', {aboveTallest: true})
      // app.jsPlumb.resetBindings(app.tree.get('connections'), true, selectedBlockKey, handleDragStop)

      app.ui.change('Changed number of block connections.')
    },

    setMcqOutputNames({jsKey}) {
      const {commit, dispatch, state: {tree}} = legacyContext(this, {namespaced: false})
      console.debug('vuex.trees', 'setMcqOutputNames', jsKey)

      const block = lodash.find(tree.blocks, {jsKey})
      if (!block) {
        console.log('AppView::generateMcqOutputNamesFor()', 'Unable to find specified block.')
        return
      }

      const isOutputBranchingEnabled = !!block.customData.branching
      let outputNames

      if (isOutputBranchingEnabled) {
        if (block.type === 'SummaryBlock') {
          outputNames = [langJs.trans('trees.confirm'), langJs.trans('trees.reject')]
        } else {
          outputNames = lodash.clone(lodash.get(block, 'customData.choices', lodash.range(1, block.customData.numChoices + 1)))
        }
      } else {
        outputNames = [1]
      }

      commit('updateBlockCustomDataFor', {jsKey, key: 'numChoices', value: outputNames.length})

      const isNoResponseExitEnabled = block.customData.addExitForNoResponse
      isNoResponseExitEnabled && outputNames.push('trees.output-exit')

      commit('updateBlockUiDataFor', {jsKey, key: 'outputNames', value: outputNames})
      dispatch('setBlockNumConnections', {jsKey, value: outputNames.length})
    },

    setMcqSidebarFieldLabels({jsKey}) {
      const {commit, dispatch, state: {tree}} = legacyContext(this, {namespaced: false})
      const block = lodash.find(tree.blocks, {jsKey})

      if (!block || !isMCQBlock(block)) {
        console.log('AppView::generateMcqOutputNamesFor()', 'Wrong block type')
        return
      }

      const isVoiceEnabled = tree.details.hasVoice
      const isTextChannelEnabled = tree.details.hasSms || tree.details.hasUssd || tree.details.hasSocial || tree.details.hasClipboard
      const hasChoiceKeypresses = !lodash.isEmpty(block.customData.choiceKeypresses)
      let fieldLabels

      if (isVoiceEnabled && !isTextChannelEnabled && hasChoiceKeypresses) {
        fieldLabels = getChoiceKeyPressesFor(block)
      } else if (isVoiceEnabled && isTextChannelEnabled && hasChoiceKeypresses) {
        fieldLabels = lodash.times(block.customData.numChoices, lodash.constant('•'))
      } else {
        fieldLabels = lodash.range(1, block.customData.numChoices + 1)
      }

      commit('updateBlockUiDataFor', {jsKey, key: 'fieldLabels', value: fieldLabels})
    },

    addSubscriberPropertyField({displayLabel, dataType, choices}) {
      const {commit, dispatch, state} = legacyContext(this, {namespaced: false})
      return axios.post(routeFrom('trees.addSubscriberPropertyField', null, state.ui.routes), {displayLabel, dataType, choices})
        .then((response) => {
          lodash.filter(choices, (c) => !!c.value)
          commit('addSubscriberPropertyField', {property: response.data.data})
          return response
        })
    },

    setTreeUpdateConflictStatus(payload) {
      const {commit} = legacyContext(this, {namespaced: false})
      commit('setTreeUpdateConflictStatus', payload)
    },

    async fetchInteractionTotals({startDate, endDate}) {
      const { state, commit, dispatch, getters, } = legacyContext(this, {namespaced: false})
      if (!getters.isFeatureUpdateInteractionTotalsEnabled) {
        console.info('Feature `updateInteractionTotals` is disabled')
        return
      }
      const key = 'interaction-totals'
      const url = routeFrom('trees.ajaxTotalInteractions', {treeId: state.tree.id}, state.ui.routes)
      const params = {startDate, endDate}

      const response = await dispatch('flights/createCancellableXhr', {key, url, params})
      if (response) {
        commit('setInteractionTotals', {interactionTotals: response.data})
      }
    },
  },
}

export const useTreesStore = defineStore('trees', {
  state: legacyModule.state,
  getters: legacyModule.getters,
  actions: toPiniaActions(legacyModule.mutations, legacyModule.actions),
})

export default useTreesStore

const getChoiceKeyPressesFor = (block) => {
  const keypresses = block.customData.choiceKeypresses
  return lodash.range(1, block.customData.numChoices + 1)
    .map((i) => keypresses[i] || i)
}

const isMCQBlock = (block) => block.type === 'MultipleChoiceQuestionBlock'
  || block.type === 'CollaborativeFilteringRatingBlock'
  || block.type === 'RandomOrderMultipleChoiceQuestionBlock'
