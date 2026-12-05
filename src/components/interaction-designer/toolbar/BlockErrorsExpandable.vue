<template>
  <div class="block-errors-expandable card w-100">
    <div class="card-title m-0 px-2 pt-1 menu-bg-color">
      {{ trans(`flow-builder.${block.type}`) }}
      <div class="text-secondary">
        <small>{{ blockLabel }}</small>
      </div>
    </div>
    <div
      v-for="error in errorsToShow"
      :key="`${error.dataPath}-${error.keyword}`"
      class="card-body d-flex justify-content-between px-2 py-0 highlight-on-hover menu-bg-color">
      <span class="text-danger align-self-center">{{ error.message }}</span>
      <button
        type="button"
        class="btn btn-link btn-link-text"
        @click="emit('fixBlockError', block.uuid, error.dataPath)">
        {{ trans('flow-builder.fix-issue') }}
      </button>
    </div>
    <div
      v-if="isListLong"
      type="button"
      class="btn btn-link text-left px-2 m-0 border-0 text-center menu-bg-color"
      @click.stop="toggleList">
      <font-awesome-icon
        v-if="!isExpanded"
        :icon="['fas', 'chevron-down']"
        :aria-label="trans('flow-builder.show-more')" />
      <font-awesome-icon
        v-else
        :icon="['fas', 'chevron-up']"
        :aria-label="trans('flow-builder.show-less')" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {ErrorObject} from 'ajv'
import {IBlock, IResource} from '@floip/flow-runner'
import {get, map} from 'lodash'
import {trans} from '@/lib/filters/lang'
import {useValidationStore} from '@/store/validation'

const props = defineProps<{block: IBlock}>()
const emit = defineEmits<{fixBlockError: [blockId: IBlock['uuid'], dataPath: string]}>()

const DEFAULT_LIST_SIZE = 3

const validation = useValidationStore()
const isExpanded = ref(false)

function getAjvErrorsFor(type: 'block' | 'resource' | 'backend/block' | 'backend/resource', uuid: string): ErrorObject[] {
  const validationStatus = get(validation.validationStatuses, `${type}/${uuid}`)

  if (validationStatus === undefined || !validationStatus.ajvErrors) {
    return []
  }

  return validationStatus.ajvErrors.map((ajvError) => ({
    ...ajvError,
    dataPath: `${type}/${uuid}${ajvError.dataPath}`,
  }))
}

const currentBlockResourceUuids = computed<IResource['uuid'][]>(() => {
  const choiceResourceUuids = props.block.config?.choices !== undefined
    ? map(props.block.config.choices, 'prompt')
    : []

  return [
    props.block.config?.prompt,
    ...choiceResourceUuids,
  ]
})

const resourceValidationStatusesForCurrentBlock = computed<ErrorObject[]>(
  () => currentBlockResourceUuids.value.map((uuid) => getAjvErrorsFor('resource', uuid)).flat(),
)
const backendResourceValidationStatusesForCurrentBlock = computed<ErrorObject[]>(
  () => currentBlockResourceUuids.value.map((uuid) => getAjvErrorsFor('backend/resource', uuid)).flat(),
)
const backendBlockValidationStatusesForCurrentBlock = computed<ErrorObject[]>(() => getAjvErrorsFor('backend/block', props.block.uuid))
const blockValidationStatusesForCurrentBlock = computed<ErrorObject[]>(() => getAjvErrorsFor('block', props.block.uuid))

/** Errors from block and resource validation, frontend and backend. */
const allErrors = computed<ErrorObject[]>(() => [
  ...blockValidationStatusesForCurrentBlock.value,
  ...resourceValidationStatusesForCurrentBlock.value,
  ...backendBlockValidationStatusesForCurrentBlock.value,
  ...backendResourceValidationStatusesForCurrentBlock.value,
].filter(Boolean))

const errorsToShow = computed<ErrorObject[]>(() => (isExpanded.value
  ? allErrors.value ?? []
  : allErrors.value?.slice(0, DEFAULT_LIST_SIZE) ?? []))

const isListLong = computed(() => allErrors.value.length > DEFAULT_LIST_SIZE)

const blockLabel = computed<string>(() => props.block.label ?? trans('flow-builder.untitled-block'))

function toggleList(): void {
  isExpanded.value = !isExpanded.value
}
</script>
<style scoped>
.menu-bg-color {
  background-color: #F8F8F8;
}

.highlight-on-hover:hover {
  background-color: #FFEBEB;
}

.btn-link-text {
  text-decoration: underline;
  color: #216FCE;
}
</style>
