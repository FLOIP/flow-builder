<template>
  <validation-message
    #input-control="{ isValid }"
    :message-key="`block/${block!.uuid}/config/validation_maximum`">
    <div
      class="maximum-numeric-editor"
      data-cy="maximum-numeric--editor">
      <numeric-editor
        v-model.number="maxValue"
        :regex-numeric-filtering="'[0-9]'"
        :label="trans('flow-builder.maximum-value-(inclusive)')"
        :placeholder="trans('flow-builder.enter-value')"
        :valid-state="isValid" />
    </div>
  </validation-message>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})

const emit = defineEmits<{commitValidationMaximumChange: [value: number | undefined]}>()

const maxValue = computed<number | undefined>({
  get: () => props.block!.config.validation_maximum as number | undefined,
  set: (value) => emit('commitValidationMaximumChange', value),
})
</script>
