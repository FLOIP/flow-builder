<template>
  <div class="core-output-block">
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
          <validation-message :message-key="`block/${block.uuid}/config/value`">
            <template #input-control="{ isValid }">
              <expression-input
                :label="trans('flow-builder.output-expression')"
                :placeholder="trans('flow-builder.enter-expression')"
                :current-expression="value"
                :valid-state="isValid"
                :rows="expressionEditorRows"
                data-cy="output-expression--input"
                @commitExpressionChange="commitExpressionChange" />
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
import OutputStore, {BLOCK_TYPE} from '@/store/flow/block-types/Core_OutputBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, OutputStore)
</script>

<script setup lang="ts">
import {computed} from 'vue'
import {IOutputBlock} from '@floip/flow-runner/src/model/block/IOutputBlock'
import {trans} from '@/lib/filters/lang'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

const props = withDefaults(defineProps<{
  block: IOutputBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
  expressionEditorRows?: number,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: true,
  expressionEditorRows: 1,
})

const value = computed(() => props.block.config.value || '')

function commitExpressionChange(newValue: string): Promise<string> {
  return dispatchBlockTypeAction(BLOCK_TYPE, 'editOutputExpression', {blockId: props.block.uuid, value: newValue})
}

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>
