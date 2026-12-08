<template>
  <div class="error-handler-v2">
    <import-matcher
      v-if="languagesMissing"
      :existing-options-without-match="existingLanguagesWithoutMatch"
      :missing-matches="missingLanguages"
      class="mt-2"
      match-not-found-text="flow-builder.match-for-languages-not-found"
      type="language"
      type-id="id"
      type-label="label"
      @reactToMatch="handleMatchLanguage" />
    <import-matcher
      v-if="propertiesMissing"
      :existing-options-without-match="existingPropertiesWithoutMatch"
      :missing-matches="missingProperties"
      class="mt-2"
      match-not-found-text="flow-builder.match-for-properties-not-found"
      type="property"
      type-id="name"
      type-label="name"
      @reactToMatch="handleMatchProperty" />
    <import-matcher
      v-if="groupsMissing"
      :existing-options-without-match="existingGroupsWithoutMatch"
      :missing-matches="missingGroups"
      class="mt-2"
      match-not-found-text="flow-builder.match-for-groups-not-found"
      type="group"
      type-id="id"
      type-label="group_name"
      @reactToMatch="handleMatchGroup" />
  </div>
</template>

<script setup lang="ts">
import {storeToRefs} from 'pinia'
import {useImportStore} from '@/store/flow/views/import'
import ImportMatcher from './ImportMatcher.vue'

const importStore = useImportStore()
const {
  missingLanguages,
  missingProperties,
  missingGroups,
  existingLanguagesWithoutMatch,
  existingPropertiesWithoutMatch,
  existingGroupsWithoutMatch,
  languagesMissing,
  propertiesMissing,
  groupsMissing,
} = storeToRefs(importStore)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleMatchLanguage(oldLanguage: any, matchingNewLanguage: any): void {
  importStore.matchLanguage({oldLanguage, matchingNewLanguage})
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleMatchProperty(oldProperty: any, matchingNewProperty: any): void {
  importStore.matchProperty({oldProperty, matchingNewProperty})
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleMatchGroup(oldGroup: any, matchingNewGroup: any): void {
  importStore.matchGroup({oldGroup, matchingNewGroup})
}
</script>

<style scoped>

</style>
