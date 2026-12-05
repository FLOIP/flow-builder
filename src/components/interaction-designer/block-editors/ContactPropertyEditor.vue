<template>
  <div
    class="contact-property-editor"
    data-cy="contact-property--editor">
    <div class="form-group">
      <label class="text-primary">{{ trans('flow-builder.action-label') }}</label>
      <p>{{ trans('flow-builder.contact-property-action-hint') }}</p>
      <div class="form-group">
        <div class="custom-control custom-radio">
          <input
            id="setProp"
            v-model="propertyAction"
            type="radio"
            name="contactPropAction"
            :value="PROPERTY_ACTION.SET"
            data-cy="set-contact-property--radio"
            class="custom-control-input">
          <label
            class="custom-control-label font-weight-normal"
            for="setProp">
            {{ trans('flow-builder.set-contact-property') }}
          </label>
        </div>
        <div class="custom-control custom-radio">
          <input
            id="clearProp"
            v-model="propertyAction"
            type="radio"
            name="contactPropAction"
            :value="PROPERTY_ACTION.CLEAR"
            data-cy="clear-contact-property--radio"
            class="custom-control-input">
          <label
            class="custom-control-label font-weight-normal"
            for="clearProp">
            {{ trans('flow-builder.clear-contact-property') }}
          </label>
        </div>
      </div>

      <validation-message
        #input-control="{ isValid }"
        :message-key="`block/${block!.uuid}/config/set_contact_property/0/property_key`">
        <div class="block-contact-property-key">
          <text-editor
            v-model="propertyKey"
            :label="trans('flow-builder.contact-property-label')"
            :label-class="'font-weight-bold'"
            :placeholder="trans('flow-builder.enter-contact-property-label')"
            data-cy="contact-property-key--input"
            :valid-state="isValid" />
        </div>
      </validation-message>

      <validation-message
        v-if="propertyAction === PROPERTY_ACTION.SET"
        #input-control="{ isValid }"
        :message-key="`block/${block!.uuid}/config/set_contact_property/0/property_value`">
        <expression-input
          :label="trans('flow-builder.value-expression')"
          :placeholder="trans('flow-builder.enter-expression')"
          :label-class="'font-weight-bold'"
          :current-expression="propertyValue"
          :valid-state="isValid"
          data-cy="contact-property-value--expression-input"
          @commitExpressionChange="updatePropertyValue" />
      </validation-message>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {first} from 'lodash'
import {IBlock, SetContactProperty} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'

const NULL_STRING_EXPRESSION = '@(null)'
const EMPTY_STRING_EXPRESSION = ''

const PROPERTY_ACTION = {
  SET: 'set',
  CLEAR: 'clear',
}

const props = withDefaults(defineProps<{block?: IBlock}>(), {block: undefined})

const flow = useFlowStore()

const firstProperty = computed((): SetContactProperty | undefined => first(props.block!.config.set_contact_property))

const propertyKey = computed({
  get: (): string | null | undefined => firstProperty.value?.property_key,
  set(value: string | null | undefined) {
    flow.block_setContactPropertyKeyOnIndex({
      blockId: props.block!.uuid,
      // Consider the 1st element only
      index: 0,
      propertyKey: value === '' || value === undefined ? null : value,
    })
  },
})

const propertyValue = computed((): string => firstProperty.value?.property_value ?? EMPTY_STRING_EXPRESSION)

function updatePropertyValue(value: string): void {
  flow.block_setContactPropertyValueOnIndex({
    blockId: props.block!.uuid,
    // Consider the 1st element only
    index: 0,
    propertyValue: value,
  })
}

const propertyAction = computed({
  get: (): string => (propertyValue.value === NULL_STRING_EXPRESSION ? PROPERTY_ACTION.CLEAR : PROPERTY_ACTION.SET),
  set(value: string) {
    if (value === PROPERTY_ACTION.CLEAR) {
      updatePropertyValue(NULL_STRING_EXPRESSION)
    } else {
      updatePropertyValue(EMPTY_STRING_EXPRESSION)
    }
  },
})

if (propertyKey.value === undefined) {
  propertyKey.value = null
}
</script>
