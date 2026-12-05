<template>
  <div
    v-if="hasIvr"
    class="end-recording-digits-editor">
    <validation-message
      :message-key="`block/${block.uuid}/config/ivr/end_recording_digits`">
      <template #input-control="{ isValid }">
        <keypad-digits-selector
          v-model="endRecordingDigits"
          :label="trans('flow-builder.end-recording-by-pressing')"
          :placeholder="trans('flow-builder.enter-value')"
          :valid-state="isValid"
          data-cy="end-recording-digit--selector" />
      </template>
    </validation-message>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = withDefaults(defineProps<{
  hasIvr?: boolean,
  block: IBlock,
}>(), {
  hasIvr: true,
})

const emit = defineEmits<{commitEndRecordingDigitsChange: [value: string]}>()

const endRecordingDigits = computed({
  get: (): string => props.block?.config?.ivr?.end_recording_digits ?? '',
  set(value: string) {
    emit('commitEndRecordingDigitsChange', value)
  },
})
</script>
