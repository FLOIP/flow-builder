<template>
  <!--Contact property editor for all block types-->
  <div
    class="generic-contact-property-editor"
    data-cy="generic-contact-property--editor">
    <hr>
    <label class="text-primary">{{ trans('flow-builder.contact-properties') }}</label>
    <div class="custom-control custom-checkbox">
      <input
        id="setContactProperty"
        :value="shouldSetContactProperty"
        :checked="shouldSetContactProperty"
        type="checkbox"
        name="setContactProperty"
        class="custom-control-input"
        data-cy="set-contact-property--checkbox"
        @change="toggleSetContactProperty">
      <label
        class="custom-control-label font-weight-normal"
        for="setContactProperty">
        {{ trans('flow-builder.set-contact-property-with-response') }}
      </label>
    </div>

    <!--Contact property fields-->
    <div
      v-if="shouldSetContactProperty"
      class="form-group">
      <validation-message
        #input-control="{ isValid }"
        :message-key="`block/${block!.uuid}/config/set_contact_property/0/property_key`">
        <div
          class="block-contact-property-key"
          data-cy="contact-property--selector">
          <div v-if="hasSubscriberPropertyFields">
            <label for="contact-property-selector">{{ trans('flow-builder.property') }}</label>
            <vue-multiselect
              id="contact-property-selector"
              v-model="flowSelectedContactPropertyField"
              track-by="id"
              label="display_label"
              :placeholder="trans('flow-builder.select-a-property')"
              :options="subscriberPropertyFieldsForSelector"
              :multiple="false"
              :show-labels="false"
              :searchable="true" />
          </div>
          <text-editor
            v-else
            :model-value="propertyKey"
            :label="trans('flow-builder.property')"
            :label-class="''"
            :placeholder="trans('flow-builder.enter-contact-property-label')"
            :valid-state="isValid"
            @update:model-value="updateFirstContactPropertyKey" />
        </div>
      </validation-message>

      <!--Contact property value editor with actions-->
      <template v-if="flowSelectedContactPropertyField !== null && !forceUsingBlockValue">
        <label>{{ trans('flow-builder.value') }}</label>
        <div
          v-if="isBlockInteractive"
          class="form-group">
          <div
            v-if="!disableExpressionInput"
            class="custom-control custom-radio">
            <input
              id="setProp"
              v-model="propertyValueAction"
              type="radio"
              name="contactPropAction"
              :value="PROPERTY_VALUE_ACTION.FROM_CURRENT_BLOCK_RESPONSE"
              data-cy="set-contact-property--from-current-block-response"
              class="custom-control-input">
            <label
              class="custom-control-label font-weight-normal"
              for="setProp">
              {{ trans('flow-builder.entry-from-this-block') }}
            </label>
          </div>
          <slot
            v-if="propertyValueAction === PROPERTY_VALUE_ACTION.FROM_CURRENT_BLOCK_RESPONSE"
            name="entry-from-this-block" />
          <div
            v-if="!disableExpressionInput"
            class="custom-control custom-radio">
            <input
              id="clearProp"
              v-model="propertyValueAction"
              type="radio"
              name="contactPropAction"
              :value="PROPERTY_VALUE_ACTION.OPEN_EXPRESSION"
              data-cy="set-contact-property--open-expression"
              class="custom-control-input">
            <label
              class="custom-control-label font-weight-normal"
              for="clearProp">
              {{ trans('flow-builder.expression') }}
            </label>
          </div>
        </div>

        <template v-if="shouldUseOpenExpression">
          <validation-message :message-key="`block/${block!.uuid}/config/set_contact_property/0/property_value`">
            <template #input-control="{ isValid }">
              <expression-input
                class="mb-1"
                :label="''"
                :placeholder="trans('flow-builder.enter-expression')"
                :current-expression="propertyValue"
                :valid-state="isValid"
                data-cy="contact-property--expression-input"
                @commitExpressionChange="updateFirstContactPropertyValue" />
            </template>
          </validation-message>
          <div class="small">
            {{ trans('flow-builder.hint-to-set-contact-prop-by-expression') }}
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {find, has, isEmpty, map} from 'lodash'
import VueMultiselect from 'vue-multiselect'
import {IBlock} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {isBlockInteractive as isInteractiveBlock} from '@/store/flow/block'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'
import {IContactPropertyOption, IContactPropertyOptionForUISelector} from '@/store/flow/block-types/Core_SetContactPropertyStore.model'

const EMPTY_STRING_EXPRESSION = ''
const BLOCK_RESPONSE_EXPRESSION = '@block.value'

const PROPERTY_VALUE_ACTION = {
  OPEN_EXPRESSION: 'openExpression',
  FROM_CURRENT_BLOCK_RESPONSE: 'fromCurrentBlockResponse',
}

const CREATE_CONTACT_PROPERTY_OPTION: IContactPropertyOption = {
  id: 'confirm_contact_property_creation',
  name: 'confirm_contact_property_creation',
  display_label: `+ ${trans('flow-builder.new-property')}`,
  data_type: 'confirm_contact_property_creation',
}

const props = withDefaults(defineProps<{
  block?: IBlock,
  disableExpressionInput?: boolean,
  forceUsingBlockValue?: boolean,
  showCreateContactPropertyOption?: boolean,
}>(), {
  block: undefined,
  disableExpressionInput: false,
  forceUsingBlockValue: false,
  showCreateContactPropertyOption: false,
})

const emit = defineEmits<{
  updateShouldUseCurrentBlockResponse: [value: boolean],
  onCreateContactPropertySelected: [],
  changeContactPropertyType: [],
  toggleSetContactProperty: [value: boolean],
}>()

