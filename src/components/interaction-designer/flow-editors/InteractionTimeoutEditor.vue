<template>
  <div class="interaction-timeout-editor form-group">
    <numeric-editor
      v-model.number="interactionTimeout"
      :regex-numeric-filtering="'[0-9]'"
      :label="trans('flow-builder.Interaction-timeout')"
      :placeholder="trans('flow-builder.enter-value')"
      :valid-state="validState" />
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

const interactionTimeout = computed({
  get: (): number => props.flow.interaction_timeout,
  set: (value: number) => {
    flowStore.flow_setInteractionTimeout({flowId: props.flow.uuid, value})
  },
})
</script>
