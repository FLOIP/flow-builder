<template>
  <div class="exit-block-editor-toggle">
    <template v-if="isEditable && hasClipboard">
      <div class="form-group">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          :class="{active: isExitBlock}"
          @click="toggleExitBlock">
          <template v-if="isExitBlock">
            {{ trans('flow-builder.unset-as-exit-block') }}
          </template>
          <template v-else>
            {{ trans('flow-builder.set-as-exit-block') }}
          </template>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, IFlow} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  flow: IFlow,
  blockId?: IBlock['uuid'],
  isEditable?: boolean,
  hasClipboard?: boolean,
}>(), {
  blockId: '',
  isEditable: true,
  hasClipboard: false,
})

const flowStore = useFlowStore()

const isExitBlock = computed(() => props.blockId === props.flow.exit_block_id)

function toggleExitBlock(): void {
  flowStore.flow_setExitBlockId({
    flowId: props.flow.uuid,
    blockId: isExitBlock.value ? '' : props.blockId,
  })
}
</script>
