<template>
  <div class="progress">
    <div
      class="progress-bar"
      :class="{'progress-bar-striped': striped || animated, 'progress-bar-animated': animated}"
      role="progressbar"
      :style="{width: `${percent}%`}"
      :aria-valuenow="value"
      aria-valuemin="0"
      :aria-valuemax="max">
      <template v-if="showValue">
        {{ value }}
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
/** Bootstrap 4 progress bar replacing bootstrap-vue's `b-progress`. */
import {computed} from 'vue'

const props = withDefaults(defineProps<{
  value?: number,
  max?: number,
  showValue?: boolean,
  animated?: boolean,
  striped?: boolean,
}>(), {value: 0, max: 100, showValue: false, animated: false, striped: false})

const percent = computed(() => (props.max > 0 ? (props.value / props.max) * 100 : 0))
</script>
