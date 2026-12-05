<template>
  <div class="resource-editor-cell d-flex flex-column">
    <resource-variant-text-editor
      v-if="contentType === SupportedContentType.TEXT"
      :index="index"
      :mode="mode"
      :resource-id="resource.uuid"
      :resource-variant="resourceVariant"
      @afterResourceVariantChanged="emit('change')" />

    <div v-if="contentType === SupportedContentType.AUDIO">
      <validation-message
        #input-control="{ isValid }"
        :message-key="`resource/${resource.uuid}/values/${index}/value`">
        <audio-library-selector
          :audio-files="availableAudioFiles"
          :lang-id="languageId"
          :resource-id="resource.uuid"
          :selected-audio-uri="resourceVariant.value"
          @change="emit('change')" />
      </validation-message>

      <phone-recorder
        v-if="can(['edit-content', 'send-call-to-records'], true) && !resourceVariant.value"
        :recording-key="`${block.uuid}:${languageId}`"
        @finish="emit('change')" />

      <template v-if="!resourceVariant.value">
        <upload-monitor :upload-key="`${block.uuid}:${languageId}`" />

        <div class="d-flex mt-2 mb-3">
          <button
            v-if="isEditable && isFeatureAudioUploadEnabled"
            v-flow-uploader="{
              target: route('trees.resumeableAudioUpload'),
              token: `${block.uuid}:${languageId}`,
              accept: 'audio/*'}"
            class="btn btn-primary ivr-buttons"
            @fileError="handleFileErrorFor($event)"
            @fileSuccess="handleFileSuccessFor(`${block.uuid}:${languageId}`, languageId, $event)"
            @filesSubmitted="handleFilesSubmittedFor(`${block.uuid}:${languageId}`, $event)">
            <font-awesome-icon
              :icon="['fac', 'upload']"
              class="fa-btn" />
            {{ trans('flow-builder.upload-audio') }}
          </button>
          <button
            v-if="can(['edit-content', 'send-call-to-records'], true) && isFeatureAudioUploadEnabled"
            class="btn btn-primary ivr-buttons ml-2"
            @click.prevent="triggerRecordViaPhoneFor(languageId)">
            <font-awesome-icon
              :icon="['fac', 'record-audio']"
              class="fa-btn" />
            {{ trans('flow-builder.record-audio') }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {
  IBlock,
  ILanguage,
  IResource,
  IResourceValue,
  SupportedContentType,
  SupportedMode,
} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {usePermissions} from '@/lib/mixins/Permissions'
import {useRoutes} from '@/lib/mixins/Routes'
import {findIndexForResourceVariant, findOrGenerateStubbedVariantOn} from '@/store/flow/utils/resourceHelpers'
import {IAudioFile} from '@/components/interaction-designer/resource-editors/ResourceEditor.model'
import {useFlowStore} from '@/store/flow'
import {useBuilderStore} from '@/store/builder'
import {useTreesStore} from '@/store/trees/trees'
import {useAudioStore} from '@/store/trees/audio'
import {useMultimediaUploadStore} from '@/store/trees/multimediaUpload'

const props = defineProps<{
  block: IBlock,
  contentType: string,
  languageId: string,
  mode: SupportedMode,
}>()

const emit = defineEmits<{change: []}>()

const {can} = usePermissions()
const {route} = useRoutes()
const flow = useFlowStore()
const builder = useBuilderStore()
const trees = useTreesStore()
const audio = useAudioStore()
const multimediaUpload = useMultimediaUploadStore()

const availableAudioFiles = computed((): IAudioFile[] => audio.availableAudioFiles)
const isFeatureAudioUploadEnabled = computed(() => trees.isFeatureAudioUploadEnabled)
const isEditable = computed(() => builder.isEditable)

const resource = computed((): IResource => flow.resourcesByUuidOnActiveFlow[props.block.config.prompt])

function triggerRecordViaPhoneFor(langId: ILanguage['id']): void {
  audio.setAudioRecordingConfigVisibilityForSelectedBlock({langId, isVisible: true})
}

function handleFilesSubmittedFor(key: string, {data}: { data: any }): void {
  console.debug('call handleFilesSubmittedFor')
  multimediaUpload.uploadFiles({...data, key})
  emit('change')
}

/**
 * @param event, schema: {data: {file, uploader, json}}
 */
function handleFileSuccessFor(key: string, langId: ILanguage['id'], event: any): void {
  const {data: {json}} = event
  const {
    audio_file_id: id,
    audio_uuid,
    created_at: {date: created_at},
    description,
    duration_seconds,
    uri,
  } = JSON.parse(json)
  const extension = description.split('.')[description.split('.').length - 1]
  const uploadedAudio: IAudioFile = {
    id,
    audio_uuid,
    description,
    language_id: langId,
    duration_seconds,
    original_extension: extension,
    created_at,
    uri,
  }

  flow.resource_setOrCreateValueModeSpecific({
    resourceId: resource.value.uuid,
    filter: {language_id: langId, content_type: SupportedContentType.AUDIO, modes: [SupportedMode.IVR]},
    value: uri,
  })
  // remove the focus from the `upload` Tab
  event.target.blur()
  audio.pushAudioIntoLibrary(uploadedAudio)
  emit('change')
}

/**
 * @param event, schema: {data: {file, message, uploader}}
 */
function handleFileErrorFor(event: any): void {
  const {data: {message}} = event
  console.debug('handleFileErrorFor', message)
  emit('change')
}

const resourceVariant = computed((): IResourceValue => findOrGenerateStubbedVariantOn(
  resource.value,
  {language_id: props.languageId, content_type: props.contentType, modes: [props.mode]},
))

const index = computed((): number => findIndexForResourceVariant(
  resource.value,
  {language_id: props.languageId, content_type: props.contentType, modes: [props.mode]},
))
</script>

<style scoped>
.ivr-buttons {
  font-size: small;
  flex-grow: 1;
}
</style>
