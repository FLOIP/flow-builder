<template>
  <div class="base-block">
    <div class="block-editor-header remove-margin-left-right">
      <h3 class="put-back-margin-left-right">
        {{ trans(`flow-builder.${block.type}`) }}
      </h3>
    </div>

    <slot name="description" />

    <fieldset :disabled="!builder.isEditable">
      <label-editor
        :block="block"
        @gear-clicked="isSemanticLabelShown = !isSemanticLabelShown" />
      <semantic-label-editor
        v-if="isSemanticLabelShown"
        :block="block" />
      <name-editor :block="block" />

      <slot name="resource-editors" />
      <hr>
      <slot name="extras" />

      <slot name="vendor-extras" />

      <slot name="branching">
        <block-output-branching-config
          v-if="usesDefaultBranchingEditor"
          :block="block"
          :has-exit-per-choice="false"
          @branching-type-changed-to-unified="emit('handleBranchingTypeChangedToUnified')" />
      </slot>

      <categorization :block="block" />

      <slot name="contact-props">
        <generic-contact-property-editor
          v-if="usesDefaultContactPropsEditor"
          :block="block" />
      </slot>

      <slot name="vendor" />

      <hr>

      <first-block-editor-button :block-id="block.uuid" />
    </fieldset>

    <block-id :block="block" />
  </div>
</template>

<script setup lang="ts">
import {ref, watch} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useBuilderStore} from '@/store/builder'

const props = withDefaults(defineProps<{
  block: IBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
  showSemanticLabel?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: true,
  showSemanticLabel: false,
})

const emit = defineEmits<{handleBranchingTypeChangedToUnified: []}>()

const builder = useBuilderStore()

// The Vue 2 component toggled the prop itself; it is now local state seeded from the prop.
const isSemanticLabelShown = ref(props.showSemanticLabel)
watch(() => props.showSemanticLabel, (value) => {
  isSemanticLabelShown.value = value
})
</script>
