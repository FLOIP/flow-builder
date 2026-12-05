<template>
  <div
    class="label-editor"
    data-cy="label--editor">
    <section class="mb-3">
      <label class="text-primary">{{ trans('flow-builder.title') }}</label>
      <validation-message
        #input-control="{ isValid }"
        :message-key="`block/${block!.uuid}/label`">
        <div class="d-flex">
          <text-editor
            v-model="blockLabel"
            class="w-100"
            :label="''"
            :placeholder="trans('flow-builder.enter-title')"
            :valid-state="isValid" />
          <span
            class="btn btn-outline-primary btn-xs align-self-center ml-2"
            @click="emitGearClickedEvent">
            <font-awesome-icon
              :icon="['fac', 'settings']"
              class="fa-btn" />
          </span>
        </div>
      </validation-message>
    </section>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})

const emit = defineEmits<{gearClicked: []}>()

const flow = useFlowStore()

const blockLabel = computed({
  get: (): IBlock['label'] => props.block!.label,
  set(value: IBlock['label']) {
    flow.block_setLabel({blockId: props.block!.uuid, value})
  },
})

function emitGearClickedEvent(): void {
  emit('gearClicked')
}
</script>
