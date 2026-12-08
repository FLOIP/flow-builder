import {computed, ref} from 'vue'
import {IContext} from '@floip/flow-runner'
import {useClipboardStore} from '@/store/clipboard'

export interface PromptKindProps {
  index?: number,
  isComplete?: boolean,
  goNext?: () => unknown,
  onEditComplete?: (index: number) => unknown,
  context?: IContext,
}

/** Shared state and handlers of the clipboard simulator prompt kinds. */
export function usePromptKind(props: PromptKindProps) {
  const clipboard = useClipboardStore()

  const errorMsg = ref<string | null>(null)
  const isBlockInteraction = ref(false)

  const isFocused = computed(() => clipboard.isBlockFocused(props.index!))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prompt = computed<any>(() => clipboard.getBlockPrompt(props.index!))

  function checkIsValid(value: unknown): void {
    try {
      prompt.value.validate(value)
      errorMsg.value = ''
    } catch (e) {
      errorMsg.value = (e as Error).message
    }
  }

  async function submitAnswerCommon(value: unknown): Promise<void> {
    if (!errorMsg.value) {
      if (isBlockInteraction.value) {
        await props.onEditComplete!(props.index!)
        isBlockInteraction.value = false
      }
      prompt.value.value = value
      clipboard.setIsFocused({index: props.index!, value: false})
      props.goNext!()
    }
  }

  function editBlockCommon(): void {
    clipboard.setLastBlockUnEditable()
    clipboard.setIsFocused({index: props.index!, value: true})
    isBlockInteraction.value = true
  }

  function onCancelCommon(): void {
    clipboard.setLastBlockEditable()
    clipboard.setIsFocused({index: props.index!, value: false})
    isBlockInteraction.value = false
    errorMsg.value = ''
  }

  return {
    errorMsg,
    isBlockInteraction,
    isFocused,
    prompt,
    checkIsValid,
    submitAnswerCommon,
    editBlockCommon,
    onCancelCommon,
  }
}
