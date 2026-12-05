<template>
  <div class="float-editor">
    <label class="text-primary">{{ label }}</label>
    <div>
      <input
        type="number"
        :min="min"
        class="form-control"
        :class="{ 'is-invalid': isInvalid }"
        :placeholder="placeholder"
        :value="modelValue"
        :step="step"
        @keypress="filterFloat"
        @keydown="emit('keydown', $event)"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)">
    </div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

const props = withDefaults(defineProps<{
  label: string | number,
  placeholder?: string,
  step?: string,
  modelValue: string | number,
  // Meaning it's accepting negative by default
  min?: string | number,
  regexFloatFiltering?: string,
  validState?: boolean,
}>(), {
  placeholder: '',
  step: '0.1',
  min: '',
  regexFloatFiltering: '[0-9-.,]',
  validState: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string],
  keydown: [event: KeyboardEvent],
}>()

const isInvalid = computed(() => typeof props.validState === 'boolean' && !props.validState)

function filterFloat(e: KeyboardEvent): void {
  if ((new RegExp(props.regexFloatFiltering, 'g').exec(e.key)) === null) {
    e.preventDefault()
  }
}
</script>
