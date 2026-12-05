<template>
  <!--Resource editors grouped by mode (channel)-->
  <div
    v-if="resource"
    class="per-mode-resource-editor-row d-flex flex-wrap">
    <div
      v-for="({id: languageId, label: language}) in languages"
      :key="languageId"
      class="col-3">
      <header class="d-flex">
        <div class="mr-auto">
          {{ language ? language : trans('flow-builder.unknown-language') }}
        </div>
      </header>

      <resource-editor-cell
        v-for="contentType in discoverContentTypesFor(mode as SupportedMode)"
        :key="contentType"
        :block="block"
        :content-type="contentType"
        :language-id="languageId"
        :mode="mode"
        @change="emit('change')" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, ILanguage, IResource} from '@floip/flow-runner'
import type {SupportedMode} from '@floip/flow-runner/src/flow-spec/SupportedMode'
import {trans} from '@/lib/filters/lang'
import {discoverContentTypesFor} from '@/store/flow/utils/resourceHelpers'
import {orderLanguages} from '@/store/flow/flow'
import {useFlowStore} from '@/store/flow'

const props = defineProps<{
  block: IBlock,
  mode: string,
}>()

const emit = defineEmits<{change: []}>()

const flow = useFlowStore()

const resource = computed((): IResource => flow.resourcesByUuidOnActiveFlow[props.block.config.prompt])

const languages = computed((): ILanguage[] => orderLanguages(flow.activeFlow!.languages ?? []))
</script>
