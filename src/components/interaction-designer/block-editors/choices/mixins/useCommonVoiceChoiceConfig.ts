import {computed} from 'vue'
import {IChoice, ISelectOneResponseBlock} from '@floip/flow-runner'
import {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_SelectOneResponseBlockStore'
import {BLOCK_RESPONSE_EXPRESSION} from '@/store/flow/block/choice'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

export interface CommonVoiceChoiceConfigProps {
  block: ISelectOneResponseBlock,
  currentChoice: IChoice,
  index: number,
}

export const KEY_PRESS_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*']

// eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
export function useCommonVoiceChoiceConfig(props: CommonVoiceChoiceConfigProps) {
  const options = KEY_PRESS_OPTIONS

  const currentExpression = computed(() => props.currentChoice.ivr_test?.test_expression)

  const currentExpressionWithoutSpaces = computed(() => currentExpression.value !== undefined
    ? currentExpression.value.replace(/\s/g, '')
    : undefined)

  const estimatedKeyPress = computed(() => String(currentExpressionWithoutSpaces.value?.split('\'')?.[1]))

  /**
   * True when the expression starts with `block.response='` (floip schema) or `@block.response='` (partner flows)
   * and the estimated key press is one of the options.
   */
  const isKeyPressIdentifiable = computed(() => {
    // Throws on an undefined expression, as the Vue 2 mixin did.
    const expression = currentExpressionWithoutSpaces.value as string
    if (
      expression.endsWith('\'')
      && (expression.startsWith(`${BLOCK_RESPONSE_EXPRESSION}='`)
      || expression.startsWith(`@${BLOCK_RESPONSE_EXPRESSION}='`))
    ) {
      return options.includes(estimatedKeyPress.value)
    }

    return false
  })

  function updateCurrentExpression(value: string): void {
    void dispatchBlockTypeAction(BLOCK_TYPE, 'block_setChoiceIvrExpressionOnIndex', {
      blockId: props.block.uuid,
      index: props.index,
      value,
    })
  }

  const keypress = computed<string>({
    get() {
      if (isKeyPressIdentifiable.value) {
        return estimatedKeyPress.value
      }

      // Incremental value from the choice's position, ignoring existing ivr_test values
      const nextIndex = Number(props.index) + 1
      return nextIndex <= 9 ? String(nextIndex) : '*'
    },
    set(value) {
      updateCurrentExpression(`${BLOCK_RESPONSE_EXPRESSION} = '${value}'`)
    },
  })

  return {
    options,
    BLOCK_RESPONSE_EXPRESSION,
    currentExpression,
    currentExpressionWithoutSpaces,
    estimatedKeyPress,
    isKeyPressIdentifiable,
    keypress,
    updateCurrentExpression,
  }
}
