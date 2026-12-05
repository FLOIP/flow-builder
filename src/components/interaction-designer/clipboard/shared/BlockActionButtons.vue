<template>
  <div
    v-if="isFocused"
    class="block-action-buttons row">
    <div
      v-if="isBlockInteraction && isFocused"
      class="col-md-6">
      <button
        class="btn btn-secondary btn-block sm-room-below"
        @click.stop="clickCancel">
        {{ trans('flow-builder.cancel') }}
      </button>
    </div>
    <div
      v-if="isFocused"
      :class="{'col-md-6': isBlockInteraction, 'col-md-12': !isBlockInteraction}">
      <button
        class="btn btn-primary btn-block sm-room-below"
        :disabled="isDisabled"
        @click.stop="onNextClicked">
        {{ primaryButtonText }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {trans} from '@/lib/filters/lang'

const props = defineProps<{
  isFocused: boolean,
  isDisabled: boolean,
  onNextClicked: () => void,
  isBlockInteraction: boolean,
  onCancelClicked: () => void,
}>()

const primaryButtonText = computed(() => (props.isBlockInteraction ? 'Revise' : 'Next'))

function clickCancel(): void {
  if (typeof props.onCancelClicked === 'function') {
    props.onCancelClicked()
  }
}
</script>

<style lang="scss" scoped>
  button {
  }

  .block-action-buttons {
    padding-left: 16px;
    padding-right: 16px;
    padding-bottom: 6px;
  }

  .btn-block {
    margin: 0;
  }
</style>
