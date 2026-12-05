<template>
  <div class="exit-semantic-label-editor">
    <text-editor
      v-model="semanticLabel"
      :is-editable="isEditable"
      :label="trans('flow-builder.block-exit-semantic-label')"
      :placeholder="trans('flow-builder.enter-block-exit-semantic-label')" />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlockExit} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = withDefaults(defineProps<{
  isEditable?: boolean,
  exit: IBlockExit,
}>(), {
  isEditable: true,
})

const emit = defineEmits<{commitSemanticLabel: [value: string]}>()

const semanticLabel = computed({
  get: (): string => props.exit.semantic_label ?? '',
  set(value: string) {
    // eslint-disable-next-line vue/no-mutating-props
    props.exit.semantic_label = value
    emit('commitSemanticLabel', value)
  },
})
</script>
