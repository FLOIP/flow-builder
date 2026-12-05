<template>
  <div class="import-flow">
    <div class="row">
      <div class="col-sm-12 m-2">
        <div class="card d-flex bg-light">
          <div class="card-body">
            <div>
              <h2 v-if="trees.hasImportFlowTitle">
                {{ trans('flow-builder.import-flow') }}
              </h2>
              <p>{{ trans('flow-builder.create-flow-from-json') }}</p>
              <div
                v-if="trans('flow-builder.import-note')"
                class="alert alert-info"
                role="alert">
                {{ trans('flow-builder.import-note') }}
              </div>
            </div>
            <div>
              <label class="mt-2 no-weight">
                <input
                  v-model="uploadOrPaste"
                  type="radio"
                  value="upload"> {{ trans('flow-builder.import-json-file') }}
              </label>
              <div
                v-if="uploadOrPaste === 'upload'"
                class="ml-3 mr-3">
                <div class="form-inline mb-2">
                  <span class="one-line">
                    <a
                      class="btn btn-outline-secondary"
                      @click="chooseFile">
                      {{ trans(!importStore.flowJsonText ? 'flow-builder.import-file' : 'flow-builder.replace-file') }}
                    </a>
                    <input
                      id="flowUpload"
                      ref="file"
                      type="file"
                      hidden
                      @change="handleFileUpload">
                    <strong
                      v-if="fileName"
                      class="ml-1">{{ trans('flow-builder.uploaded-file') }}</strong> {{ fileName }}
                  </span>
                </div>
                <text-editor
                  v-if="importStore.flowJsonText"
                  :model-value="flowJson"
                  label=""
                  class="tall-text"
                  :placeholder="trans('flow-builder.edit-flow-json')"
                  @update:model-value="setUpdatingAndHandleFlowJsonTextChange" />
              </div>
            </div>
            <div class="mt-2">
              <label class="mt-2 no-weight">
                <input
                  v-model="uploadOrPaste"
                  type="radio"
                  value="paste"> {{ trans('flow-builder.paste-json-directly') }}
              </label>
              <div
                v-if="uploadOrPaste === 'paste'"
                class="ml-3 mr-3">
                <text-editor
                  :model-value="flowJson"
                  label=""
                  class="tall-text"
                  :placeholder="trans('flow-builder.paste-flow-json')"
                  @update:model-value="setUpdatingAndHandleFlowJsonTextChange" />
              </div>
            </div>
            <error-handler-v2 />
            <div class="float-right mt-3">
              <router-link
                :to="route('flows.cancelImport')!"
                class="btn btn-outline-secondary mr-2">
                {{ trans('flow-builder.cancel') }}
              </router-link>

              <a
                :href="route('flows.editFlow', {flowId: flowUUID, component: 'builder', mode: 'edit'}) ?? undefined"
                class="btn btn-primary"
                :class="{'disabled': disableContinue}"
                @click.prevent="handleImportFlow(route('flows.editFlow', {flowId: flowUUID, component: 'builder', mode: 'edit'}))">
                {{ trans('flow-builder.create-flow') }}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {debounce, isEmpty} from 'lodash'
import {computed, onMounted, ref, useTemplateRef} from 'vue'
import {useRouter} from 'vue-router'
import {IContext} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useRoutes} from '@/lib/mixins/Routes'
import {useNotifier} from '@/lib/notifications'
import ErrorHandlerV2 from '@/components/interaction-designer/flow-editors/import/ErrorHandlerV2.vue'
import {createContainerFlowStackAndReturnLastItem} from '@/store/flow/utils/importHelpers'
import {IFlowContainer, useFlowStore} from '@/store/flow'
import {useImportStore} from '@/store/flow/views/import'
import {useValidationStore} from '@/store/validation'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  appConfig?: object,
  builderConfig?: object,
}>(), {
  appConfig: () => ({}),
  builderConfig: () => ({}),
})

const flow = useFlowStore()
const importStore = useImportStore()
const validation = useValidationStore()
const trees = useTreesStore()
const router = useRouter()
const notifier = useNotifier()
const {route} = useRoutes()
const fileInput = useTemplateRef<HTMLInputElement>('file')

const uploadOrPasteSetting = ref('upload')
const fileName = ref('')

if ((!isEmpty(props.appConfig) && !isEmpty(props.builderConfig)) || !trees.isConfigured) {
  trees.configure({appConfig: props.appConfig, builderConfig: props.builderConfig})
}

onMounted(() => {
  // reset states to make sure existing states don't interfere with the import logic
  flow.flow_resetStates()
})

function reset(): void {
  fileName.value = ''
  importStore.baseReset()
  importStore.resetLanguageMatching()
  importStore.resetPropertyMatching()
  importStore.resetGroupMatching()
  validation.resetValidationStatuses({key: 'container_import'})
}

const uploadOrPaste = computed({
  get: () => uploadOrPasteSetting.value,
  set: (value: string) => {
    if (value !== uploadOrPasteSetting.value) {
      reset()
    }
    uploadOrPasteSetting.value = value
  },
})

const flowJson = computed({
  get: () => importStore.flowJsonText,
  set: (value: string) => {
    importStore.setFlowJson(value)
  },
})

function handleFlowJsonTextChange(value: string): void {
  flowJson.value = value
  importStore.setUpdating(false)
}

// In case someone is editing a language, let's give them a second to finish before we tell them it doesn't match
const debounceHandleFlowJsonTextChange = debounce(handleFlowJsonTextChange, 2000)

function setUpdatingAndHandleFlowJsonTextChange(value: string): void {
  importStore.setUpdating(true)
  debounceHandleFlowJsonTextChange(value)
}

const flowUUID = computed(() => createContainerFlowStackAndReturnLastItem(importStore.flowContainer as IContext))

const disableContinue = computed(() => flowUUID.value === undefined || !importStore.isSafeToImport)

function chooseFile(): void {
  fileInput.value!.click()
}

function handleFileUpload(event: Event): void {
  reset()

  const target = event.target as HTMLInputElement
  const selectedFile = target.files![0]
  fileName.value = selectedFile.name
  target.value = ''

  const reader = new FileReader()

  reader.onload = (readEvent: ProgressEvent<FileReader>) => {
    flowJson.value = readEvent.target!.result!.toString()
  }

  reader.readAsText(selectedFile, 'UTF-8')
}

async function handleImportFlow(target: string | null): Promise<void> {
  const flowContainer = await flow.flow_persistImport({
    persistRoute: route('flows.persistFlowImport', {}) ?? undefined,
    flowContainer: importStore.flowContainer as IFlowContainer,
  })
  const numberOfFlows = flowContainer!.flows.length ?? 0

  try {
    reset()
    let notificationMessage = ''
    if (numberOfFlows > 1) {
      notificationMessage = trans('flow-builder.n-flows-saved', {
        number: numberOfFlows,
      })
    } else {
      notificationMessage = trans('flow-builder.flow-saved')
    }
    notifier.success(notificationMessage, {
      timeout: 3000,
      hideProgressBar: true,
    })
    router.push(target!)
  } catch (e) {
    console.warn('There was something wrong when trying to import flow', 'Check console log for more details', e)
  }
}
</script>


<style lang="scss">
.tall-text textarea {
  min-height: 200px
}

.one-line {
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}
</style>
