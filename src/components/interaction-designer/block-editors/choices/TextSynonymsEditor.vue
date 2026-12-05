<template>
  <div class="text-synonyms-editor">
    <validation-message
      v-for="({ test_expression, visible_expression, globalIndex }, synonymIndex) in synonymsForLanguage"
      :key="synonymIndex"
      :message-key="`block/${block.uuid}/config/choices/${index}/text_tests/${globalIndex}/test_expression`">
      <template #input-control="{ isValid }">
        <expression-input
          ref="expressionInputs"
          :current-expression="visible_expression"
          :title="test_expression"
          :label="''"
          :placeholder="trans('flow-builder.enter-expression')"
          :valid-state="isValid"
          class="mb-1"
          @commitExpressionChange="updateCurrentExpression(synonymIndex, $event)" />
      </template>
    </validation-message>

    <!--empty input to add new synonyms-->
    <expression-input
      :current-expression="draftExpression"
      :label="''"
      :placeholder="trans('flow-builder.enter-expression')"
      class="mb-1"
      @commitExpressionChange="addNewExpression" />
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, ref, useTemplateRef} from 'vue'
import {IChoice, ISelectOneResponseBlock} from '@floip/flow-runner'
import {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_SelectOneResponseBlockStore'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {trans} from '@/lib/filters/lang'
import {testExpressionToChoice} from '@/components/interaction-designer/block-editors/choices/expressionTransformers'

const props = defineProps<{
  block: ISelectOneResponseBlock,
  currentChoice: IChoice,
  index: number,
  langId: string,
}>()

const expressionInputEditors = useTemplateRef<Array<{focus: () => void}>>('expressionInputs')

/**
 * Local state is safe for undo/redo: the modal's UI re-renders before an undo/redo action runs (CORE-573).
 */
const draftExpression = ref('')

const choiceTests = computed(() => props.currentChoice.text_tests)

const synonymsForLanguage = computed(() => choiceTests.value!
  .map((text_test, globalIndex) => ({
    ...text_test,
    visible_expression: testExpressionToChoice(text_test.test_expression),
    globalIndex,
  }))
  .filter(({language}) => language === props.langId))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function updateCurrentExpression(testIndex: number, value: any): void {
  if (value > '') {
    void dispatchBlockTypeAction(BLOCK_TYPE, 'choice_setSynonymForLanguage', {
      blockId: props.block.uuid,
      resourceId: props.currentChoice.prompt,
      language: props.langId,
      index: testIndex,
      value,
    })
  } else {
    void dispatchBlockTypeAction(BLOCK_TYPE, 'choice_removeTextTestsExpressionOnIndex', {
      choice: props.currentChoice,
      testIndex,
    })

    // Flip the draft so the input re-renders after the deletion
    draftExpression.value = value
    void nextTick(() => {
      draftExpression.value = ''
    })
  }
}

function addNewExpression(value: string): void {
  draftExpression.value = value

  void dispatchBlockTypeAction(BLOCK_TYPE, 'choice_setSynonymForLanguage', {
    blockId: props.block.uuid,
    resourceId: props.currentChoice.prompt,
    language: props.langId,
    value,
  })

  void nextTick(() => {
    draftExpression.value = ''
    expressionInputEditors.value?.at(-1)?.focus()
  })
}

// Imported blocks may lack text_tests[0].test_expression; default it so the key press selector is used.
const testIndex = 0
if (props.currentChoice?.text_tests?.[testIndex]?.test_expression === undefined) {
  updateCurrentExpression(testIndex, {value: props.currentChoice.name})
}
</script>
