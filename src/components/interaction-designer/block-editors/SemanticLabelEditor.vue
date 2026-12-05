<template>
  <validation-message
    :message-key="`block/${block.uuid}/semantic_label`">
    <template #input-control="{ isValid }">
      <div class="semantic-label-editor">
        <text-editor
          v-model="semanticLabel"
          :label="trans('flow-builder.block-exit-semantic-label')"
          :placeholder="trans('flow-builder.enter-block-semantic-label')"
          :valid-state="isValid" />
      </div>
    </template>
  </validation-message>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = defineProps<{block: IBlock}>()

const flow = useFlowStore()

const semanticLabel = computed<IBlock['semantic_label']>({
  get: () => props.block.semantic_label ?? '',
  set: (value) => flow.block_setSemanticLabel({blockId: props.block.uuid, value}),
})
</script>
