<template>
  <main class="error-notifications">
    <section
      v-if="flowValidationErrors.length > 0"
      class="alert alert-danger d-flex mb-0 py-sm-1 px-2"
      role="alert">
      <span class="align-self-center ml-2">
        {{ trans('flow-builder.flow-error-message') }}
      </span>
      <div class="dropdown">
        <button
          id="flowErrorsDropdown"
          class="btn btn-link btn-link-text dropdown-toggle"
          type="button"
          data-toggle="dropdown"
          aria-haspopup="true"
          aria-expanded="true">
          {{ trans('flow-builder.show-issues') }}
          <span class="caret" />
        </button>
        <ul
          class="notification dropdown-menu"
          aria-labelledby="flowErrorsDropdown">
          <li
            v-for="error in flowValidationErrors"
            :key="error.dataPath">
            <div class="d-flex justify-content-between px-2 py-0 highlight-on-hover">
              <span class="text-danger align-self-center">{{ error.message }}</span>
              <button
                v-if="error.dataPath !== '/first_block_id'"
                type="button"
                class="btn btn-link btn-link-text"
                @click="fixFlowError()">
                {{ trans('flow-builder.fix-issue') }}
              </button>
            </div>
          </li>
        </ul>
      </div>
    </section>

    <section
      v-if="numberOfBlocksWithErrors > 0"
      class="alert alert-danger d-flex py-sm-1 px-2 mb-1"
      role="alert">
      <span class="align-self-center ml-2">
        {{ trans('flow-builder.block-error-message', {block_count: numberOfBlocksWithErrors}) }}
      </span>
      <div class="dropdown">
        <button
          id="blockErrorsDropdown"
          class="btn btn-link btn-link-text dropdown-toggle"
          type="button"
          data-toggle="dropdown"
          aria-haspopup="true"
          aria-expanded="true">
          {{ trans('flow-builder.locate-block-issue') }}
          <span class="caret" />
        </button>
        <ul
          class="notification dropdown-menu"
          aria-labelledby="blockErrorsDropdown">
          <li
            v-for="(block, key) in invalidBlocksInActiveFlow"
            :key="key">
            <block-errors-expandable
              :block="block"
              @fixBlockError="fixBlockError" />
          </li>
        </ul>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import {computed, onUpdated} from 'vue'
import {useRouter} from 'vue-router'
import {castArray, filter, get, pickBy, size, union} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {ErrorObject} from 'ajv'
import {trans} from '@/lib/filters/lang'
import {IValidationStatus, useValidationStore} from '@/store/validation'
import {useFlowStore} from '@/store/flow'

const emit = defineEmits<{updated: []}>()

const flow = useFlowStore()
const validation = useValidationStore()
const router = useRouter()

onUpdated(() => {
  emit('updated')
})

const flowValidationErrors = computed<ErrorObject[]>(() => {
  const frontendFlowKey = `flow/${flow.activeFlow?.uuid}`
  const backendFlowKey = `backend/flow/${flow.activeFlow?.uuid}`
  return union(
    validation.validationStatuses[frontendFlowKey]?.ajvErrors || [],
    validation.validationStatuses[backendFlowKey]?.ajvErrors || [],
  )
})

/** Block validation statuses for the active flow only. */
const blockValidationStatuses = computed<{ [key: string]: IValidationStatus }>(() => {
  const blocksMap = flow.activeFlow?.blocks.reduce((map: { [key: string]: boolean }, block) => {
    map[`block/${block.uuid}`] = true
    map[`backend/block/${block.uuid}`] = true
    return map
  }, {})
  if (!blocksMap || size(blocksMap) === 0) {
    return {}
  }
  // frontend or backend validation keys have `block/` string
  return pickBy(validation.validationStatuses, (_value: IValidationStatus, key) => key.includes('block/') && blocksMap[key])
})

function hasBlockValidationErrors(uuid: string): boolean {
  const frontendValidationStatuses = get(blockValidationStatuses.value, `block/${uuid}`)
  const backendValidationStatuses = get(blockValidationStatuses.value, `backend/block/${uuid}`)
  if (frontendValidationStatuses === undefined && backendValidationStatuses === undefined) {
    return false
  }

  if ((frontendValidationStatuses?.isValid === true || frontendValidationStatuses?.isValid === undefined)
    && (backendValidationStatuses?.isValid === true || backendValidationStatuses?.isValid === undefined)) {
    return false
  }

  return true
}

function hasResourceValidationErrors(uuidOrUuids: string | string[]): boolean {
  const uuids = castArray(uuidOrUuids)

  return uuids.some((uuid) => {
    const isValid = validation.validationStatuses[`resource/${uuid}`]?.isValid
    const doesBelongToActiveFlow = flow.activeFlow?.resources.some((resource) => resource.uuid === uuid)

    return isValid === false && doesBelongToActiveFlow
  })
}

function isBlockInvalid(block: IBlock): boolean {
  return hasBlockValidationErrors(block.uuid)
    || hasResourceValidationErrors(block.config.prompt)
    || hasResourceValidationErrors(block.config.choices)
}

const invalidBlocksInActiveFlow = computed<IBlock[]>(() => filter(flow.activeFlow?.blocks, isBlockInvalid))

const numberOfBlocksWithErrors = computed<number>(() => size(invalidBlocksInActiveFlow.value))

async function fixFlowError(): Promise<void> {
  try {
    await router.push({
      name: 'flow-details',
    })
  } catch (err) {
    if ((err as Error).name !== 'NavigationDuplicated') {
      console.error(err)
    }
  }
}

async function fixBlockError(blockId: string, dataPath: string): Promise<void> {
  try {
    await router.push({
      name: 'block-scroll-to-anchor',
      params: {
        blockId,
        field: dataPath,
      },
    })
  } catch (err) {
    if ((err as Error).name !== 'NavigationDuplicated') {
      console.error(err)
    }
  }
}
</script>

<style scoped lang="scss">
.notification {
  width: 500px;
  padding: 0;
  max-height: 400px;
  overflow-y: scroll;
}

.card {
  background: #F8F2F2;
}

.btn-link-text {
  text-decoration: underline;
  color: #216FCE;
}

.highlight-on-hover:hover {
  background-color: #FFEBEB;
}
</style>
