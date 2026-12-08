<template>
  <div class="audio-library-selector">
    <audio-library-selection
      v-if="selectedAudioUri"
      :audio-file="selectedFile"
      :lang-id="langId"
      @clear="clearSelection" />

    <template v-else>
      <!-- todo: refactor audio-library-selection to use v-model's @input + :value -->
      <!-- <audio-library-selection
          v-for="audioFile in alternateSelections"
          :key="audioFile && audioFile.id"
          :audioFile="audioFile"
          :selectable="selectable"
          @select="selectAudioFile({value: audioFile, langId})" /> -->

      <!-- todo: refactor audio-library-search-field to use v-model's @input + :value -->
      <audio-library-search-field
        :lang-id="langId"
        :audio-files="audioFiles"
        @select="selectAudioFile" />
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {SupportedContentType, SupportedMode} from '@floip/flow-runner'
import {useFlowStore} from '@/store/flow'
import {useAudioStore} from '@/store/trees/audio'
import {IAudioFileSelection} from '@/lib/types'
import {IAudioFile} from '../interaction-designer/resource-editors'

const props = withDefaults(defineProps<{
  alternateSelections?: unknown,
  selectedAudioUri?: string,
  langId?: string,
  audioFiles?: IAudioFile[],
  isPlaying?: boolean,
  audioPlayerUrl?: string,
  resourceId?: string,
}>(), {
  alternateSelections: undefined,
  selectedAudioUri: undefined,
  langId: undefined,
  audioFiles: undefined,
  isPlaying: undefined,
  audioPlayerUrl: undefined,
  resourceId: undefined,
})

const emit = defineEmits<{
  change: [],
}>()

const flow = useFlowStore()
const audio = useAudioStore()

const selectedFile = computed(() => audio.availableAudiosByUri[props.selectedAudioUri!])

function clearSelection(): void {
  flow.resource_setOrCreateValueModeSpecific({
    resourceId: props.resourceId!,
    filter: {language_id: props.langId!, content_type: SupportedContentType.AUDIO, modes: [SupportedMode.IVR]},
    value: '',
  })
  emit('change')
}

function selectAudioFile({value, langId}: IAudioFileSelection): void {
  flow.resource_setOrCreateValueModeSpecific({
    resourceId: props.resourceId!,
    filter: {language_id: langId, content_type: SupportedContentType.AUDIO, modes: [SupportedMode.IVR]},
    value: value.uri,
  })
  emit('change')
}
</script>
