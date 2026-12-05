<template>
  <div
    class="block-id text-right"
    :data-cy="`block-id-${block!.uuid}`">
    <small class="text-muted">{{ trans('flow-builder.block-id') }}: <em>{{ blockId }}</em></small>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

const props = withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})

const blockId = computed((): string => (props.block!.uuid !== undefined ? props.block!.uuid : ''))
</script>
