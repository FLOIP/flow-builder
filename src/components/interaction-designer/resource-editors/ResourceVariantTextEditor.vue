<template>
  <div
    class="resource-variant-text-editor mb-0"
    :data-cy="`${mode}-resource-variant-text--editor`">
    <validation-message :message-key="`resource/${resourceId}/values/${index}/value`">
      <template #input-control="{ isValid }">
        <expression-input
          ref="input"
          :label="label"
          :prepend-text="prependText"
          :placeholder="placeholder || defaultPlaceholder"
          :current-expression="content"
          :rows="rows"
          :valid-state="isValid"
          :disabled-auto-complete="disabledAutoComplete"
          :cypress-data-attribute="`resource--${mode}`.toLowerCase()"
          class="mb-0"
          @commitExpressionChange="(value) => commitExpressionChange(value as string)" />
        <div
          v-if="isSms || isUssd"
          class="content-length-info"
          :class="{'font-weight-bold': isSms && smsCharInfo.bytes > 0}">
          {{ contentLengthInfo }}
        </div>
      </template>
    </validation-message>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IResource, IResourceValue} from '@floip/flow-runner'
// noinspection TypeScriptCheckImport
import SplitSms from 'split-sms'
import {SupportedMode} from '@floip/flow-runner/src/flow-spec/SupportedMode'
import ExpressionInput from '@/components/common/ExpressionInput.vue'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import type {IResourceDefinitionVariantOverModesFilterAsKey} from '@/store/flow/utils/resourceHelpers'

type SplitSmsResult = {
  characterSet: 'GSM' | 'Unicode',
  parts: {
    content: undefined | string,
    length: number,
    bytes: number,
  }[],
  bytes: number,
  length: number,
  remainingInPart: number,
}

type ResourceVariantChange = {variant: IResourceValue, resourceId: IResource['uuid'], value: string}

const props = withDefaults(defineProps<{
  index?: number | null,
  resourceId?: IResource['uuid'],
  label?: string,
  prependText?: string,
  placeholder?: string,
  resourceVariant?: IResourceValue,
  mode?: SupportedMode,
  rows?: number,
  disabledAutoComplete?: boolean,
}>(), {
  index: null,
  resourceId: undefined,
  label: '',
  prependText: '',
  placeholder: undefined,
  resourceVariant: undefined,
  mode: undefined,
  rows: 2,
  disabledAutoComplete: false,
})

const emit = defineEmits<{
  beforeResourceVariantChanged: [change: ResourceVariantChange],
  afterResourceVariantChanged: [change: ResourceVariantChange],
}>()

const flow = useFlowStore()

const defaultPlaceholder = computed(() => trans(`flow-builder.enter-${props.mode!.toLowerCase()}-content`))

const content = computed((): string => props.resourceVariant!.value)

const isSms = computed(() => props.mode === SupportedMode.SMS)

const isUssd = computed(() => props.mode === SupportedMode.USSD)

const smsCharInfo = computed((): SplitSmsResult => SplitSms.split(content.value))

const contentLengthInfo = computed((): string => {
  const charCount = smsCharInfo.value.bytes
  const isUnicode = smsCharInfo.value.characterSet === 'Unicode'
  const smsPagesCount = smsCharInfo.value.parts.length

  const charInfo = trans('flow-builder.x-characters', {charCount})
  const pagesInfo = isUnicode
    ? trans('flow-builder.x-unicode-pages', {smsPagesCount})
    : trans('flow-builder.x-pages', {smsPagesCount})

  if (isSms.value && smsPagesCount > 1) {
    return `${charInfo} (${pagesInfo})`
  } else {
    return charInfo
  }
})

function commitExpressionChange(value: string): void {
  const resourceId = props.resourceId!
  const resourceVariant = props.resourceVariant!
  const {language_id: languageId, content_type: contentType, mime_type: mimeType} = resourceVariant

  const filter: Partial<IResourceValue> = {
    language_id: languageId,
    content_type: contentType,
    modes: [props.mode!],
  }

  if (mimeType !== undefined) {
    filter.mime_type = mimeType
  }

  emit('beforeResourceVariantChanged', {variant: resourceVariant, resourceId, value})
  flow.resource_setOrCreateValueModeSpecific({
    resourceId,
    filter: filter as IResourceDefinitionVariantOverModesFilterAsKey,
    value,
  })
  emit('afterResourceVariantChanged', {variant: resourceVariant, resourceId, value})
}
</script>

<style scoped lang="scss">
@import "../../../scss/custom_variables";
.content-length-info {
  color: $neutral-900;
}
</style>
