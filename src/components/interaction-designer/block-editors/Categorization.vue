<template>
  <div class="categorization">
    <hr>
    <label class="text-primary">{{ trans('flow-builder.categorization') }}</label>
    <tag-selector :block="block" />
  </div>
</template>

<script setup lang="ts">
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'

withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})
</script>
