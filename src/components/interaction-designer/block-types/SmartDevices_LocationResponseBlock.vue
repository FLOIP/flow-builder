<template>
  <div class="smart-devices-location-response-block">
    <base-block
      :block="block"
      :show-semantic-label="false"
      :uses-default-contact-props-editor="usesDefaultContactPropsEditor"
      :uses-default-branching-editor="usesDefaultBranchingEditor"
      @handle-branching-type-changed-to-unified="handleBranchingTypeChangedToUnified">
      <template #description>
        <slot name="description" />
      </template>
      <template #resource-editors>
        <slot name="resource-editors">
          <per-language-resource-editor :block="block" />
        </slot>
      </template>
      <template #extras>
        <slot name="extras">
          <threshold-editor
            :block="block"
            @commitAccuracyThresholdMetersChange="updateThreshold" />
          <timeout-editor
            :block="block"
            @commitAccuracyTimeoutSecondsChange="updateTimeout" />
        </slot>
      </template>
      <template #vendor-extras>
        <slot name="vendor-extras" />
      </template>
      <template #branching>
        <slot name="branching" />
      </template>
      <template #contact-props>
        <slot name="contact-props" />
      </template>
      <template #vendor>
        <slot name="vendor" />
      </template>
    </base-block>
  </div>
</template>

<script lang="ts">
import LocationStore, {BLOCK_TYPE} from '@/store/flow/block-types/SmartDevices_LocationResponseBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, LocationStore)
</script>

<script setup lang="ts">
import {IBlock} from '@floip/flow-runner'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

const props = withDefaults(defineProps<{
  block: IBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: true,
})

function updateThreshold(value: number): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'setAccuracyThreshold', {blockId: props.block.uuid, value})
}

function updateTimeout(value: number): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'setAccuracyTimeout', {blockId: props.block.uuid, value})
}

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>
