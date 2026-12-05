<template>
  <div class="advanced-exits-builder">
    <h6>{{ trans('flow-builder.hint-to-set-advance-exit') }}</h6>

    <template
      v-for="(exit, i) in block!.exits"
      :key="exit.uuid">
      <div>
        <hr v-if="i > 0">
        <advanced-exit-editor
          v-if="!exit.default"
          ref="exitEditors"
          :block="block"
          :exit="exit"
          :label="(i + 1).toString()"
          class="advanced-block-exit-builder-item mb-2"
          @deleteExit="handleDeleteExit" />
      </div>
    </template>

    <input
      class="btn btn-outline-primary btn-sm w-100"
      data-cy="add-exit--btn"
      type="button"
      :value="trans('flow-builder.btn-add-exit')"
      @click="addDraftExitToBlock">
  </div>
</template>

<script setup lang="ts">
import {nextTick, useTemplateRef, type ComponentPublicInstance} from 'vue'
import {IBlock, IBlockExit} from '@floip/flow-runner'
import {IdGeneratorUuidV4} from '@floip/flow-runner/dist/domain/IdGeneratorUuidV4'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})

const flow = useFlowStore()

const exitEditorRefs = useTemplateRef<ComponentPublicInstance[]>('exitEditors')

async function addDraftExitToBlock(): Promise<void> {
  const uuid = await (new IdGeneratorUuidV4()).generate()

  flow.block_addExit({
    blockId: props.block!.uuid,
    exit: await flow.block_createBlockExitWith({
      props: {uuid} as IBlockExit,
    }),
  })

  nextTick(() => {
    ((exitEditorRefs.value ?? [])
      .find(node => (node.$props as {exit: IBlockExit}).exit.uuid === uuid)
      ?.$refs.name as HTMLInputElement | undefined)
      ?.focus()
  })
}

function handleDeleteExit(exit: IBlockExit): void {
  flow.block_removeExit({blockId: props.block!.uuid, exit})
}
</script>
