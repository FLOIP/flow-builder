<template>
  <tr
    class="voice-mapping-row"
    data-cy="voice-mapping-entry">
    <td class="d-flex">
      {{ currentChoice.name }}
      <div class="custom-control custom-checkbox ml-auto">
        <input
          :id="`useExpression-${index}`"
          v-model="shouldUseExpression"
          :name="`useExpression-${index}`"
          class="custom-control-input"
          type="checkbox">
        <label
          :for="`useExpression-${index}`"
          class="custom-control-label font-weight-normal">
          {{ trans('flow-builder.use-expressions') }}
        </label>
      </div>
    </td>
    <td>
      <div class="d-flex justify-content-center">
        <key-press-selector
          :block="block"
          :current-choice="currentChoice"
          :disabled="shouldUseExpression"
          :index="index" />
      </div>
    </td>
    <td>
      <validation-message
        #input-control="{ isValid }"
        :message-key="`block/${block.uuid}/config/choices/${index}/ivr_test/test_expression`">
        <expression-input
          :current-expression="currentExpression"
          :label="''"
          :placeholder="trans('flow-builder.enter-expression')"
          :valid-state="isValid"
          class="mb-1"
          :disabled="!shouldUseExpression"
          @commitExpressionChange="updateCurrentExpression" />
      </validation-message>
    </td>
  </tr>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IChoice, ISelectOneResponseBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import KeyPressSelector from './VoiceKeyPressSelector.vue'
import {useCommonVoiceChoiceConfig} from './mixins/useCommonVoiceChoiceConfig'

const props = defineProps<{
  block: ISelectOneResponseBlock,
  currentChoice: IChoice,
  index: number,
}>()

const flow = useFlowStore()
const {
  BLOCK_RESPONSE_EXPRESSION,
  currentExpression,
  isKeyPressIdentifiable,
  keypress,
  updateCurrentExpression,
} = useCommonVoiceChoiceConfig(props)

const shouldUseExpression = computed<boolean>({
  get() {
    return !isKeyPressIdentifiable.value
  },
  set(value) {
    if (value) {
      updateCurrentExpression('')
    } else {
      updateCurrentExpression(`${BLOCK_RESPONSE_EXPRESSION} = '${keypress.value}'`)
    }
  },
})

// Imported blocks may lack ivr_test.test_expression; default it so the key press selector is used.
if (flow.hasVoiceMode === true && props.currentChoice?.ivr_test?.test_expression === undefined) {
  updateCurrentExpression(`${BLOCK_RESPONSE_EXPRESSION} = '${keypress.value}'`)
}
</script>

<style scoped>

</style>
