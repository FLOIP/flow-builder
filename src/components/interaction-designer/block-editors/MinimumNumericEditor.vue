<template>
  <validation-message
    #input-control="{ isValid }"
    :message-key="`block/${block!.uuid}/config/validation_minimum`">
    <div
      class="minimum-numeric-editor"
      data-cy="minimum-numeric--editor">
      <numeric-editor
        v-model.number="minValue"
        :regex-numeric-filtering="'[0-9]'"
        :label="trans('flow-builder.minimum-value-(inclusive)')"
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

const emit = defineEmits<{commitValidationMinimumChange: [value: number | undefined]}>()

const minValue = computed<number | undefined>({
  get: () => props.block!.config.validation_minimum as number | undefined,
  set: (value) => emit('commitValidationMinimumChange', value),
})
</script>
