<template>
  <div class="numeric">
    <div class="d-flex justify-content-between">
      <slot name="title" />
      <i
        v-if="!isFocused && !isComplete"
        class="glyphicon glyphicon-pencil cursor-pointer"
        @click="editBlock" />
    </div>
    <slot name="content" />

    <div class="input-group has-validation">
      <input
        v-model="enteredValue"
        class="form-control"
        :class="{'is-invalid': errorMsg}"
        type="number"
        required
        :disabled="!isFocused"
        :min="prompt.config.min"
        :max="prompt.config.max"
        @keyup="checkIsValid(+enteredValue)">
      <div
        v-if="errorMsg"
        class="invalid-feedback">
        <small>{{ errorMsg }}</small>
      </div>
    </div>

    <block-action-buttons
      class="mt-3"
      :is-disabled="!!errorMsg"
      :is-focused="isFocused"
      :on-next-clicked="submitAnswer"
      :is-block-interaction="isBlockInteraction"
      :on-cancel-clicked="onCancel" />
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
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

const {
  errorMsg, isBlockInteraction, isFocused, prompt, checkIsValid, submitAnswerCommon, editBlockCommon, onCancelCommon,
} = usePromptKind(props)

const enteredValue = ref('')
const backUpValue = ref('')

async function submitAnswer(): Promise<void> {
  const value = +enteredValue.value
  checkIsValid(value)
  await submitAnswerCommon(value)
}

function editBlock(): void {
  editBlockCommon()
  backUpValue.value = prompt.value.value
}

function onCancel(): void {
  onCancelCommon()
  enteredValue.value = backUpValue.value
}
</script>
