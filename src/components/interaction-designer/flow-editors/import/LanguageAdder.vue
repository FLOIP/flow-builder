<template>
  <div class="language-adder">
    <slot :showAddLanguageModal="showAddLanguageModal">
      <button
        class="btn btn-primary"
        @click="showAddLanguageModal">
        {{ trans('flow-builder.add-language') }}
      </button>
    </slot>
    <FbModal
      ref="add-language-modal"
      :title="trans('flow-builder.add-language')"
      :ok-title="trans('flow-builder.create')"
      :cancel-title="trans('flow-builder.cancel')"
      @ok.prevent="handleCreateLanguage">
      <div class="form-group">
        <validation-message
          #input-control="{ isValid }"
          message-key="language/new_language/label">
          <text-editor
            v-model="newLanguage.label"
            :placeholder="trans('flow-builder.enter-label')"
            :label="trans('flow-builder.label')"
            :valid-state="isValid" />
        </validation-message>
      </div>
      <div class="form-group">
        <!-- From https://www.npmjs.com/package/iso-639-3 and use search input from resource editor -->
        <validation-message
          #input-control="{ isValid }"
          message-key="language/new_language/iso_639_3">
          <label class="text-primary">{{ trans('flow-builder.iso-639-3-label') }}</label>
          <vue-multiselect
            v-model="iso_639_3"
            :class="{invalid: isValid === false}"
            :placeholder="trans('flow-builder.language-tag-selector-placeholder')"
            :options="iso_639_3Tags"
            :allow-empty="false"
            :custom-label="customLanguageLabel"
            track-by="iso6393"
            :searchable="true" />
        </validation-message>
      </div>
      <div class="form-group">
        <validation-message
          #input-control="{ isValid }"
          message-key="language/new_language/variant">
          <text-editor
            v-model="variant"
            :placeholder="trans('flow-builder.enter-variant')"
            :label="trans('flow-builder.language-variant')"
            :valid-state="isValid"
            @keydown="filterVariant" />
        </validation-message>
      </div>
      <div class="form-group">
        <label class="text-primary">{{ trans('flow-builder.iso-3166-1-label') }}</label>
        <vue-multiselect
          v-model="iso_3166_1"
          :placeholder="trans('flow-builder.language-locale-selector-placeholder')"
          :options="iso_3166_1Locales()"
          :allow-empty="false"
          track-by="locale"
          :custom-label="customLocaleLabel"
          :searchable="true" />
      </div>
      <div class="form-group">
        <label class="text-primary">{{ trans('flow-builder.bcp-47-label') }}</label>
        <validation-message
          #input-control="{ isValid }"
          message-key="language/new_language/bcp_47">
          <input
            v-model="newLanguage.bcp_47"
            name="bcp_47"
            type="text"
            class="form-control"
            disabled>
        </validation-message>
      </div>
    </FbModal>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, useTemplateRef} from 'vue'
import {iso6393} from 'iso-639-3'
import * as countries from 'i18n-iso-countries'
import enCountries from 'i18n-iso-countries/langs/en.json'
import frCountries from 'i18n-iso-countries/langs/fr.json'
import {map, keys, isEmpty} from 'lodash'
import {ILanguage} from '@floip/flow-runner'
import {IdGeneratorUuidV4} from '@floip/flow-runner/dist/domain/IdGeneratorUuidV4'
import VueMultiselect from 'vue-multiselect'
import {FbModal} from '@/components/ui'
import type {ModalHandle} from '@/components/ui/modal'
import {trans} from '@/lib/filters/lang'
import {useRoutes} from '@/lib/mixins/Routes'
import {useTreesStore} from '@/store/trees/trees'
import {useValidationStore} from '@/store/validation'
import {useAppContextStore} from '@/store/app-context'

countries.registerLocale(enCountries)
countries.registerLocale(frCountries)

const emit = defineEmits<{onLanguageAddition: []}>()

const trees = useTreesStore()
const validation = useValidationStore()
const appContext = useAppContextStore()
const {route} = useRoutes()
const languageModal = useTemplateRef<ModalHandle>('add-language-modal')