const flow = useFlowStore()
const trees = useTreesStore()

const subscriberPropertyFields = computed((): IContactPropertyOption[] => trees.subscriberPropertyFields)
const subscriberPropertyFieldDataTypesMapping = computed((): Record<string, string[]> => trees.subscriberPropertyFieldDataTypesMapping)

const isBlockInteractive = computed(() => isInteractiveBlock(props.block!))

const propertyKey = computed((): string | null => props.block!.config.set_contact_property?.[0].property_key ?? null)

const propertyValue = computed({
  get: (): string | null => props.block!.config.set_contact_property?.[0].property_value ?? null,
  set(value: string | null) {
    flow.block_setContactPropertyValueOnIndex({
      blockId: props.block!.uuid,
      // Consider the 1st element only
      index: 0,
      propertyValue: value ?? '',
    })
  },
})

// for input fields ######################
function updateFirstContactPropertyKey(value: string): void {
  flow.block_setContactPropertyKeyOnIndex({
    blockId: props.block!.uuid,
    // Consider the 1st element only
    index: 0,
    propertyKey: value,
  })
}

function updateFirstContactPropertyValue(value: string): void {
  propertyValue.value = value
  flow.block_setContactPropertyValueOnIndex({
    blockId: props.block!.uuid,
    // Consider the 1st element only
    index: 0,
    propertyValue: value,
  })
}

const propertyValueAction = computed({
  get: (): string => {
    const isInteractive = isBlockInteractive.value
    const hasNoExpressionInput = props.disableExpressionInput || propertyValue.value === BLOCK_RESPONSE_EXPRESSION

    if ((isInteractive && hasNoExpressionInput) || props.forceUsingBlockValue) {
      return PROPERTY_VALUE_ACTION.FROM_CURRENT_BLOCK_RESPONSE
    } else {
      return PROPERTY_VALUE_ACTION.OPEN_EXPRESSION
    }
  },
  set(value: string) {
    if (value === PROPERTY_VALUE_ACTION.FROM_CURRENT_BLOCK_RESPONSE || props.forceUsingBlockValue) {
      emit('updateShouldUseCurrentBlockResponse', true)
      updateFirstContactPropertyValue(BLOCK_RESPONSE_EXPRESSION)
    } else {
      emit('updateShouldUseCurrentBlockResponse', false)
      updateFirstContactPropertyValue(EMPTY_STRING_EXPRESSION)
    }
  },
})

const shouldUseOpenExpression = computed(() => propertyValueAction.value === PROPERTY_VALUE_ACTION.OPEN_EXPRESSION)

const shouldSetContactProperty = computed({
  get: (): boolean => has(props.block!.config, 'set_contact_property'),
  set(value: boolean) {
    if (value) {
      let newPropertyValue

      if (props.forceUsingBlockValue) {
        newPropertyValue = BLOCK_RESPONSE_EXPRESSION
      } else {
        newPropertyValue = shouldUseOpenExpression.value
          ? EMPTY_STRING_EXPRESSION
          : propertyValue.value ?? ''
      }

      flow.block_setContactPropertyOnIndex({
        blockId: props.block!.uuid,
        index: 0,
        propertyKey: propertyKey.value ?? '',
        propertyValue: newPropertyValue,
      })
    } else {
      flow.block_removeConfigByKey({blockId: props.block!.uuid, key: 'set_contact_property'})
    }
  },
})

const flowSelectedContactPropertyField = computed({
  get: (): IContactPropertyOption | null => {
    const selectedOption = find(
      subscriberPropertyFields.value,
      (option: IContactPropertyOption) => option.name === propertyKey.value,
    )
    return selectedOption ?? null
  },
  set(option: IContactPropertyOption | null) {
    if (option?.name === CREATE_CONTACT_PROPERTY_OPTION.name) {
      // we are not updating the block config, just emitting
      emit('onCreateContactPropertySelected')
      return
    }

    if (flowSelectedContactPropertyField.value?.data_type !== option?.data_type) {
      emit('changeContactPropertyType')
    }
    updateFirstContactPropertyKey(option?.name as string)
  },
})

const hasSubscriberPropertyFields = computed(() => !isEmpty(subscriberPropertyFields.value))

const subscriberPropertyFieldsForSelector = computed((): IContactPropertyOptionForUISelector[] => {
  const fields: IContactPropertyOptionForUISelector[] = map(subscriberPropertyFields.value, (field: IContactPropertyOption) => {
    let shouldDisable
    if (propertyValue.value === '' || props.forceUsingBlockValue) {
      // users choose to set the contact prop from "expression" value
      shouldDisable = true
    } else {
      shouldDisable = subscriberPropertyFieldDataTypesMapping.value[field.data_type].includes(props.block!.type)
    }

    return {...field, $isDisabled: !shouldDisable}
  })

  if (props.showCreateContactPropertyOption) {
    fields.push({...CREATE_CONTACT_PROPERTY_OPTION, $isDisabled: false})
  }

  return fields
})

function toggleSetContactProperty(): void {
  shouldSetContactProperty.value = !shouldSetContactProperty.value
  emit('toggleSetContactProperty', shouldSetContactProperty.value)
}

if (propertyValue.value === undefined) {
  // default setting
  if (isBlockInteractive.value) {
    // interactive blocks will have `Entry from this block` option by default
    propertyValue.value = BLOCK_RESPONSE_EXPRESSION
  } else {
    // non interactive blocks will have `Expression` option by default
    propertyValue.value = EMPTY_STRING_EXPRESSION
  }
}
</script>
