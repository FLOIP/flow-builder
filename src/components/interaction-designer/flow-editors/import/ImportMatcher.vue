<template>
  <div class="import-matcher">
    <label>{{ trans(matchNotFoundText) }}</label>
    <div
      v-for="missingMatch in missingMatches"
      :key="`${getIdentifier(missingMatch)}-missing`">
      <div class="row full-width ml-1 mt-2">
        <div class="form-check form-check-inline full-width">
          <div class="col-xl-2 col-md-3">
            <label class="form-check-label full-width mt-2 mb-2">{{ getLabel(missingMatch) }}</label>
          </div>
          <div class="col-xl-8 col-md-6">
            <select
              class="form-control full-width"
              @change="updateMappings(missingMatch, $event)">
              <option
                key="default"
                value=""
                :selected="mappingsEmpty">
                {{ trans('flow-builder.none-selected') }}
              </option>
              <option
                v-for="option in existingOptionsWithoutMatch"
                :key="`${getIdentifier(option)}-option`"
                :value="JSON.stringify(option)">
                {{ option }}
              </option>
            </select>
          </div>
          <div class="col-xl-2 col-md-3">
            <button
              class="btn btn-primary full-width"
              @click="handleMatch(missingMatch)">
              {{ trans('flow-builder.update') }}
            </button>
          </div>
        </div>
      </div>
      <div
        v-if="type === 'language' && trees.isFeatureAddLanguageOnImportEnabled"
        class="row full-width mt-2">
        <div class="col-12">
          <language-adder @onLanguageAddition="onLanguageAddition" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {get, isEmpty, omit} from 'lodash'
import {trans} from '@/lib/filters/lang'
import {useImportStore} from '@/store/flow/views/import'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  matchNotFoundText?: string,
  type: string,
  typeId: string,
  typeLabel: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  missingMatches: any[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  existingOptionsWithoutMatch: any[],
}>(), {
  matchNotFoundText: '',
})

const emit = defineEmits<{
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  reactToMatch: [missingMatch: {[key: string]: string}, newMatch: any],
}>()

const importStore = useImportStore()
const trees = useTreesStore()

const mappings = ref<{[key: string]: string}>({})

const mappingsEmpty = computed(() => isEmpty(mappings.value))

function getLabel(missingMatch: {[key: string]: string}): string {
  return get(missingMatch, props.typeLabel, '')
}

function getIdentifier(missingMatch: {[key: string]: string}): string {
  return get(missingMatch, props.typeId, '')
}

function updateMappings(missingMatch: {[key: string]: string}, event: Event): void {
  mappings.value[getIdentifier(missingMatch)] = (event.target as HTMLSelectElement).value
}

function handleMatch(missingMatch: {[key: string]: string}): void {
  const matchingJson = get(mappings.value, getIdentifier(missingMatch))
  if (matchingJson) {
    const newMatch = JSON.parse(matchingJson)
    emit('reactToMatch', missingMatch, newMatch)
    mappings.value = omit(mappings.value, getIdentifier(missingMatch))
  }
}

async function onLanguageAddition(): Promise<void> {
  await importStore.tryToFixLanguages(importStore.flowContainer!)
}
</script>

<style lang="scss">
.full-width {
  width: 100%
}
</style>
