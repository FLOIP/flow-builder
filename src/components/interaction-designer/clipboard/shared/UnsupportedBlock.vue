<template>
  <div class="unsupported-block card">
    <div class="card-body sm-padding-below font-roboto">
      {{ blockName }} {{ trans('flow-builder.simulator-unsupported-block') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import {trans} from '@/lib/filters/lang'

withDefaults(defineProps<{blockName?: string}>(), {blockName: undefined})
</script>
