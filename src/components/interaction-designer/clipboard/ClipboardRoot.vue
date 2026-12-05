<template>
  <div class="clipboard-root">
    <header class="d-flex justify-content-between">
      <h3>
        {{ trans('flow-builder.clipboard-simulator') }}
      </h3>
      <i
        class="glyphicon glyphicon-remove cursor-pointer align-self-center h4"
        @click="closeSimulator" />
    </header>
    <main>
      <div
        v-for="(blockData, i) in clipboard.blocksData"
        :key="i"
        class="mt-2">
        <div
          class="card"
          :class="{'gray-background': !clipboard.isBlockFocused(i)}">
          <div class="card-body sm-padding-below font-roboto">
            <component
              :is="promptKindComponents[blockData.prompt.config.kind] ?? blockData.prompt.config.kind"
              :context="context"
              :go-next="goNext"
              :index="i"
              :is-complete="isComplete"
              :on-edit-complete="onEditComplete">
              <template #title>
                <h4
                  v-if="!cursorChangeInProgress"
                  class="card-title font-weight-regular pl-0 text-color-title">
                  {{ blockData.prompt.block!.label }}
                </h4>
              </template>
              <template #content>
                <p class="card-text">
                  {{ content(blockData.prompt.config.prompt!) }}
                </p>
              </template>
            </component>
          </div>
        </div>
      </div>
      <div
        v-if="unsupportedBlockName"
        class="mt-2">
        <unsupported-block :block-name="unsupportedBlockName" />
      </div>
    </main>
    <footer
      v-if="isComplete"
      class="mt-2">
      <div class="card">
        <div class="card-body">
          <h5 class="card-title">
            {{ trans('flow-builder.completed') }}!
          </h5>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import {Component, onUnmounted, ref, shallowRef} from 'vue'
import {
  Context, IContext,
  createContextDataObjectFor,
  FlowRunner,
  IRichCursorInputRequired,
  SupportedMode,
  IContact,
  IGroup,
  BasicBacktrackingBehaviour,
} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import {useClipboardStore} from '@/store/clipboard'
import Message from './prompt-kinds/Message.vue'
import Numeric from './prompt-kinds/Numeric.vue'
import Open from './prompt-kinds/Open.vue'
import SelectOne from './prompt-kinds/SelectOne.vue'
import SelectMany from './prompt-kinds/SelectMany.vue'
import UnsupportedBlock from './shared/UnsupportedBlock.vue'

// `<component :is>` with a string only resolves registered components, not setup imports.
const promptKindComponents: Record<string, Component> = {Message, Numeric, Open, SelectOne, SelectMany}

const flow = useFlowStore()
const clipboard = useClipboardStore()

let runner: FlowRunner
// Shallow so the runner's context object is not wrapped in a reactive proxy.
const context = shallowRef<IContext>()
const isComplete = ref(false)
const unsupportedBlockName = ref('')
const cursorChangeInProgress = ref(false)

function content(promptId: string): string | undefined {
  if (!cursorChangeInProgress.value) {
    const result = Context.prototype.getResource.call(context.value, promptId)
    return result.hasText() ? result.getText() : ''
  }
  return undefined
}

async function goNext(): Promise<void> {
  isComplete.value = false
  try {
    const cursor: IRichCursorInputRequired | undefined = await runner.run()
    if (!cursor) {
      isComplete.value = true
      return
    }
    const {prompt}: IRichCursorInputRequired = cursor
    clipboard.addToBlocksData({prompt, isFocused: true})
  } catch (e) {
    const {message} = e as Error
    if (message.includes('Unable to find factory for block type')) {
      [, unsupportedBlockName.value] = message.split(': ')
    }
    console.warn(message)
  }
}

async function initializeFlowRunner(): Promise<void> {
  const flowState = flow.currentFlowsState
  const contact = {id: '1'} as IContact
  const groups: IGroup[] = []
  // TODO: fix this value when user details are available
  const userId = 'user-1234'
  const orgId = 'org-1234'
  const {flows} = flowState
  const languageId = '22'
  const mode = SupportedMode.OFFLINE
  const createdContext: IContext = await createContextDataObjectFor(
    contact,
    groups,
    userId,
    orgId,
    flows,
    languageId,
    mode,
  )

  context.value = createdContext
  runner = new FlowRunner(createdContext)
  await goNext()
}

async function onEditComplete(index: number): Promise<void> {
  clipboard.setIsFocused({index: clipboard.blocksData.length - 1, value: true})
  const backtracking: BasicBacktrackingBehaviour = runner.behaviours.basicBacktracking as BasicBacktrackingBehaviour
  const seekSteps = (clipboard.blocksData.length - 1) - index
  cursorChangeInProgress.value = true
  const cursor = await backtracking.seek(seekSteps, context.value!)
  cursorChangeInProgress.value = false
  clipboard.removeFromBlocksData(index)
  clipboard.addToBlocksData({prompt: cursor.prompt, isFocused: true})
}

function closeSimulator(): void {
  clipboard.setSimulatorActive(false)
}

initializeFlowRunner()

onUnmounted(() => {
  clipboard.resetBlocksData()
})
</script>

<style lang="scss">
.clipboard-root {
  min-height: 80vh;
}

.cursor-pointer {
  cursor: pointer;
}

.font-roboto {
  font-family: Roboto, sans-serif;
}

.gray-background {
  background-color: #F5F5F5;
}
</style>
