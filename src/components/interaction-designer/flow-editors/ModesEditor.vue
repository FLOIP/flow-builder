<template>
  <div class="modes-editor form-group">
    <label class="text-primary">{{ trans('flow-builder.modes') }}</label>
    <vue-multiselect
      v-model="selectedModes"
      :placeholder="trans('flow-builder.select-modes')"
      :options="allModes"
      :multiple="true"
      :show-labels="false"
      :searchable="true" />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import VueMultiselect from 'vue-multiselect'
import {IFlow, SupportedMode} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import {orderModes} from '@/store/flow/flow'
import {useTreesStore} from '@/store/trees/trees'

const props = defineProps<{
  flow: IFlow,
}>()

const flowStore = useFlowStore()
const trees = useTreesStore()

const allModes = computed((): SupportedMode[] => orderModes(trees.ui.supportedModes ?? []))

const selectedModes = computed({
  get: (): SupportedMode[] => orderModes(props.flow.supported_modes ?? []),
  set: (newModes: SupportedMode[]) => {
    flowStore.flow_updateModes({flowId: props.flow.uuid, newModes})
  },
})
</script>
