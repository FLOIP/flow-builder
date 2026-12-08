<template>
  <div class="flow-label-editor form-group">
    <text-editor
      v-model="label"
      :valid-state="validState"
      :label="trans('flow-builder.flow-label')"
      :placeholder="trans('flow-builder.enter-flow-label')"
      :class="{ 'is-invalid': isInvalid }"
      data-cy="Open-response-label" />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IFlow} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  flow: IFlow,
  validState?: boolean,
}>(), {
  validState: undefined,
})

const flowStore = useFlowStore()

// strict comparison, because `undefined` doesn't mean invalid
const isInvalid = computed(() => props.validState === false)

const label = computed({
  get: (): string => props.flow.label ?? '',
  set: (value: string) => {
    flowStore.flow_setLabel({flowId: props.flow.uuid, label: value})
    flowStore.flow_setNameFromLabel({flowId: props.flow.uuid, label: value})
  },
})
</script>
