<template>
  <tr
    class="text-mapping-row"
    data-cy="text-mapping-entry">
    <td>
      {{ currentChoice.name }}
    </td>
    <td>
      <text-synonyms-editor
        :block="block"
        :current-choice="currentChoice"
        :index="index"
        :lang-id="langId" />
    </td>
  </tr>
</template>

<script setup lang="ts">
import {IChoice, ISelectOneResponseBlock} from '@floip/flow-runner'
import TextSynonymsEditor from './TextSynonymsEditor.vue'

defineProps<{
  block: ISelectOneResponseBlock,
  currentChoice: IChoice,
  index: number,
  langId: string,
}>()
</script>

<style scoped>

</style>
