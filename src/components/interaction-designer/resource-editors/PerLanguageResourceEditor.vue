<template>
  <div
    v-if="languages.length > 0"
    class="per-language-resource-editor"
    data-cy="resource-editor">
    <div>
      <FbTabs>
        <FbTab
          v-for="({id: languageId, label: language, iso_639_3}) in languages"
          :key="languageId">
          <template #title>
            <span :data-cy="`resource-editor--tab--${iso_639_3}`">
              {{ trans(language || 'flow-builder.unknown-language') }}
            </span>
          </template>
          <per-language-resource-editor-row
            :block="block"
            :language-id="languageId"
            class="tab-content-style" />
        </FbTab>
      </FbTabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, ILanguage} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {FbTab, FbTabs} from '@/components/ui'
import {orderLanguages} from '@/store/flow/flow'
import {useFlowStore} from '@/store/flow'

defineProps<{block: IBlock}>()

const flow = useFlowStore()

const languages = computed((): ILanguage[] => orderLanguages(flow.activeFlow!.languages ?? []))
</script>

<style scoped>
.tab-content-style {
  background: #F4F4F4;
  padding: 10px;
}
</style>
