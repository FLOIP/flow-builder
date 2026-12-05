<template>
  <div class="block-output-branching-config">
    <div class="form-group">
      <label :class="labelClass">{{ trans('flow-builder.output-branching') }}</label>

      <div class="btn-group d-block">
        <button
          v-if="hasExitPerChoice"
          v-tooltip.hover.bottom="trans('flow-builder.multiple-choice-mode')"
          :class="{
            active: isBranchingTypeExitPerChoice,
            'btn-primary': isBranchingTypeExitPerChoice,
            'btn-outline-primary': !isBranchingTypeExitPerChoice,
          }"
          class="btn btn-sm"
          data-cy="output-branching--exit-per-choice--btn"
          @click="selectedBranchingType = OutputBranchingType.EXIT_PER_CHOICE">
          <font-awesome-icon
            :icon="['fac', 'one-exit-per-choice']"
            class="exit-type-icons" />
        </button>

        <button
          v-if="hasUnifiedExit"
          v-tooltip.hover.bottom="trans('flow-builder.standard-mode')"
          :class="{
            active: isBranchingTypeUnified,
            'btn-primary': isBranchingTypeUnified,
            'btn-outline-primary': !isBranchingTypeUnified,
          }"
          class="btn btn-sm"
          data-cy="output-branching--unified--btn"
          @click="selectedBranchingType = OutputBranchingType.UNIFIED">
          <font-awesome-icon
            :icon="['fac', 'single-exit']"
            class="exit-type-icons" />
        </button>

        <button
          v-tooltip.hover.bottom="trans('flow-builder.advanced-mode')"
          :class="{
            active: isBranchingTypeAdvanced,
            'btn-primary': isBranchingTypeAdvanced,
            'btn-outline-primary': !isBranchingTypeAdvanced,
          }"
          class="btn btn-sm"
          data-cy="output-branching--advanced--btn"
          :disabled="!hasUnifiedExit && !hasExitPerChoice"
          @click="selectedBranchingType = OutputBranchingType.ADVANCED">
          <font-awesome-icon
            :icon="['fac', 'advanced-exit']"
            class="exit-type-icons" />
        </button>
      </div>
    </div>

    <block-output-branching-explanations
      :block-type="block!.type"
      :branching-type="selectedBranchingType" />

    <advanced-exits-builder
      v-if="isBranchingTypeAdvanced"
      :block="block" />
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted} from 'vue'
import {get, isEmpty} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import {OutputBranchingType} from '@/components/interaction-designer/block-editors/BlockOutputBranchingConfig.model'
import BlockOutputBranchingExplanations from './BlockOutputBranchingExplanations.vue'

const props = withDefaults(defineProps<{
  block?: IBlock,
  hasExitPerChoice?: boolean,
  hasUnifiedExit?: boolean,
  labelClass?: string,
}>(), {
  block: undefined,
  hasExitPerChoice: undefined,
  hasUnifiedExit: true,
  labelClass: 'text-primary',
})

const emit = defineEmits<{
  branchingTypeChangedToUnified: [],
  branchingTypeChanged: [payload: {branching_type: OutputBranchingType}],
}>()

const flow = useFlowStore()

const selectedBranchingType = computed({
  get: (): OutputBranchingType => get(props.block!.vendor_metadata, 'floip.ui_metadata.branching_type'),
  set(value: OutputBranchingType) {
    const {uuid: blockId} = props.block!
    flow.block_updateVendorMetadataByPath({blockId, path: 'floip.ui_metadata.branching_type', value})

    switch (value) {
      case OutputBranchingType.UNIFIED:
        emit('branchingTypeChangedToUnified')
        break
      case OutputBranchingType.EXIT_PER_CHOICE:
        // handled via change event from SelectOne; felt awkward importing SelectOne store here
        // should likely make branching types extendable
        break
      case OutputBranchingType.ADVANCED:
        // todo: restore from cache
        break
      default:
        console.warn('block-editors/BlockOutputBranchingConfig',
          'Unknown branching type received.',
          {branching_type: value})
    }

    emit('branchingTypeChanged', {branching_type: value})
  },
})

const isBranchingTypeExitPerChoice = computed(() => selectedBranchingType.value === OutputBranchingType.EXIT_PER_CHOICE)
const isBranchingTypeUnified = computed(() => selectedBranchingType.value === OutputBranchingType.UNIFIED)
const isBranchingTypeAdvanced = computed(() => selectedBranchingType.value === OutputBranchingType.ADVANCED)

onMounted(() => {
  if (isEmpty(selectedBranchingType.value)) {
    // todo: should this be EXIT_PER_CHOICE for SelectOne block?
    selectedBranchingType.value = OutputBranchingType.UNIFIED
  }
})
</script>

<style scoped>
.exit-type-icons {
  font-size: 1.5rem;
}
</style>
