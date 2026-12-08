<template>
  <validation-message
    v-if="hasIvr"
    :message-key="`block/${block.uuid}/config/ivr/max_digits`">
    <template #input-control="{ isValid }">
      <div
        class="max-digit-editor"
        data-cy="max-digit--editor">
        <numeric-editor
          v-model.number="maxDigits"
          :regex-numeric-filtering="'[0-9]'"
          :label="trans('flow-builder.maximum-digits')"
          :placeholder="trans('flow-builder.enter-value')"
          :tooltip-hint="trans('flow-builder.max-digits-help-text')"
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

const props = withDefaults(defineProps<{
  block: IBlock,
  hasIvr?: boolean,
}>(), {
  hasIvr: true,
})

const emit = defineEmits<{commitMaxDigitsChange: [value: number]}>()

const maxDigits = computed<number>({
  get: () => get(props.block, 'config.ivr.max_digits', ''),
  set: (value) => emit('commitMaxDigitsChange', value),
})
</script>
