<template>
  <div class="select-many">
    <div class="d-flex justify-content-between">
      <slot name="title" />
      <i
        v-if="!isFocused && !isComplete"
        class="glyphicon glyphicon-pencil cursor-pointer"
        @click="editBlock" />
    </div>
    <slot name="content" />

    <div class="form-group">
      <div
        v-for="(option, index) in options"
        :key="index"
        class="form-check">
        <input
          :id="String(index)"
          v-model="selectedChoices"
          type="checkbox"
          name="select-many"
          class="form-check-input"
          :class="{'is-invalid': errorMsg}"
          :value="option.key"
          :disabled="!isFocused"
          @change="checkIsValid(selectedChoices)">
        <label
          class="form-check-label"
          :for="String(index)">{{ option.value }}</label>
      </div>
      <div
        v-if="errorMsg"
        class="text-danger">
        <small>{{ errorMsg }}</small>
      </div>
    </div>

    <block-action-buttons
      class="sm-room-above"
      :is-disabled="false"
      :is-focused="isFocused"
      :on-next-clicked="submitAnswer"
      :is-block-interaction="isBlockInteraction"
      :on-cancel-clicked="onCancel" />
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {Context, IContext} from '@floip/flow-runner'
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

const selectedChoices = ref<string[]>([])
const options = ref<{key: string, value: string}[]>([])
const backUpValue = ref<string[]>([])

function setOptions(): void {
  const {choices} = prompt.value.config
  choices.forEach((choice: {key: string, value: string}) => {
    try {
      const option = Context.prototype.getResource.call(props.context, choice.value).getText()
      options.value.push({
        key: choice.key,
        value: option,
      })
    } catch (e) {
      console.warn('error fetching resource ')
    }
  })
}

onMounted(() => {
  setOptions()
})

async function submitAnswer(): Promise<void> {
  checkIsValid(selectedChoices.value)
  await submitAnswerCommon(selectedChoices.value)
}

function editBlock(): void {
  editBlockCommon()
  backUpValue.value = prompt.value.value
}

function onCancel(): void {
  onCancelCommon()
  selectedChoices.value = backUpValue.value
}
</script>
