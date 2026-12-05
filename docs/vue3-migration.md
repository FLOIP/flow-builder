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
deep imports into `dist/`, so `@floip/flow-builder/dist/...` paths no longer resolve.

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
register voto5's own legacy tree stores, not the package's. They are unaffected.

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

None of these work unchanged, because Vuex `mapGetters('flow', ...)`, `namespace('flow')` and
`$store.getters['flow/...']` now read an empty namespace.

| Mechanism | voto5 files |
|---|---|
| `vuex-class` `namespace('flow' \| 'builder')` | `SelectLanguageSelector.vue`, `ContactPropertyActionSelector.vue`, `NumericPropertyEditor.vue`, `RepeatMessageEditor.vue`, `ContactPropertyMultipleChoiceSelector.vue`, `BooleanPropertyEditor.vue`, `DatePropertyEditor.vue`, `DateFromExpressionEditor.vue` (all under `floip/builder/components/block-editors/`), plus `DateRelativeToNumericInput.vue`, `TextInputBasedEditor.vue` (19 files import `vuex-class` overall) |
| `mapMutations('flow')` | `ContactPropertyBranchingConfig.vue`, `Viamo_MobilePrimitives_SelectOneResponseBlock.vue`, `Viamo_Core_OutputBlock.vue`, `exit-editors/conditions/NumberOfCallsPerPeriod.vue`, `Viamo_Core_RunFlowBlock.vue`, `Viamo_GenericContactPropertyEditor.vue` |
| `mapState('validation')` | `ViamoPerModeResourceEditor.vue` |
| `mapGetters('builder')`, `$store.getters['flow/activeFlow']` | `InteractionDesignerWrapper.vue`, `FetchFlowWrapper.vue` |
| voto5's own Vuex modules reading `rootGetters['flow/...']` or `commit('flow/...', null, {root: true})` | `stores/viamoBuilder/{index,autolink,filters}.ts`, `stores/common/viamoFlowStore.ts` |

For the last row, a Vuex action can call `useFlowStore()` directly, since Pinia is active by the
time actions run. voto5 does not have to port its own modules to Pinia (plan decision 3: voto5
stays on Vuex 4 for its own state).

Commonest calls, all under `floip/builder`: `rootGetters['flow/activeFlow']` (12),
`commit('flow/block_updateConfigByPath')` (11), `commit('flow/block_updateExitVendorMetadataByPath')`
(8), `commit('flow/block_updateConfig')` (4). None of them is renamed.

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

These components moved from `value`/`input` to `modelValue`/`update:modelValue`. Replace
`:value` + `@input` with `v-model` (or `:model-value` + `@update:model-value`).

`TextEditor`, `FloatEditor`, `ExpressionInput`, `KeypadDigitsSelector`, `NumericEditor`,
`PhoneRecordingRecorderSelector`.

voto5 call sites:

- `floip/builder/components/common/with-validation/NumericEditorWithValidation.vue`
- `floip/builder/components/common/with-validation/ExpressionInputWithValidation.vue`
- `floip/builder/components/exit-editors/conditions/NumberOfCallsPerPeriod.vue`
- `trees/components/block-editors/ExpressionBranchBlockLogicBuilderComponents/common/with-validation/NumericEditorWithValidation.vue`
- `.../ExpressionBranchBlockLogicBuilderComponents/common/with-validation/ExpressionInputWithValidation.vue`
- `.../ExpressionBranchBlockLogicBuilderComponents/conditions/NumberOfCallsPerPeriod.vue`
- `NumericThreshold.vue` (both copies) wrap the `WithValidation` editors; update their emits to match.
- `__test__/floip/builder/components/common/NumericThreshold.spec.js` mounts `NumericEditor`.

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

Five voto5 files under `floip/` still use `| trans`, `v-b-tooltip`, `$bvModal`, `$bvToast` or a
`<b-*>` tag; grep `floip` for those patterns.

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
- `GenericContactPropertyEditor`'s `disableExpressionInput`, `forceUsingBlockValue` and
  `showCreateContactPropertyOption` are now typed Boolean. A bare attribute (`<x disable-expression-input>`)
  used to pass `''`, which was falsy, and now passes `true`. voto5 binds them explicitly
  (`Viamo_Core_OutputBlock.vue:20-21`), so it is unaffected.
- Named class exports from `.vue` files (`export class ChoicesBuilder`, `export class TreeBuilderToolbar`, …)
  are gone; import the default or the name from the package index. `<script setup>` components cannot be
  subclassed.
