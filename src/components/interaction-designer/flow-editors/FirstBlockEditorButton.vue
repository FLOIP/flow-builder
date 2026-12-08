<template>
  <div class="first-block-editor-button">
    <template v-if="isEditable">
      <div class="form-group">
        <button
          type="button"
          class="btn btn-sm w-100"
          :class="{'btn-outline-primary': !isStartBlock, 'btn-primary': isStartBlock}"
          :disabled="isStartBlock"
          @click="setStartBlock($event)">
          <font-awesome-icon
            :icon="['fac', 'enter']"
            class="fa-btn" />
          <template v-if="isStartBlock">
            {{ trans('flow-builder.currently-set-as-starting-block') }}
          </template>
          <template v-else>
            {{ trans('flow-builder.set-as-starting-block') }}
          </template>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  isEditable?: boolean,
  blockId?: IBlock['uuid'],
}>(), {
  isEditable: true,
  blockId: undefined,
})

const flowStore = useFlowStore()

const isStartBlock = computed(() => props.blockId === flowStore.activeFlow!.first_block_id)

function setStartBlock(_event: MouseEvent): void {
  flowStore.flow_setFirstBlockId({
    flowId: flowStore.activeFlow!.uuid,
    blockId: props.blockId!,
  })
}
</script>
