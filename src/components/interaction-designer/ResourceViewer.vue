<template>
  <div
    class="resource-viewer"
    data-cy="resource-viewer--page">
    <slot name="vendor-header" />
    <div class="resource-viewer-contents">
      <resource-viewer-block
        v-for="block in flow.activeFlow?.blocks ?? []"
        v-show="visibleBlocks === null || visibleBlocks.includes(block.uuid)"
        :id="`block/${block.uuid}`"
        :key="block.uuid"
        :block="block"
        @change="debounce_persistFlow" />
    </div>
    <slot name="vendor-footer" />
  </div>
</template>

<script setup lang="ts">
import {onMounted} from 'vue'
import {debounce} from 'lodash'
import {DEBOUNCE_FLOW_PERSIST_MS} from '@/lib/constants'
import {useFlowStore} from '@/store/flow'
import {useBuilderStore} from '@/store/builder'

withDefaults(defineProps<{
  // if null, all blocks are visible
  visibleBlocks?: string[] | null,
}>(), {
  visibleBlocks: null,
})

const flow = useFlowStore()
const builder = useBuilderStore()

const debounce_persistFlow = debounce(() => builder.persistFlowAndHandleUiState(), DEBOUNCE_FLOW_PERSIST_MS)

onMounted(() => {
  console.debug('VueJS flow resources viewer mounted!')
})
</script>

<style lang="scss">
.resource-viewer {
  background: white;

  .block-content-filter {
    margin-top: 5px;
    padding-right: 15px;
  }

  .block-content-filter-warning {
    margin-left: 1em;
    margin-right: 1em;
  }

  .label {
    transition: all 200ms ease-in-out;

    .small, small {
      color: inherit !important;
    }
  }

  .tree-block-container {
    min-height: 0;
    padding-bottom: 0;
  }
}
</style>