const newLanguage = ref<ILanguage>({
  id: '',
  label: '',
  iso_639_3: '',
  variant: '',
  bcp_47: '',
})
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const selected_iso_639_3 = ref<any>({})
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const selected_iso_3166_1 = ref<any>({})
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const iso_639_3Tags: any[] = iso6393
// There is no obvious way to narrow down ISO 3166-1 from iso 639 languages:
// https://www.rfc-editor.org/rfc/rfc5646.html#section-4.2
// As a result, we don't attempt to filter this list depending on the iso 639 selection
// We use Alpha-2 Codes as apparently they are "the most widely used"
// https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2
function resetLanguage(): void {
  newLanguage.value = {
    id: '',
    label: '',
    iso_639_3: '',
    variant: '',
    bcp_47: '',
  } as ILanguage
  selected_iso_639_3.value = {}
  selected_iso_3166_1.value = {}
  validation.validation_removeNewLanguageValidation()
}

function showAddLanguageModal(): void {
  resetLanguage()
  languageModal.value!.show()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function customLanguageLabel(option: any): string {
  if (!isEmpty(option)) {
    return `${option.name} - ${option.iso6393}`
  }
  return ''
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function customLocaleLabel(option: any): string {
  if (!isEmpty(option)) {
    return `${option.country} - ${option.locale}`
  }
  return ''
}

function iso_3166_1Locales(): object[] {
  const countriesByLocaleCode = countries.getNames(appContext.locale, {select: 'official'})
  return map(keys(countriesByLocaleCode), (localeCode) => ({locale: localeCode, country: countriesByLocaleCode[localeCode]}))
}

/*
 * For now, we aren't allowing the use of 'script' or other elements in BCP 47 Construction - though the spec allows this.
 * We only use iso 639 + ISO 3166-1 (and not UN M.49)
 * https://www.rfc-editor.org/rfc/rfc5646.html#section-2.1
 */
function updateBCP47(): void {
  if (!isEmpty(selected_iso_639_3.value)) {
    let bcp_47 = `${newLanguage.value.iso_639_3}`
    if (!isEmpty(selected_iso_3166_1.value)) {
      bcp_47 += `-${selected_iso_3166_1.value.locale}`
    }
    if (newLanguage.value.variant !== undefined && !isEmpty(newLanguage.value.variant)) {
      bcp_47 += `-${newLanguage.value.variant}`
    }
    newLanguage.value.bcp_47 = bcp_47
  }
}

const iso_639_3 = computed({
  get: () => selected_iso_639_3.value,
  set: (selection) => {
    selected_iso_639_3.value = selection
    if (!isEmpty(selection)) {
      newLanguage.value.iso_639_3 = selection.iso6393
      updateBCP47()
    }
  },
})

const iso_3166_1 = computed({
  get: () => selected_iso_3166_1.value,
  set: (selection) => {
    selected_iso_3166_1.value = selection
    if (!isEmpty(selection)) {
      updateBCP47()
    }
  },
})

const variant = computed({
  get: (): string => (newLanguage.value.variant !== undefined ? newLanguage.value.variant : ''),
  set: (value: string) => {
    newLanguage.value.variant = value
    if (!isEmpty(value)) {
      updateBCP47()
    }
  },
})

//Taken from voto5 restrictions
function filterVariant(e: KeyboardEvent): void {
  if (e.key.match(/[^a-z_]/g) && e.keyCode !== 8 && e.keyCode !== 46) { //allow backspace and delete
    e.preventDefault()
  }
  if (newLanguage.value.variant !== undefined && !isEmpty(newLanguage.value.variant)) {
    const lastCharacter = newLanguage.value.variant[newLanguage.value.variant.length - 1]
    if (lastCharacter === '_' && e.key.match(/_/g)) {
      e.preventDefault()
    }
  }
}

async function handleCreateLanguage(): Promise<void> {
  newLanguage.value.id = await (new IdGeneratorUuidV4()).generate()

  const persistRoute = route('languages.persistLanguage', {})
  const valid = await trees.validateAndAddOrgLanguage({language: newLanguage.value, persistRoute})
  if (!valid) {
    return
  }
  emit('onLanguageAddition')
  languageModal.value!.hide()
}
</script>
