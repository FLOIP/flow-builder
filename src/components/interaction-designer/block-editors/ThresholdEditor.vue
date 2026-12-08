<template>
  <ValidationMessage :message-key="`block/${block.uuid}/config/accuracy_threshold_meters`">
    <template #input-control="{ isValid }">
      <div
        class="threshold-editor"
        data-cy="accuracy-threshold--editor">
        <float-editor
          v-model.number="threshold"
          :min="0"
          :regex-float-filtering="'[0-9.,]'"
          :label="trans('flow-builder.accuracy-threshold-in-meters')"
          :placeholder="trans('flow-builder.enter-value')"
          :valid-state="isValid" />
      </div>
    </template>
  </ValidationMessage>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {get} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = defineProps<{block: IBlock}>()

const emit = defineEmits<{commitAccuracyThresholdMetersChange: [value: number]}>()

const defaultValue = 5.0

const threshold = computed<number>({
  get: () => get(props.block, 'config.accuracy_threshold_meters', defaultValue),
  set: (value) => emit('commitAccuracyThresholdMetersChange', value),
})
</script>
