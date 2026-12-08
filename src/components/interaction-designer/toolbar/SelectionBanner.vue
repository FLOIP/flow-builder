<template>
  <div
    v-if="!!countSelectedBlocks"
    class="selection-banner">
    <div
      class="alert alert-primary mb-0 d-flex py-sm-2 px-3"
      role="alert">
      <div class="mr-3">
        {{ trans('flow-builder.selected-x-blocks', {x: countSelectedBlocks}) }}.
      </div>

      <!--Main multiselect actions-->
      <div v-if="!deleting">
        <button
          class="btn btn-danger btn-sm mr-2"
          data-cy="builder-toolbar--delete-x-block--btn"
          @click="deleting = true">
          <font-awesome-icon :icon="['far', 'trash-alt']" />
          {{ trans('flow-builder.delete') }}
        </button>

        <button
          class="btn btn-outline-dark btn-sm mr-2"
          data-cy="builder-toolbar--duplicate-x-block--btn"
          @click.prevent="handleMultipleDuplicate">
          <font-awesome-icon :icon="['fac', 'copy']" />
          {{ trans('flow-builder.duplicate') }}
        </button>

        <button
          class="btn btn-outline-dark btn-sm ml-4"
          @click="flow.flow_clearMultiSelection()">
          {{ trans('flow-builder.clear-selection') }}
        </button>
      </div>

      <!--Delete confirmation-->
      <div v-if="deleting">
        <b class="mr-3">{{ trans('flow-builder.confirmation-for-delete-selection') }}</b>

        <button
          class="btn btn-outline-dark btn-sm mr-2"
          @click="deleting = false">
          {{ trans('flow-builder.no-cancel') }}
        </button>

        <button
          class="btn btn-danger btn-sm mr-2"
          data-cy="builder-toolbar--confirm-delete-x-block--btn"
          @click="confirmMultipleDeletion">
          {{ trans('flow-builder.yes-delete') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onUpdated, ref} from 'vue'
import {size} from 'lodash'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const emit = defineEmits<{
  updated: [],
  'after-multiple-block-duplicate': [payload: {duplicateBlockUuids: string[]}],
}>()

const flow = useFlowStore()
const deleting = ref(false)

onUpdated(() => {
  emit('updated')
})

const countSelectedBlocks = computed<number>(() => size(flow.selectedBlocks))

async function confirmMultipleDeletion(): Promise<void> {
  await flow.flow_removeAllSelectedBlocks()
  deleting.value = false
}

async function handleMultipleDuplicate(): Promise<void> {
  const duplicateBlockUuids = await flow.flow_duplicateAllSelectedBlocks()
  await flow.flow_clearMultiSelection()
  emit('after-multiple-block-duplicate', {duplicateBlockUuids})
}
</script>
