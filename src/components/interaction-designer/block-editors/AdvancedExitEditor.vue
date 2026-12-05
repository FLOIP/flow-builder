<template>
  <div class="advanced-exit-editor remove-margin-left-right">
    <div class="put-back-margin-left-right">
      <div class="input-group">
        <div class="input-group-prepend bg-grey">
          <span class="input-group-text">
            {{ label }}
          </span>
        </div>
        <textarea
          ref="name"
          v-model="exitName"
          :placeholder="trans('flow-builder.advanced-exit-name-placeholder')"
          class="form-control"
          data-cy="advanced-exit-name--input"
          rows="1" />
        <button
          class="btn btn-outline-primary ml-3"
          data-cy="advanced-exit-delete--btn"
          @click="emit('deleteExit', exit)">
          <font-awesome-icon :icon="['far', 'trash-alt']" />
        </button>
      </div>
      <h6 class="mt-2">
        {{ trans('flow-builder.test-expression') }}
      </h6>
      <validation-message :message-key="`block/${block!.uuid}/exits/${index}/test`">
        <template #input-control>
          <expression-input
            ref="testExpressionInput"
            label=""
            :placeholder="trans('flow-builder.advanced-exit-expression-placeholder')"
            :current-expression="test"
            :rows="1"
            data-cy="advanced-exit-test-expression--input"
            @commitExpressionChange="commitExpressionChange" />
        </template>
      </validation-message>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, IBlockExit} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

type ExitChange<T> = {blockId: IBlock['uuid'], exitId: IBlockExit['uuid'], value: T}

const props = withDefaults(defineProps<{
  block?: IBlock,
  exit?: IBlockExit,
  label?: string,
}>(), {
  block: undefined,
  exit: undefined,
  label: undefined,
})

const emit = defineEmits<{
  deleteExit: [exit: IBlockExit | undefined],
  beforeExitNameChanged: [change: ExitChange<IBlockExit['name']>],
  afterExitNameChanged: [change: ExitChange<IBlockExit['name']>],
  beforeExitTestChanged: [change: ExitChange<IBlockExit['test']>],
  afterExitTestChanged: [change: ExitChange<IBlockExit['test']>],
}>()

const flow = useFlowStore()

const index = computed(() => props.block!.exits?.findIndex(({uuid}) => uuid === props.exit!.uuid))

const test = computed(() => props.exit!.test)

// Not called `name`: a setup binding with that name would capture the textarea's `ref="name"`.
const exitName = computed({
  get: (): IBlockExit['name'] => props.exit!.name,
  set(value: IBlockExit['name']) {
    const {uuid: blockId} = props.block!
    const {uuid: exitId} = props.exit!

    emit('beforeExitNameChanged', {blockId, exitId, value})
    flow.block_setExitName({blockId, exitId, value})
    emit('afterExitNameChanged', {blockId, exitId, value})
  },
})

async function commitExpressionChange(value: IBlockExit['test']): Promise<void> {
  emit('beforeExitTestChanged', {exitId: props.exit!.uuid, blockId: props.block!.uuid, value})
  flow.block_setExitTest({exitId: props.exit!.uuid, blockId: props.block!.uuid, value})
  emit('afterExitTestChanged', {exitId: props.exit!.uuid, blockId: props.block!.uuid, value})
}
</script>
