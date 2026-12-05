<template>
  <div class="expression-input form-group">
    <label
      v-if="label"
      :class="labelClass">{{ label }}</label>

    <div class="input-group">
      <div
        v-if="prependText"
        class="input-group-prepend">
        <span class="input-group-text">{{ prependText }}</span>
      </div>
      <textarea
        ref="input"
        v-model="expression"
        :class="['form-control', {'is-invalid': isInvalid}]"
        :disabled="disabled"
        :rows="rows"
        :placeholder="placeholder"
        :data-cy="cypressDataAttribute"
        @click="handleClick()"
        @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)" />
    </div>
    <div ref="suggest" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import AutoSuggest from '@avcs/autosuggest'
import '@avcs/autosuggest/dropdown.css'
import {computed, nextTick, onMounted, onUpdated, useTemplateRef} from 'vue'
import {ISuggestion} from '@/lib/types'
import {getSuggestions} from '@/lib/suggestions'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'

interface IAutoSuggest {
  dropdown: {
    dropdown: HTMLDivElement,
    dropdownContent: HTMLUListElement,
  },
}

const props = withDefaults(defineProps<{
  label: string | number,
  labelClass?: string,
  placeholder?: string,
  currentExpression?: string,
  expressionIdentifier?: string | number | null,
  rows?: number,
  validState?: boolean | null,
  prependText?: string,
  disabled?: boolean,
  disabledAutoComplete?: boolean,
  cypressDataAttribute?: string,
}>(), {
  labelClass: 'text-primary',
  placeholder: '',
  currentExpression: undefined,
  expressionIdentifier: null,
  rows: 1,
  validState: null,
  prependText: '',
  disabled: false,
  disabledAutoComplete: false,
  cypressDataAttribute: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string],
  commitExpressionChange: [value: string | {identifier: string | number, value: string}],
}>()

const flow = useFlowStore()
const trees = useTreesStore()

const inputRef = useTemplateRef<HTMLTextAreaElement>('input')
const suggestRef = useTemplateRef<HTMLElement>('suggest')

let autoSuggest: IAutoSuggest = {} as IAutoSuggest

const isInvalid = computed(() => props.validState === false)

const expression = computed<string | undefined>({
  get: () => props.currentExpression,
  set: (value) => {
    if (value === undefined) {
      return
    }
    if (props.expressionIdentifier === null) {
      emit('commitExpressionChange', value)
    } else {
      emit('commitExpressionChange', {
        identifier: props.expressionIdentifier,
        value,
      })
    }
  },
})

const suggestions = computed<ISuggestion[]>(() => getSuggestions({
  blocks: flow.activeFlow?.blocks ?? [],
  subscriberPropertyFields: trees.subscriberPropertyFields,
}))

/**
 * Making sure we port the auto-suggest under desired dom
 */
function portAutoSuggestContent(): void {
  const autoSuggestDropdown: HTMLElement = autoSuggest.dropdown?.dropdown
  // override position which came from AutoSuggest original code
  autoSuggestDropdown.style.position = 'relative'
  autoSuggestDropdown.style.left = '0px'
  autoSuggestDropdown.style.top = '0px'

  const {width} = inputRef.value!.getBoundingClientRect()
  autoSuggestDropdown.style.width = `${width}px`
  autoSuggest.dropdown.dropdownContent.style.width = `${width}px`

  // move the created autoSuggestDropdown inside the desired dom
  suggestRef.value?.appendChild(autoSuggestDropdown)
}

/**
 * Delay the portal to make sure AutoSuggest has finished the update.
 */
function debounce_portAutoSuggestContent(): void {
  nextTick(() => {
    setTimeout(() => {
      portAutoSuggestContent()
    }, 500)
  })
}

function handleClick(): void {
  if (props.disabledAutoComplete === false) {
    // this is required in case the user re-clicks at the input without updating the expression
    debounce_portAutoSuggestContent()
  } else {
    console.debug('ExpressionInput', 'handleClick', 'disabledAutoComplete is false')
  }
}

onMounted(() => {
  if (props.disabledAutoComplete === false) {
    const input = inputRef.value!
    autoSuggest = new AutoSuggest({
      caseSensitive: false,
      suggestions: suggestions.value,
      onChange: () => input.dispatchEvent(new Event('input')),
    }, input)

    // Unfortunately there is no `updated()` hook in AutoSuggest, so we will wait a bit
    debounce_portAutoSuggestContent()
  } else {
    console.debug('ExpressionInput', 'mounted', 'disabledAutoComplete is false')
  }
})

onUpdated(() => {
  if (props.disabledAutoComplete === false) {
    // Unfortunately there is no `updated()` hook in AutoSuggest, so we will wait a bit
    debounce_portAutoSuggestContent()
  } else {
    console.debug('ExpressionInput', 'updated', 'disabledAutoComplete is false')
  }
})

function focus(): void {
  inputRef.value!.focus()
}

defineExpose({focus})
</script>
