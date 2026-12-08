<template>
  <validation-message
    :message-key="`block/${block.uuid}/config/accuracy_timeout_seconds`">
    <template #input-control="{ isValid }">
      <div
        class="timeout-editor"
        data-cy="accuracy-timeout--editor">
        <numeric-editor
          v-model.number="timeout"
          :regex-numeric-filtering="'[0-9]'"
          :label="trans('flow-builder.accuracy-timeout-in-seconds')"
          :placeholder="trans('flow-builder.enter-value')"
          :valid-state="isValid" />
      </div>
    </template>
  </validation-message>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {get} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = defineProps<{block: IBlock}>()

const emit = defineEmits<{commitAccuracyTimeoutSecondsChange: [value: number]}>()

const defaultValue = 120

const timeout = computed<number>({
  get: () => get(props.block, 'config.accuracy_timeout_seconds', defaultValue),
  set: (value) => emit('commitAccuracyTimeoutSecondsChange', value),
})
</script>
