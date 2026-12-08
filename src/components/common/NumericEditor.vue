<template>
  <div class="numeric-editor">
    <label class="text-primary mb-0 d-flex justify-content-between">
      {{ label }}
      <font-awesome-icon
        v-if="tooltipHint"
        v-tooltip.hover="tooltipHint"
        :icon="['fas', 'info-circle']"
        class="fa-btn text-primary" />
    </label>
    <div class="small mb-2">
      {{ subTitle }}
    </div>
    <div>
      <input
        type="number"
        min="0"
        class="form-control"
        :class="{ 'is-invalid': isInvalid }"
        :placeholder="placeholder"
        :value="modelValue"
        @keypress="filterNumeric"
        @keydown="emit('keydown', $event)"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)">
    </div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

const props = withDefaults(defineProps<{
  validState?: boolean,
  label: string | number,
  placeholder?: string,
  modelValue?: string | number,
  regexNumericFiltering?: string,
  subTitle?: string,
  tooltipHint?: string,
}>(), {
  validState: false,
  placeholder: '',
  modelValue: undefined,
  regexNumericFiltering: '[0-9-]',
  subTitle: '',
  tooltipHint: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string],
  keydown: [event: KeyboardEvent],
}>()

// Strict comparison, because `undefined` doesn't mean invalid
const isInvalid = computed(() => typeof props.validState === 'boolean' && !props.validState)

function filterNumeric(e: KeyboardEvent): void {
  if ((new RegExp(props.regexNumericFiltering, 'g').exec(e.key)) === null) {
    e.preventDefault()
  }
}
</script>
