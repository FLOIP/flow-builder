# Migrating a host app to flow-builder on Vue 3

This release moves `@floip/flow-builder` from Vue 2.7 + Vuex 3 + bootstrap-vue to Vue 3.5 +
Pinia 3, with `<script setup>` components. This page lists every change a host app has to make,
mapped to the 61 voto5 files that import the package (`resources/js/**`, measured on the
`ui-pass-integration` worktree, 2026-12-04).

## 1. Dependencies

| Before | After |
|---|---|
| `vue@2.7`, `vuex@3`, `vue-router@3` | peers: `vue@^3.5`, `pinia@^3`, `vue-router@^4` |
| `bootstrap-vue` | removed; plain Bootstrap 4 markup and `FbModal`, `FbTabs`, `FbTab`, `FbProgress` (exported) |
| `vue-multiselect@2` | `vue-multiselect@^3` (bundled dependency) |
| `@fortawesome/vue-fontawesome@0.1` | `@fortawesome/vue-fontawesome@^3` (bundled dependency) |
| `vue-toastification@1` | not a dependency; see [Notifications](#7-notifications) |
| `dist/flow-builder.common.js`, `.umd.js` | `dist/flow-builder.mjs` (ES), `dist/flow-builder.cjs`, `dist/flow-builder.css`, `dist/types/` |

Import the stylesheet once: `import '@floip/flow-builder/style.css'`. The `exports` map blocks
deep imports into `dist/`, so `@floip/flow-builder/dist/...` imports no longer resolve in bundlers
that honour `exports`. voto5 builds with webpack 5 (laravel-mix 6), which does.

voto5 `webpack.mix.js:118` copies `dist/flow-builder.common.js*` by file path; that file no longer
exists. The build is code-split: `flow-builder.mjs`/`.cjs` are thin entries that load hashed chunks
(`lib-*.mjs` holds most of the code, about 3.7 MB unminified, against 11 MB for the old
`common.js`). Copy the whole `dist/` or drop the copy and let the bundler resolve the package.
`webpack.mix.js:121` (the CSS copy) keeps working.

## 2. Installing and overriding components

The default export is now a plugin factory, `createFlowBuilder`. It registers every component
the old `common-imports.ts` registered, plus FontAwesomeIcon and the `v-tooltip`, `v-focus` and
`v-flow-uploader` directives.

Host overrides move from `Vue.component(...)` after import to the `components` option. Override
names are the same global names as before. The library resolves these components by name at
render time, so an override replaces every use inside the builder.

```ts
import {createApp} from 'vue'
import {createPinia} from 'pinia'
import {createFlowBuilder} from '@floip/flow-builder'

app.use(createPinia())
app.use(createFlowBuilder({
  components: {
    FlowEditor: ViamoFlowEditor,
    ResourceViewer: ViamoResourceViewer,
    PerModeResourceEditor: ViamoPerModeResourceEditor,
    ResourceViewerBlock: ViamoResourceViewerBlock,
    Block: ViamoBlock,
    BlockExit: ViamoBlockExit,
    BlockTitle: ViamoBlockTitle,
    GenericContactPropertyEditor: Viamo_GenericContactPropertyEditor,
    AudioLibrarySelection: ViamoAudioLibrarySelection,
  },
  notifier: viamoNotifier,
}))
```

voto5: `routes/groups/flowBuilder.ts:250-259` holds the nine `Vue.component` overrides; they
become the object above. Install Pinia before the plugin.

## 3. Stores: Vuex modules become Pinia stores

The package no longer exports Vuex modules to register. Each former module is a Pinia store with
the same state shape and the same action names; former mutations are actions too.

| Vuex namespace | Pinia store | id |
|---|---|---|
| `flow` | `useFlowStore` | `flow` |
| `flow/import` | `useImportStore` | `flow/import` |
| `builder` | `useBuilderStore` | `builder` |
| `validation` | `useValidationStore` | `validation` |
| `undoRedo` | `useUndoRedoStore` | `undoRedo` |
| `clipboard` | `useClipboardStore` | `clipboard` |
| `trees`, `audio`, `multimediaUpload` | `useTreesStore`, `useAudioStore`, `useMultimediaUploadStore` | same as the namespace |
| `flights` | `useFlightsStore` | `flights` |

`flowBuilderStore` is still exported, but `flowBuilderStore.modules` now holds the `useXStore`
functions, not Vuex modules. Registering them with `registerModule` will not work.

### Remove the `registerModule` loops

These four wrappers loop over `flowBuilderStore.modules` and call `this.$store.registerModule`.
Delete the loop; the stores exist once Pinia is installed.

- `floip/builder/views/InteractionDesignerWrapper.vue`
- `floip/builder/views/ImportFlowWrapper.vue`
- `floip/builder/views/FetchFlowWrapper.vue`
- `floip/builder/views/NewFlowWrapper.vue`

`trees/index.js`, `trees/components/InteractionDesigner.vue` and `trees/components/ResourceViewer.vue`
also call `registerModule`, but over `resources/js/trees/stores` (voto5's own copies of the legacy
tree stores), not the package's. They are unaffected by this release.

### Reading and writing the stores

Two ways, and they can be mixed during the migration:

1. Direct: `const flow = useFlowStore(); flow.activeFlow; flow.block_updateConfigByPath({...})`.
2. Vuex-shaped, through `createStoreCompat()`: `compat.getters['flow/activeFlow']`,
   `compat.commit('flow/block_updateConfigByPath', payload)`, `compat.dispatch('builder/...')`,
   `compat.state.flow`. This is the bridge for code that still speaks namespaced strings.

`createStoreCompat` hides the two renames below: `commit` calls the `<name>Raw` action when one
exists, and `getters[...]` falls back to state for the dropped getters.

**Renamed mutations.** Where a Vuex mutation and an action had the same name and did different
things, the mutation is now the action `<name>Raw`. Calling `flow.block_setName(...)` directly now
runs the former action.

| Store | Former mutation | Now |
|---|---|---|
| flow | `flow_removeBlock`, `block_setName`, `block_setLabel` | `flow_removeBlockRaw`, `block_setNameRaw`, `block_setLabelRaw` |
| trees | `addSubscriberPropertyField`, `setTreeUpdateConflictStatus` | `...Raw` |
| flights | `create` | `createRaw` |

Same-name pairs that behaved identically were merged into one action: clipboard
`setSimulatorActive`, `setIsFocused`; validation `resetValidationStatuses`; builder
`setIsEditable`, `setHasFlowChanges`.

**Dropped getters.** Getters that only returned a same-named state key are gone; read the state
key, which has the same name: builder `isEditable`, `hasFlowChanges`,
`interactionDesignerHeaderBoundingClientRect`; clipboard `isSimulatorActive`, `blocksData`;
flow/import `flowSpecVersion`. voto5 reads `builder/isEditable` in about ten files
(`RepeatMessageEditor.vue`, `SelectLanguageSelector.vue`, `TagRenameEditor.vue`,
`Viamo_Core_RunFlowBlock.vue`, `TextInputBasedEditor.vue`, `DateRelativeToNumericInput.vue`, …);
`useBuilderStore().isEditable` returns the same value.

### voto5 files that reach the package stores through Vuex

None of these work unchanged. Vuex `mapGetters('flow', ...)`, `namespace('flow')`,
`store.commit('flow/...')`, `store.state.trees` and root `trees`/`audio` getters now read
namespaces that no longer exist in Vuex.

84 files do this: 30 of the 61 package importers, and 54 files that never import the package and
reach the stores through voto5's shared Vuex `store` from `@/app`. All are under `floip/builder/`.
The [appendix](#appendix-every-affected-voto5-file) lists them. The mechanisms are:

| Mechanism | Example |
|---|---|
| `vuex-class` `namespace('flow' \| 'builder')` | `block-editors/RepeatMessageEditor.vue`, `SelectLanguageSelector.vue` |
| `mapGetters` / `mapMutations` / `mapActions` on `flow`, `builder`, `validation` | `block-types/Viamo_Core_OutputBlock.vue`, `block-editors/ResponseTimeoutEditor.vue` |
| `store.commit('flow/...')`, `store.state.trees...` via `import {store} from '@/app'` | `exit-editors/conditions/branchings/RandomBranchingConfig.vue`, `block/ViamoBlockExit.vue` |
| root `trees`/`audio` getters and actions (`rootGetters.isFeature...`, `@Getter`) | `block-editors/GroupIdsSelector.vue`, `stores/common/contactPropertiesStore.ts` |
| voto5's own Vuex modules reading `rootGetters['flow/...']` or `commit('flow/...', null, {root: true})` | `stores/viamoBuilder/{index,autolink,filters}.ts`, `stores/common/viamoFlowStore.ts` |

Commonest calls under `floip/builder`: `rootGetters['flow/activeFlow']` (12),
`commit('flow/block_updateConfigByPath')` (11), `commit('flow/block_updateExitVendorMetadataByPath')`
(8), `commit('flow/block_updateConfig')` (4). None of them is renamed.

Inside a Vuex action, a voto5 module can call `useFlowStore()` directly, since Pinia is active by
the time actions run. voto5 does not have to port its own modules to Pinia (plan decision 3: voto5
stays on Vuex 4 for its own state). The alternative to editing 84 files is a Vuex module that
forwards to Pinia, registered under the old namespaces. It does not exist yet; see the open
decisions in the port's hand-over.

How the list was made (2026-12-04, `ui-pass-integration` worktree): grep under `resources/js` for
namespaced strings and helpers on `flow`, `builder`, `validation`, `clipboard` and `undoRedo`; for
`state.trees`, `state.audio`, `multimediaUpload/` and `flights/` under `floip/` and `routes/`; and
for the 76 `trees`/`audio` getter and action names used as root getters, actions or `@Getter`.
Root names reached some other way would be missed.

### Block-type stores

Block-type stores keep the Vuex module shape (`{getters, mutations, actions}` taking a Vuex-style
context). voto5's 12 stores under `floip/builder/stores/block-types/` that `cloneDeep(Core_XStore)`
and override actions keep working. Their context's `rootGetters`, `rootState`, `commit` and
`dispatch` (`{root: true}` included) go through `createStoreCompat`.

`createDefaultBlockTypeInstallerFor(type, store)` still returns the installer that
`builderConfig` expects, with the same signature. The argument it is called with is now ignored;
it registers the module in the block-type registry (`registerBlockType`). Module types
(`ActionContext`, `ActionTree`, `GetterTree`, `MutationTree`, `Module`) are re-exported from the
registry so the type annotations in these files can switch their import from `vuex` to the
package. `IRootState` is kept, as a type only.

### Undo/redo

The Vuex plugin is gone. `TreeBuilderToolbar` calls `subscribeUndoRedo()` in setup, as it used to register the plugin; a host that renders the builder without that toolbar calls it once itself. The call is idempotent per Pinia instance. It snapshots after
former flow mutations and block-type mutations, debounced at 100 ms. Snapshots no longer include
`flow/import` state or block-type state; they cover the `flow` store.

## 4. v-model on editor components

`TextEditor`, `FloatEditor`, `KeypadDigitsSelector` and `NumericEditor` take `modelValue` and emit
`update:modelValue` instead of `value`/`input`. `v-model` on them keeps working, because Vue 3
maps it to `modelValue`; `.number` and `.trim` are applied by Vue 3's `emit`. Only explicit
`:value` + `@input` bindings need changing, to `v-model` or `:model-value` +
`@update:model-value`.

Two components changed their event only:

- `ExpressionInput` never had a `value` prop. Its textarea now emits `update:modelValue` where it
  emitted `input`; `commitExpressionChange` is unchanged and is what hosts listen to.
- `PhoneRecordingRecorderSelector` emits `update:modelValue` (payload `{value, recorder,
  description}`) where it emitted `input`. Its `modelValue` prop exists only so a `v-model` binding
  does not fall through as an attribute.

voto5 call sites that need a change (read 2026-12-04):

| File | Binding today | Change |
|---|---|---|
| `floip/builder/components/common/with-validation/NumericEditorWithValidation.vue:5-11` | `:value` + `@input` on `NumericEditor` | `:model-value` + `@update:model-value` |
| `trees/components/block-editors/ExpressionBranchBlockLogicBuilderComponents/common/with-validation/NumericEditorWithValidation.vue:7-13` | same | same |

Checked and unaffected: both `NumberOfCallsPerPeriod.vue` copies and `floip/builder/components/common/NumericThreshold.vue`
(`v-model.number`), both `ExpressionInputWithValidation.vue` copies (`@commitExpressionChange`),
and `__test__/floip/builder/components/common/NumericThreshold.spec.js` (reads the `validState` prop).

`NumericEditor`'s `validState` prop now defaults to `false` (it was `undefined`).

## 5. Removed Vue 2 globals

| Before | After |
|---|---|
| `{{ 'key' \| trans }}` filter, `Lang` mixin | `trans('key')`, `transIf`, `choice`, `useLang()` |
| `Routes`, `Permissions` mixins | `useRoutes()`, `usePermissions()`, or `routeFrom`, `can` |
| `v-b-tooltip` | `v-tooltip` |
| `<b-modal>`, `$bvModal` | `<FbModal ref=...>` with `show()`/`hide()`; `ok`/`cancel` events carry `preventDefault()` |
| `<b-tabs>`, `<b-progress>` | `FbTabs`, `FbTab`, `FbProgress` |
| `FlowUploader` mixin | `v-flow-uploader` directive (`vFlowUploader`) |
| `moment` filters | plain functions from the same module |

None of the 61 importers use these. Three voto5 components use bootstrap-vue themselves
(`toolbar/InteractionsCountFilter.vue` and `toolbar/ViamoFlowBuilderToolbarActions.vue` use
`v-b-tooltip`; `flow-editors/ResultsStreamingApiEditor.vue` uses `<b-collapse>`). That is voto5's own
Vue 3 migration: bootstrap-vue does not run on Vue 3, and the package no longer installs it.

## 6. Router

`ISnapshot` route fields are plain strings now (vue-router 4 `RouteLocationRaw` is not a
string). The package's own routes are created with vue-router 4; a host that mounts them passes
its router as usual.

## 7. Notifications

Toasts go through a notifier adapter. Supply one with `createFlowBuilder({notifier})` or
`setNotifier(notifier)`; the default logs to the console and warns once that no notifier is set.

```ts
type ToastId = string | number
interface Notifier {
  info(content: any, options?: Record<string, any>): ToastId
  success(content: any, options?: Record<string, any>): ToastId
  error(content: any, options?: Record<string, any>): ToastId
  dismiss(id: ToastId): void
}
```

vue-toastification 2's `useToast()` satisfies this interface; the dev app passes it.

## 8. Types

- `flow` is a required, typed prop on the flow editors.
- Optional props stay optional; untyped Boolean props keep `undefined` as their default.
- `IRootState` is exported as a type only; there is no Vuex root to read it from.
- `<script setup>` components are closed: a template ref exposes only what `defineExpose` lists.
  Exposed: `FbModal` (`show`, `hide`, `toggle`), `ExpressionInput` (`focus`), `ChoiceMappingModal`
  (`showModal`, `hideModal`). voto5 reaches no package component through `$refs` (checked
  2026-12-04).
- `GenericContactPropertyEditor`'s `disableExpressionInput`, `forceUsingBlockValue` and
  `showCreateContactPropertyOption` are now typed Boolean. A bare attribute (`<x disable-expression-input>`)
  used to pass `''`, which was falsy, and now passes `true`. voto5 binds them explicitly
  (`Viamo_Core_OutputBlock.vue:20-21`), so it is unaffected.
- Named class exports from `.vue` files (`export class ChoicesBuilder`, `export class TreeBuilderToolbar`, …)
  are gone; import the default or the name from the package index. `<script setup>` components cannot be
  subclassed.

## Appendix: every affected voto5 file

The 61 files that import the package plus the 54 that reach its stores through Vuex. "none" means
the file needs no change for this release; it still needs Vue 3 itself.

| voto5 file (`resources/js/`) | Imports from the package | Sections that apply |
|---|---|---|
| `__test__/floip/builder/components/common/NumericThreshold.spec.js` | NumericEditor | none |
| `__test__/routes/flowBuilder.spec.js` | (none; reaches the stores through the shared Vuex store) | none |
| `floip/builder/components/block-editors/BlockSkipRepeatSettingsEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/CallRecipientSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/ContactPropertyActionSelector.vue` | IContactPropertyOption | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/CreateContactPropertyModal.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/ExpiryConfigEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/ExpressionContentTypeSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/GroupIdsSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/IsPrivateConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/LanguageOptions.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/RepeatMessageEditor.vue` | ConfigFieldType | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/RepeatQuestionsEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/ResponseTimeoutEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/SelectLanguageSelector.vue` | ConfigFieldType | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/Viamo_GenericContactPropertyEditor.vue` | GenericContactPropertyEditor | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/cascading-content-type-selector/ContentTypeFlowSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/cascading-content-type-selector/ContentTypeMessageSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/cascading-content-type-selector/ContentTypesSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/BooleanPropertyEditor.vue` | ExpressionInput | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/ContactPropertyMultipleChoiceSelector.vue` | IContactPropertyOption | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/EnableOrDisableContactEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/NumericPropertyEditor.vue` | ExpressionInput | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/PreferredContentTypeSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/PreferredLanguageSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/contact-property-subeditors/TextInputBasedEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/date-property-editor/AbsoluteDateEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/date-property-editor/DateFromExpressionEditor.vue` | ExpressionInput, ValidationMessage | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/date-property-editor/DatePropertyEditor.vue` | IContactPropertyOption | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/date-property-editor/DateRelativeToCallEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/date-property-editor/DateRelativeToNumericInput.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/schedule-editor/FixedScheduleEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-editors/schedule-editor/RepeatingScheduleEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/block-types/Viamo_Core_CaseBlock.vue` | Core_CaseBlock, BlockOutputBranchingConfig | §3 Vuex access to package stores |
| `floip/builder/components/block-types/Viamo_Core_OutputBlock.vue` | Core_OutputBlock | §3 Vuex access to package stores |
| `floip/builder/components/block-types/Viamo_Core_RunFlowBlock.vue` | Core_RunFlowBlock, MarkdownView | §3 Vuex access to package stores |
| `floip/builder/components/block-types/Viamo_Core_SetContactPropertyBlock.vue` | Core_SetContactPropertyBlock | none |
| `floip/builder/components/block-types/Viamo_Core_SetGroupMembershipBlock.vue` | Core_SetGroupMembershipBlock | §3 Vuex access to package stores |
| `floip/builder/components/block-types/Viamo_MobilePrimitives_MessageBlock.vue` | MobilePrimitives_MessageBlock | §3 Vuex access to package stores |
| `floip/builder/components/block-types/Viamo_MobilePrimitives_NumericResponseBlock.vue` | MobilePrimitives_NumericResponseBlock | none |
| `floip/builder/components/block-types/Viamo_MobilePrimitives_OpenResponseBlock.vue` | MobilePrimitives_OpenResponseBlock | none |
| `floip/builder/components/block-types/Viamo_MobilePrimitives_SelectOneResponseBlock.vue` | MobilePrimitives_SelectOneResponseBlock, SelectOneResponseBlockContactPropertyEditor | §3 Vuex access to package stores |
| `floip/builder/components/block/ViamoBlock.vue` | Block | §3 Vuex access to package stores |
| `floip/builder/components/block/ViamoBlockExit.vue` | BlockExit | §3 Vuex access to package stores |
| `floip/builder/components/block/ViamoBlockTitle.vue` | BlockTitle | §3 Vuex access to package stores |
| `floip/builder/components/common/NumericThreshold.vue` | NumericEditor | §3 Vuex access to package stores |
| `floip/builder/components/common/with-validation/BlockInputSelectorWithValidation.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/common/with-validation/ExpressionInputWithValidation.vue` | ExpressionInput | none |
| `floip/builder/components/common/with-validation/NumericEditorWithValidation.vue` | NumericEditor | §4 v-model |
| `floip/builder/components/exit-editors/BlockExitConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/BlockExits.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/BranchingValueSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/ChannelEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/DateTimeRangeSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/IncludeCallsSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/NumberOfCallsPerPeriod.vue` | NumericEditor | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/OperatorSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/TimeUnitSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/BlockResultsBranchingConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/CallHistoryBranchingConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/ContactPropertyBranchingConfig.vue` | ValidationMessage | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/DateTimeOfCallBranchingConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/GroupMembershipBranchingConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/GroupSizeBranchingConfig.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/RandomBranchingConfig.vue` | ValidationMessage | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/target-editors/BooleanTargetEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/target-editors/DateTargetEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/target-editors/MultipleChoiceTargetEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/target-editors/MultipleReferencesTargetSelector.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/target-editors/NumberTargetEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/exit-editors/conditions/branchings/target-editors/TextTargetEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/flow-editors/ResultsStreamingApiEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/flow-editors/ViamoFlowEditor.vue` | FlowEditor | none |
| `floip/builder/components/resource-viewer/AutoLinkAudioFilesEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/resource-viewer/AutoLinkDuplicates/AutoLinkDuplicatesDialog.vue` | MarkdownView | none |
| `floip/builder/components/resource-viewer/CompletenessByLanguage.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/resource-viewer/CompletenessForAllLanguages.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/resource-viewer/PopulatedResourcesPercentage.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/resource-viewer/ResourceViewerTagSelector.vue` | TagSelector | none |
| `floip/builder/components/resource-viewer/TagRenameEditor.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/resource-viewer/ViamoPerModeResourceEditor.vue` | IValidationStatus, PerModeResourceEditor | §3 Vuex access to package stores |
| `floip/builder/components/resource-viewer/ViamoResourceViewer.vue` | ResourceViewer | none |
| `floip/builder/components/resource-viewer/ViamoResourceViewerBlock.vue` | ResourceViewerBlock | none |
| `floip/builder/components/toolbar/ViamoFlowBuilderToolbarActions.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/components/toolbar/ViamoResourceViewerToolbarRightGroupedActions.vue` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/stores/block-types/LanguageSelectorBlockStore.ts` | BaseBlockStore, createDefaultBlockTypeInstallerFor, IEmptyState, IRootState, IValidationStatus, validateBlockWithJsonSchema, ValidationResults | §3 Vuex access to package stores; §3 block-type store keeps its shape; type imports move off `vuex`; §8 `IRootState` is type-only |
| `floip/builder/stores/block-types/MarkCallCompleteBlockStore.ts` | BaseBlockStore, createDefaultBlockTypeInstallerFor, IEmptyState, IRootState, IValidationStatus, validateBlockWithJsonSchema | §3 block-type store keeps its shape; type imports move off `vuex`; §8 `IRootState` is type-only |
| `floip/builder/stores/block-types/TriggerOutgoingCallBlockStore.ts` | BaseBlockStore, createDefaultBlockTypeInstallerFor, IEmptyState, IRootState, IValidationStatus, validateBlockWithJsonSchema | §3 Vuex access to package stores; §3 block-type store keeps its shape; type imports move off `vuex`; §8 `IRootState` is type-only |
| `floip/builder/stores/block-types/Viamo_Core_CaseBlockStore.ts` | Core_CaseBlockStore, createDefaultBlockTypeInstallerFor, IContactPropertyOption, IValidationStatus, validateBlockWithJsonSchema, ValidationResult | §3 Vuex access to package stores; §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_Core_OutputBlockStore.ts` | IValidationStatus, Core_OutputBlockStore, validateBlockWithJsonSchema, createDefaultBlockTypeInstallerFor | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_Core_RunFlowBlockStore.ts` | Core_RunFlowBlockStore, createDefaultBlockTypeInstallerFor, IValidationStatus, validateBlockWithJsonSchema | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_Core_SetContactPropertyBlockStore.ts` | Core_SetContactPropertyBlockStore, createDefaultBlockTypeInstallerFor, IContactPropertyOption, IValidationStatus, validateBlockWithJsonSchema, ValidationResults | §3 Vuex access to package stores; §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_Core_SetGroupMembershipStore.ts` | IValidationStatus, Core_SetGroupMembershipBlockStore, validateBlockWithJsonSchema, createDefaultBlockTypeInstallerFor | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_MobilePrimitives_MessageBlockStore.ts` | createDefaultBlockTypeInstallerFor, IValidationStatus, MobilePrimitives_MessageBlockStore, validateBlockWithJsonSchema | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_MobilePrimitives_NumericResponseBlockStore.ts` | createDefaultBlockTypeInstallerFor, IValidationStatus, MobilePrimitives_NumericResponseBlockStore, validateBlockWithJsonSchema | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_MobilePrimitives_OpenResponseBlockStore.ts` | createDefaultBlockTypeInstallerFor, IValidationStatus, MobilePrimitives_OpenResponseBlockStore, validateBlockWithJsonSchema | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/block-types/Viamo_MobilePrimitives_SelectOneResponseBlockStore.ts` | createDefaultBlockTypeInstallerFor, IValidationStatus, MobilePrimitives_SelectOneResponseBlockStore, validateBlockWithJsonSchema | §3 block-type store keeps its shape; type imports move off `vuex` |
| `floip/builder/stores/common/contactPropertiesStore.ts` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/stores/common/viamoFlowStore.ts` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/stores/viamoBuilder/autolink.ts` | findResourceVariantOverModesWith, IAudioFile | §3 Vuex access to package stores |
| `floip/builder/stores/viamoBuilder/filters.ts` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/stores/viamoBuilder/index.ts` | (none; reaches the stores through the shared Vuex store) | §3 Vuex access to package stores |
| `floip/builder/types/ViamoFlowBuilderRootState.ts` | IRootState | §8 `IRootState` is type-only |
| `floip/builder/views/FetchFlowWrapper.vue` | FetchFlow, flowBuilderStore | §3 remove `registerModule` loop; §3 Vuex access to package stores |
| `floip/builder/views/ImportFlowWrapper.vue` | ImportFlow, flowBuilderStore | §3 remove `registerModule` loop |
| `floip/builder/views/InteractionDesignerWrapper.vue` | flowBuilderStore, InteractionDesigner, TreeBuilderToolbar | §3 remove `registerModule` loop; §3 Vuex access to package stores |
| `floip/builder/views/NewFlowWrapper.vue` | NewFlow, flowBuilderStore | §3 remove `registerModule` loop |
| `routes/groups/flowBuilder.ts` | appConfig, builderConfig, defaultLocalisations, Home | §2 registration; §3 installer argument ignored |
| `switch-organisations/SwitchOrganisations.vue` | MarkdownView | none |
| `tree-listing/components/common/duplicate-tree-as-flow/UnsupportedChannelsModal.vue` | MarkdownView | none |
| `trees/components/InteractionDesigner.legacy.js` | prefixBlockLabelWithNextAvailableCopyNumber | none |
| `trees/components/block-editors/ExpressionBranchBlockLogicBuilderComponents/common/NumericThreshold.vue` | NumericEditor | none |
| `trees/components/block-editors/ExpressionBranchBlockLogicBuilderComponents/common/with-validation/ExpressionInputWithValidation.vue` | ExpressionInput | none |
| `trees/components/block-editors/ExpressionBranchBlockLogicBuilderComponents/common/with-validation/NumericEditorWithValidation.vue` | NumericEditor | §4 v-model |
| `trees/components/block-editors/ExpressionBranchBlockLogicBuilderComponents/conditions/NumberOfCallsPerPeriod.vue` | NumericEditor | none |
