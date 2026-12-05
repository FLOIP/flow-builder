<template>
  <div class="mobile-primitive-select-many-response-block">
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
          <choices-builder
            :block="block"
            @choiceChanged="handleChoiceChanged" />
          <hr>
          <minimum-choices-editor :block="block" />
          <maximum-choices-editor :block="block" />
        </slot>
      </template>
      <template #vendor-extras>
        <slot name="vendor-extras" />
      </template>
      <template #branching>
        <slot name="branching">
          <block-output-branching-config
            :block="block"
            :has-exit-per-choice="false"
            :label-class="''"
            @branchingTypeChanged="reflowExitsWhenSwitchingToBranchingTypeNotUnified()" />
        </slot>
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
import SelectManyResponseStore, {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_SelectManyResponseBlockStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, SelectManyResponseStore)
</script>

<script setup lang="ts">
import {ISelectOneResponseBlock} from '@floip/flow-runner/src/model/block/ISelectOneResponseBlock'
import {useSelectResponseBlock} from './useSelectResponseBlock'

const props = withDefaults(defineProps<{
  block: ISelectOneResponseBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
}>(), {
  usesDefaultBranchingEditor: false,
  usesDefaultContactPropsEditor: true,
})

const {
  handleBranchingTypeChangedToUnified,
  handleChoiceChanged,
  reflowExitsWhenSwitchingToBranchingTypeNotUnified,
} = useSelectResponseBlock(props, BLOCK_TYPE)
</script>
