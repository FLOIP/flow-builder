<template>
  <div class="mobile-primitive-open-response-block">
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
          <max-duration-seconds-editor
            :block="block"
            :has-ivr="flow.hasVoiceMode"
            @commitMaxDurationChange="setMaxDurationSeconds" />
          <end-recording-digits-editor
            :block="block"
            :has-ivr="flow.hasVoiceMode"
            @commitEndRecordingDigitsChange="setEndRecordingDigits" />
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
import OpenResponseStore, {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_OpenResponseBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, OpenResponseStore)
</script>

<script setup lang="ts">
import {IOpenResponseBlock} from '@floip/flow-runner/src/model/block/IOpenResponseBlock'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  block: IOpenResponseBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: true,
})

const flow = useFlowStore()

// The editors' payload is passed to the actions unchanged.
function setMaxDurationSeconds(payload: unknown): Promise<void> {
  return dispatchBlockTypeAction(BLOCK_TYPE, 'setMaxDurationSeconds', payload)
}

function setEndRecordingDigits(payload: unknown): Promise<void> {
  return dispatchBlockTypeAction(BLOCK_TYPE, 'setEndRecordingDigits', payload)
}

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>
