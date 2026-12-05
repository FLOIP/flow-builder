<template>
  <div class="message">
    <div class="d-flex justify-content-between">
      <slot name="title" />
      <i
        v-if="!isFocused && !isComplete"
        class="glyphicon glyphicon-pencil cursor-pointer"
        @click="editBlockCommon" />
    </div>
    <slot name="content" />
    <block-action-buttons
      class="sm-room-above"
      :is-disabled="false"
      :is-focused="isFocused"
      :on-next-clicked="submitAnswer"
      :is-block-interaction="isBlockInteraction"
      :on-cancel-clicked="onCancelCommon" />
  </div>
</template>

<script setup lang="ts">
import {IContext} from '@floip/flow-runner'
import {usePromptKind} from '../shared/usePromptKind'
import BlockActionButtons from '../shared/BlockActionButtons.vue'

const props = withDefaults(defineProps<{
  index?: number,
  isComplete?: boolean,
  goNext?: () => unknown,
  onEditComplete?: (index: number) => unknown,
  context?: IContext,
}>(), {
  index: undefined,
  isComplete: undefined,
  goNext: undefined,
  onEditComplete: undefined,
  context: undefined,
})

const {isFocused, isBlockInteraction, submitAnswerCommon, editBlockCommon, onCancelCommon} = usePromptKind(props)

async function submitAnswer(): Promise<void> {
  await submitAnswerCommon(null)
}
</script>
