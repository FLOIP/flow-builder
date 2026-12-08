<template>
  <div class="core-run-flow-block">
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
          <validation-message :message-key="`block/${block.uuid}/config/flow_id`">
            <template #input-control="{ isValid }">
              <div class="form-group">
                <text-editor
                  v-model="destinationFlowId"
                  :label="trans('flow-builder.destination-flow')"
                  :placeholder="trans('flow-builder.enter-destination-flow-id')"
                  :valid-state="isValid"
                  data-cy="destination-flow-id--input" />
              </div>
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
import RunAnotherFlowStore, {BLOCK_TYPE} from '@/store/flow/block-types/Core_RunFlowBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, RunAnotherFlowStore)
</script>

<script setup lang="ts">
import {computed} from 'vue'
import {IRunFlowBlock} from '@floip/flow-runner/src/model/block/IRunFlowBlock'
import {trans} from '@/lib/filters/lang'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

defineOptions({name: 'Core_RunAnotherFlowBlock'})

const props = withDefaults(defineProps<{
  block: IRunFlowBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: false,
})

const destinationFlowId = computed({
  get: () => props.block.config.flow_id,
  set: (newDestinationFlowId: string) => {
    dispatchBlockTypeAction(BLOCK_TYPE, 'setDestinationFlowId', {
      blockId: props.block.uuid,
      newDestinationFlowId: newDestinationFlowId === '' ? undefined : newDestinationFlowId,
    })
  },
})

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>
