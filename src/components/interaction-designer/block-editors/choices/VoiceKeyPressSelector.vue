<template>
  <select
    v-model="keypress"
    class="voice-key-press-selector">
    <option v-for="value in options" :key="value" :disabled="disabled" :value="value">
      {{ value }}
    </option>
  </select>
</template>

<script setup lang="ts">
import {IChoice, ISelectOneResponseBlock} from '@floip/flow-runner'
import {useCommonVoiceChoiceConfig} from './mixins/useCommonVoiceChoiceConfig'

const props = withDefaults(defineProps<{
  block: ISelectOneResponseBlock,
  currentChoice: IChoice,
  index: number,
  disabled?: boolean,
}>(), {
  disabled: false,
})

const {options, keypress} = useCommonVoiceChoiceConfig(props)
</script>

<style scoped>
.key-press-selector {
  width: 4.5em
}
</style>
