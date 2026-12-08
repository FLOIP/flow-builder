<template>
  <div class="block-toolbar d-flex justify-content-between">
    <div class="header-actions-left">
      <template v-if="builder.isEditable">
        <!--Selection-->
        <font-awesome-icon
          v-if="isBlockSelected"
          v-tooltip.hover="trans('flow-builder.deselect-block')"
          :icon="['far', 'check-circle']"
          class="cursor-pointer text-info"
          data-cy="block-toolbar--deselect-block--btn"
          @click.stop="builder.isEditable && flow.block_deselect({ blockId: block.uuid })" />
        <font-awesome-icon
          v-if="!isBlockSelected"
          v-tooltip.hover="trans('flow-builder.select-block')"
          :icon="['far', 'circle']"
          class="cursor-pointer"
          data-cy="block-toolbar--select-block--btn"
          @click.stop="builder.isEditable && flow.block_select({ blockId: block.uuid })" />
      </template>
    </div>
    <div class="header-actions-right d-flex">
      <slot name="right" />
      <!--Delete-->
      <div
        v-if="builder.isEditable"
        class="mr-1 ml-2">
        <div v-if="isDeleting">
          <button
            class="btn btn-light btn-xs"
            @click.stop="isDeleting = false">
            <small>{{ trans('flow-builder.cancel') }}</small>
          </button>
          <button
            :class="{
              'btn-danger': !isWaitingForConnection && !isActivatedByConnection,
              'btn-secondary': isWaitingForConnection || isActivatedByConnection,
            }"
            class="btn btn-xs ml-1"
            data-cy="block-toolbar--confirm-deletion--btn"
            @click.stop="handleDeleteBlock">
            <small>{{ trans('flow-builder.delete-block') }}</small>
          </button>
        </div>
        <font-awesome-icon
          v-if="!isDeleting"
          v-tooltip.hover="trans('flow-builder.tooltip-delete-block')"
          :icon="['far', 'trash-alt']"
          :class="{
            'text-danger': !isWaitingForConnection && !isActivatedByConnection,
          }"
          class="cursor-pointer"
          data-cy="block-toolbar--delete--btn"
          @click.stop="isDeleting = true" />
      </div>
      <!--Duplicate-->
      <div class="mr-1 ml-2">
        <font-awesome-icon
          v-if="builder.isEditable"
          v-tooltip.hover="trans('flow-builder.tooltip-duplicate-block')"
          :icon="['fac', 'copy']"
          class="cursor-pointer"
          data-cy="block-toolbar--duplicate--btn"
          @click.stop="handleDuplicateBlock" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useBuilderStore} from '@/store/builder'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  block: IBlock,
  isBlockSelected?: boolean,
  isEditorVisible?: boolean,
  isWaitingForConnection?: boolean,
  isActivatedByConnection?: boolean,
}>(), {
  isBlockSelected: undefined,
  isEditorVisible: undefined,
  isWaitingForConnection: undefined,
  isActivatedByConnection: undefined,
})

const emit = defineEmits<{
  'after-delete': [],
  'after-block-duplicate': [payload: {duplicateBlockUuid: IBlock['uuid']}],
}>()

const builder = useBuilderStore()
const flow = useFlowStore()
const router = useRouter()

const isDeleting = ref(false)

async function handleDeleteBlock(): Promise<void> {
  await flow.block_deselect({blockId: props.block.uuid})
  await flow.flow_removeBlock({blockId: props.block.uuid})
  isDeleting.value = false
  emit('after-delete')
}

async function handleDuplicateBlock(): Promise<void> {
  try {
    const duplicatedBlock = await flow.flow_duplicateBlock({blockId: props.block.uuid})
    await router.replace({
      name: 'block-selected-details',
      params: {blockId: duplicatedBlock.uuid},
    })
    emit('after-block-duplicate', {duplicateBlockUuid: duplicatedBlock.uuid})
  } catch (e) {
    console.error('Failed to duplicate a block:', e)
  }
}
</script>
