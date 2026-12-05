<template>
  <div class="mobile-primitive-numeric-response-block">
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
          <minimum-numeric-editor
            :block="block"
            @commitValidationMinimumChange="updateValidationMin" />
          <maximum-numeric-editor
            :block="block"
            @commitValidationMaximumChange="updateValidationMax" />
          <max-digit-editor
            :block="block"
            :has-ivr="flow.hasVoiceMode"
            @commitMaxDigitsChange="updateMaxDigits" />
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
import NumericStore, {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_NumericResponseBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, NumericStore)
</script>

<script setup lang="ts">
import {INumericResponseBlock} from '@floip/flow-runner/src/model/block/INumericResponseBlock'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  block: INumericResponseBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: true,
})

const flow = useFlowStore()

function updateValidationMin(value: number | string): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'setValidationMinimum', {blockId: props.block.uuid, value})
}

function updateValidationMax(value: number | string): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'setValidationMaximum', {blockId: props.block.uuid, value})
}

function updateMaxDigits(value: number | string): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'setMaxDigits', {blockId: props.block.uuid, value})
}

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>
