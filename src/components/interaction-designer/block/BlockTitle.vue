<template>
  <div class="block-title d-flex justify-content-between">
    <p class="block-type">
      {{ trans(`flow-builder.${block.type}`) }}
    </p>
    <div class="d-flex">
      <slot name="right"/>
      <i
        v-if="flow.activeFlow!.first_block_id === block.uuid"
        class="glyphicon glyphicon-arrow-down" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

defineProps<{
  block: IBlock,
}>()

const flow = useFlowStore()
</script>
