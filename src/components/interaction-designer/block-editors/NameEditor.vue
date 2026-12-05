<template>
  <div
    class="name-editor mt-3"
    data-cy="name--editor">
    <validation-message :message-key="`block/${block.uuid}/name`">
      <template #input-control="{ isValid }">
        <div v-if="editBlockName || isValid === false">
          <h6>{{ trans('flow-builder.edit-block-code') }}</h6>
          <div class="d-flex">
            <text-editor
              v-model="blockName"
              class="w-100"
              :label="''"
              :placeholder="trans('flow-builder.enter-block-code')"
              :valid-state="isValid"
              data-cy="name-editor--input"
              @keydown="filterName" />
            <span
              class="btn btn-primary btn-xs align-self-center ml-2"
              data-cy="name-editor--save-btn"
              @click="handleCompleteEditing">
              <font-awesome-icon
                :icon="['fas', 'check']"
                class="fa-btn" />
            </span>
          </div>
        </div>
        <div
          v-else
          class="d-flex justify-content-between">
          <div class="block-code align-self-center">
            <h6 class="d-inline">
              {{ trans('flow-builder.code') }}:
            </h6>
            <span> {{ blockName }} </span>
          </div>
          <span
            class="btn btn-primary btn-xs align-self-baseline ml-2"
            data-cy="name-editor--edit-btn"
            @click="editBlockName = true">
            <font-awesome-icon
              :icon="['far', 'edit']"
              class="fa-btn" />
          </span>
        </div>
      </template>
    </validation-message>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, IBlockUIMetadata} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = defineProps<{block: IBlock}>()

const flow = useFlowStore()

const blockName = computed<IBlock['name']>({
  get: () => props.block.name,
  set: (value) => {
    flow.block_setName({
      blockId: props.block.uuid,
      value,
      lockAutoUpdate: true,
    })
  },
})

const editBlockName = computed<IBlockUIMetadata['editBlockName']>({
  get: () => props.block.vendor_metadata?.floip.ui_metadata.is_block_name_editable ?? false,
  set: (value) => {
    flow.block_updateVendorMetadataByPath({
      blockId: props.block.uuid,
      path: 'floip.ui_metadata.is_block_name_editable',
      value,
    })
  },
})

function filterName(e: KeyboardEvent): void {
  // Consider user input as name editing
  editBlockName.value = true

  if (e.key.match(/\W+|Enter/g)) {
    e.preventDefault()
  }
}

function handleCompleteEditing(): void {
  editBlockName.value = false

  if (blockName.value === '') {
    // This will turn on automatic name generation from the label
    flow.block_resetName({
      blockId: props.block.uuid,
    })
  }
}
</script>

<style scoped>
.block-code {
  word-break: break-all;
}
</style>
