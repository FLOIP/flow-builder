<template>
  <div
    :id="messageKey"
    class="validation-message form-group">
    <slot
      name="input-control"
      :isValid="isValid" />
    <small
      v-if="!shouldHideValidation"
      class="text-danger">
      {{ errorMessage }}
    </small>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {trans} from '@/lib/filters/lang'
import {useValidationStore} from '@/store/validation'

const props = withDefaults(defineProps<{
  messageKey?: string,
  shouldHideValidation?: boolean,
  overrides?: Record<string, string>,
}>(), {
  messageKey: undefined,
  shouldHideValidation: false,
  overrides: undefined,
})

const validation = useValidationStore()

const messageOverrides = computed(() => Object.entries(props.overrides ?? {}).reduce((map, [lookupKey, replaceKey]) => {
  map.set(
    trans(`flow-builder-validation.${lookupKey}`),
    trans(`flow-builder-validation.${replaceKey}`),
  )
  return map
}, new Map<string, string>()))

const errorMessage = computed(() => {
  const flattenErrorMessages = validation.flattenErrorMessages
  // get value by property (not by path like with lodash.get()), as the messageKey can contain `.` chars
  if (!Object.prototype.hasOwnProperty.call(flattenErrorMessages, props.messageKey!)) {
    return ''
  }

  const message = flattenErrorMessages[props.messageKey!]
  const messageText = messageOverrides.value.has(message)
    ? messageOverrides.value.get(message)!
    : message

  return messageText.trim().replace(/^(.)/, m => m.toUpperCase())
})

const isValid = computed(() => !errorMessage.value)
</script>
