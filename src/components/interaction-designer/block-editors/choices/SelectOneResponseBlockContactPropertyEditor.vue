<template>
  <div class="select-one-response-block-contact-property-editor">
    <generic-contact-property-editor
      :block="block"
      :disable-expression-input="true"
      @toggleSetContactProperty="onSetContactPropertyToggle"
      @changeContactPropertyType="resetMapping"
      @updateShouldUseCurrentBlockResponse="onShouldUseCurrentBlockResponseUpdate">
      <template #entry-from-this-block>
        <div class="mt-2 mb-2">
          <div
            v-if="choices.length === 0"
            class="mt-2 mb-2 text-danger">
            {{ trans('flow-builder.enter-at-least-one-choice-above') }}
          </div>
          <template v-else>
            <div v-if="isMultipleChoiceProperty">
              {{ trans('flow-builder.select-value-for-choices-for-selected-property') }}
            </div>
            <div v-else>
              {{ trans('flow-builder.enter-value-for-choices-for-selected-property') }}
            </div>
            <div
              v-for="{prompt: choicePrompt, name: choiceName} in choices"
              :key="choicePrompt"
              class="mt-2">
              <label>{{ trans('flow-builder.choice') }}: {{ choiceName }}</label>
              <input
                v-if="isTextProperty"
                :value="getChoiceValue(choicePrompt)"
                type="text"
                class="form-control"
                :placeholder="trans('flow-builder.enter-value')"
                @input="setChoiceValue(($event.target as HTMLInputElement).value, choicePrompt)">
              <input
                v-if="isNumberProperty"
                :value="getChoiceValue(choicePrompt)"
                type="number"
                class="form-control"
                :placeholder="trans('flow-builder.enter-value')"
                @input="setChoiceValue(Number(($event.target as HTMLInputElement).value), choicePrompt)">
              <vue-multiselect
                v-if="isBooleanProperty"
                :model-value="getBooleanChoiceValueOption(choicePrompt)"
                :options="booleanChoiceValueOptions"
                :show-labels="false"
                :placeholder="trans('flow-builder.select-a-value')"
                :preselect-first="true"
                track-by="value"
                label="description"
                @update:model-value="setBooleanChoiceValueOption($event, choicePrompt)" />
              <vue-multiselect
                v-if="isMultipleChoiceProperty"
                :model-value="getChoiceValueOption(choicePrompt)"
                :options="choiceValueOptions"
                :show-labels="false"
                :placeholder="trans('flow-builder.select-a-value')"
                :preselect-first="true"
                track-by="value"
                label="description"
                @update:model-value="setChoiceValueOption($event, choicePrompt)" />
            </div>
          </template>
        </div>
      </template>
    </generic-contact-property-editor>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import VueMultiselect from 'vue-multiselect'
import {find} from 'lodash'
import {ISelectOneResponseBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import type {ConfigFieldType} from '@/store/flow/utils/vuexBlockAndFlowHelpers'
import {useTreesStore} from '@/store/trees/trees'
import {choicesToExpression} from './expressionTransformers'

interface ChoiceValueOption {
  value: string,
  description: string,
}

const NO_VALUE = 'NULL'

const props = defineProps<{
  block: ISelectOneResponseBlock,
}>()

const flow = useFlowStore()
const trees = useTreesStore()

const contactPropertyName = computed(() => props.block.config.set_contact_property?.[0].property_key)

const contactProperty = computed(() => find(
  trees.subscriberPropertyFields,
  contactProperty => contactProperty.name === contactPropertyName.value,
) ?? null)

const isTextProperty = computed(() => contactProperty.value?.data_type === 'text')
const isNumberProperty = computed(() => contactProperty.value?.data_type === 'number')
const isBooleanProperty = computed(() => contactProperty.value?.data_type === 'boolean')
const isMultipleChoiceProperty = computed(() => contactProperty.value?.data_type === 'multiple_choice')

const choices = computed(() => props.block.config.choices)

const choiceValueOptions = computed<ChoiceValueOption[]>(() => [
  {value: NO_VALUE, description: trans('flow-builder.no-value')},
  ...(contactProperty.value?.choices ?? []).map(({value, description}: {value: string, description?: string}) => ({
    value,
    description: description ?? value,
  })),
])

const booleanChoiceValueOptions = computed<ChoiceValueOption[]>(() => [
  {value: NO_VALUE, description: trans('flow-builder.no-value')},
  {value: 'TRUE', description: trans('flow-builder.true')},
  {value: 'FALSE', description: trans('flow-builder.false')},
])

function getChoiceValue(choicePrompt: string): unknown {
  return props.block.vendor_metadata?.floip?.ui_metadata?.set_contact_property?.property_value_mapping?.[choicePrompt]
}

function setChoiceValue(choiceValue: unknown, choicePrompt: string): void {
  flow.block_updateVendorMetadataByPath({
    blockId: props.block.uuid,
    path: `floip.ui_metadata.set_contact_property.property_value_mapping.${choicePrompt}`,
    value: choiceValue as ConfigFieldType,
  })

  flow.block_updateConfigByPath({
    blockId: props.block.uuid,
    path: 'set_contact_property[0].property_value',
    value: choicesToExpression(
      props.block.config.choices,
      props.block.vendor_metadata?.floip?.ui_metadata?.set_contact_property?.property_value_mapping ?? {},
    ),
  })
}

function resetMapping(): void {
  void flow.block_resetContactPropertyMetadata({blockId: props.block.uuid})
}

function removeMapping(): void {
  flow.block_removeVendorMetadataByPath({
    blockId: props.block.uuid,
    path: 'floip.ui_metadata.set_contact_property',
  })
}

function onSetContactPropertyToggle(shouldSetContactProperty: boolean): void {
  if (shouldSetContactProperty) {
    resetMapping()
  } else {
    removeMapping()
  }
}

function onShouldUseCurrentBlockResponseUpdate(shouldUseCurrentBlockResponse: boolean): void {
  if (shouldUseCurrentBlockResponse) {
    resetMapping()
  } else {
    removeMapping()
  }
}

function getChoiceValueOption(choicePrompt: string): ChoiceValueOption | undefined {
  const choiceValue = getChoiceValue(choicePrompt)
  return choiceValueOptions.value.find(option => option.value === choiceValue)
}

function setChoiceValueOption(choiceValueOption: ChoiceValueOption, choicePrompt: string): void {
  setChoiceValue(choiceValueOption.value, choicePrompt)
}

function getBooleanChoiceValueOption(choicePrompt: string): ChoiceValueOption | undefined {
  const choiceValue = getChoiceValue(choicePrompt)
  return booleanChoiceValueOptions.value.find(option => option.value === choiceValue)
}

function setBooleanChoiceValueOption(choiceValueOption: ChoiceValueOption | null, choicePrompt: string): void {
  setChoiceValue(choiceValueOption?.value ?? '', choicePrompt)
}
</script>
