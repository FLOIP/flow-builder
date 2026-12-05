<template>
  <div class="text-editor">
    <label
      v-if="label"
      :class="labelClass">{{ label }}</label>
    <textarea
      class="form-control"
      :class="{ 'is-invalid': isInvalid }"
      :placeholder="placeholder"
      :value="modelValue"
      :rows="rows"
      @keydown="emit('keydown', $event)"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

const props = withDefaults(defineProps<{
  label: string | number,
  labelClass?: string,
  placeholder: string,
  modelValue?: string,
  validState?: boolean,
  rows?: number,
}>(), {
  labelClass: 'text-primary',
  modelValue: undefined,
  validState: false,
  rows: 1,
})

const emit = defineEmits<{
  'update:modelValue': [value: string],
  keydown: [event: KeyboardEvent],
}>()

const isInvalid = computed(() => typeof props.validState === 'boolean' && !props.validState)
</script>
