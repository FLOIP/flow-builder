<template>
  <div class="keypad-digits-selector">
    <label class="text-primary">{{ label }}</label>
    <vue-multiselect
      v-model="selectedOption"
      :class="{ invalid: validState === false }"
      :options="options"
      :placeholder="placeholder"
      :show-labels="false"
      :preselect-first="true"
      track-by="name"
      label="label" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import VueMultiselect from 'vue-multiselect'
import {trans} from '@/lib/filters/lang'

const KEYS = '1234567890#*'

type MultiselectOption = {
  name: string,
  label: string,
};

const props = withDefaults(defineProps<{
  label: string,
  modelValue: string,
  placeholder?: string,
  validState?: boolean,
}>(), {
  placeholder: '',
  validState: true,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | undefined],
}>()

const options = computed<MultiselectOption[]>(() => [
  {
    name: KEYS,
    label: trans('flow-builder.any-key'),
  },
  ...KEYS.split('').map((key) => ({
    name: key,
    label: key,
  })),
])

const selectedOption = computed<MultiselectOption | undefined>({
  get: () => options.value.find((option) => props.modelValue.includes(option.name)),
  set: (value) => emit('update:modelValue', value?.name),
})
</script>

<style lang="css" scoped>
.invalid >>> .multiselect__tags {
  border-color: #dc3545;
}
</style>
