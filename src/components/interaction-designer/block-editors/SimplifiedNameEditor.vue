<template>
  <div
    class="simplified-name-editor"
    data-cy="simplified-name--editor">
    <validation-message :message-key="`block/${block!.uuid}/name`">
      <template #input-control="{ isValid }">
        <div v-if="editBlockName || isValid === false">
          <text-editor
            v-model="blockName"
            :label="''"
            :placeholder="trans('flow-builder.enter-block-code')"
            :valid-state="isValid"
            @keydown="filterName"
            @mouseleave="handleCompleteEditing" />
        </div>
        <div v-else class="block-code">
          <div @mouseenter="activateEditing"> {{ blockName }} </div>
        </div>
      </template>
    </validation-message>
  </div>
</template>

<script setup lang="ts">
import {computed, onUpdated, ref} from 'vue'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})

const emit = defineEmits<{change: []}>()

const flow = useFlowStore()

const editBlockName = ref(false)

const blockName = computed<IBlock['name']>({
  get: () => props.block!.name,
  set: (value) => {
    flow.block_setName({
      blockId: props.block!.uuid,
      value,
      lockAutoUpdate: true,
    })
    emit('change')
  },
})

onUpdated(() => {
  if (blockName.value === '') {
    editBlockName.value = true
  }
})

function activateEditing(): void {
  editBlockName.value = true
}

function filterName(e: KeyboardEvent): void {
  activateEditing()

  // allow [a-zA-Z0-9_] only
  if (e.key.match(/\W+|Enter/g)) {
    e.preventDefault()
  }
}

function handleCompleteEditing(): void {
  editBlockName.value = false

  if (blockName.value === '') {
    // This will turn on automatic name generation from the label
    flow.block_resetName({blockId: props.block!.uuid})
  }

  emit('change')
}
</script>

<style scoped>
.block-code {
  word-break: break-all;
}
</style>
