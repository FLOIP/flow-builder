<template>
  <!--Resource editors grouped by language-->
  <div
    v-if="resource"
    class="per-language-resource-editor-row d-flex flex-column">
    <div
      v-for="mode in modes"
      :key="mode"
      class="mbx-4">
      <header class="d-flex mb-2">
        <font-awesome-icon
          v-if="iconsMap.get(mode)"
          :class="{'custom-icons': iconsMap.get(mode)[0] === 'fac', 'library-icons': iconsMap.get(mode)[0] !== 'fac'}"
          :icon="iconsMap.get(mode)" />
        <h6 class="ml-3 mb-0 align-self-center">
          {{ trans(`flow-builder.${mode.toLowerCase()}-content`) }}
        </h6>
      </header>

      <resource-editor-cell
        v-for="contentType in discoverContentTypesFor(mode)"
        :key="contentType"
        :block="block"
        :content-type="contentType"
        :language-id="languageId"
        :mode="mode" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, IResource, SupportedMode} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {discoverContentTypesFor} from '@/store/flow/utils/resourceHelpers'
import {orderModes} from '@/store/flow/flow'
import {useFlowStore} from '@/store/flow'

const props = defineProps<{
  block: IBlock,
  languageId: string,
}>()

const flow = useFlowStore()

const iconsMap = new Map<string, any>([
  [SupportedMode.SMS, ['fac', 'message']],
  [SupportedMode.TEXT, ['fac', 'text']],
  [SupportedMode.USSD, ['fac', 'ussd']],
  [SupportedMode.IVR, ['fac', 'audio']],
  [SupportedMode.RICH_MESSAGING, ['far', 'comment-dots']],
  [SupportedMode.OFFLINE, ['fas', 'mobile-alt']],
])

const resource = computed((): IResource => flow.resourcesByUuidOnActiveFlow[props.block.config.prompt])

const modes = computed((): SupportedMode[] => orderModes(flow.activeFlow!.supported_modes))
</script>

<style scoped>
.custom-icons {
  height: 1.25em;
  width: 1.25em;
}
.library-icons {
  margin-top: 2px;
}
</style>
