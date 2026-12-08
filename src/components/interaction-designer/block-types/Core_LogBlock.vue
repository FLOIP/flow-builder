<template>
  <div class="core-log-block">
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
        <slot name="resource-editors" />
      </template>
      <template #extras>
        <slot name="extras">
          <validation-message :message-key="`block/${block.uuid}/config/message`">
            <template #input-control="{ isValid }">
              <expression-input
                :label="trans('flow-builder.log-message')"
                :placeholder="trans('flow-builder.enter-message')"
                :current-expression="value"
                :valid-state="isValid"
                data-cy="log-message--input"
                @commitExpressionChange="commitMessageChange" />
            </template>
          </validation-message>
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
import LogStore, {BLOCK_TYPE} from '@/store/flow/block-types/Core_LogBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, LogStore)
</script>

<script setup lang="ts">
import {computed} from 'vue'
import {ILogBlock} from '@floip/flow-runner/src/model/block/ILogBlock'
import {trans} from '@/lib/filters/lang'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

const props = withDefaults(defineProps<{
  block: ILogBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: false,
})

const value = computed(() => props.block.config.message || '')

function commitMessageChange(message: string): Promise<string> {
  return dispatchBlockTypeAction(BLOCK_TYPE, 'editMessage', {blockId: props.block.uuid, message})
}

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>
