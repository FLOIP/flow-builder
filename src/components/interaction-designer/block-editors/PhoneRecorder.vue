<template>
  <div
    v-if="isFeatureCallToRecordEnabled"
    class="phone-recorder">
    <phone-recording-recorder-selector
      v-model="callConfig"
      :is-modal-visible="isRecorderSelectorVisible"
      @update:model-value="handleRecorderSelectionChanged" />
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {Recorder} from '@/components/interaction-designer/block-editors/PhoneRecordingRecorderSelector.vue'
import {useAudioStore} from '@/store/trees/audio'
import {useTreesStore} from '@/store/trees/trees'

const props = defineProps<{recordingKey: string}>()

const emit = defineEmits<{finish: []}>()

const audio = useAudioStore()
const trees = useTreesStore()

// Set through `v-model` on <phone-recording-recorder-selector>.
const callConfig = ref<Partial<{recorder: Recorder, description: string}>>({})

// TODO: Deprecate (this + setAudioRecordingConfigVisibilityForSelectedBlock) in favor of modal + local state
const isRecorderSelectorVisible = computed<boolean>(() => audio.recording.isRecorderSelectorVisible)
const isFeatureCallToRecordEnabled = computed<boolean>(() => trees.isFeatureCallToRecordEnabled)

function handleRecorderSelectionChanged(): void {
  audio.setAudioRecordingConfigVisibilityForSelectedBlock({isVisible: false})

  if (callConfig.value.recorder === null) {
    return
  }

  const config = {
    key: props.recordingKey,
    description: callConfig.value.description,
    ...callConfig.value.recorder,
  }

  Promise.resolve(audio.startAudioRecordingFor(config))
    .finally(() => emit('finish'))
}
</script>
