<template>
  <validation-message
    v-if="hasIvr"
    :message-key="`block/${block.uuid}/config/ivr/max_duration_seconds`">
    <template #input-control="{ isValid }">
      <numeric-editor
        v-model.number="duration"
        :regex-numeric-filtering="'[0-9]'"
        :label="trans('flow-builder.max-duration-in-seconds')"
        :placeholder="trans('flow-builder.enter-value')"
        :valid-state="isValid"
        data-cy="max-duration--input"
        class="max-duration-seconds-editor" />
    </template>
  </validation-message>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {get} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = withDefaults(defineProps<{
  block: IBlock,
  hasIvr?: boolean,
}>(), {
  hasIvr: true,
})

const emit = defineEmits<{commitMaxDurationChange: [value: number]}>()

const defaultMaxDuration = 60

const duration = computed<number>({
  get: () => get(props.block, 'config.ivr.max_duration_seconds', ''),
  set: (value) => emit('commitMaxDurationChange', value),
})

if (!duration.value) {
  duration.value = defaultMaxDuration
}
</script>
