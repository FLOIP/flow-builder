<template>
  <validation-message
    #input-control="{ isValid }"
    :message-key="`block/${block!.uuid}/config/minimum_choices`">
    <div class="minimum-choices-editor">
      <numeric-editor
        v-model.number="minChoices"
        data-cy="minimum-choices--editor"
        :regex-numeric-filtering="'[0-9]'"
        :label="trans('flow-builder.minimum-choices')"
        :placeholder="trans('flow-builder.enter-value')"
        :valid-state="isValid" />
    </div>
  </validation-message>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {isNumber} from 'lodash'
import {ISelectManyResponseBlock} from '@floip/flow-runner/src/model/block/ISelectManyResponseBlock'
import {trans} from '@/lib/filters/lang'
import {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_SelectManyResponseBlockStore'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'

const props = withDefaults(defineProps<{block?: ISelectManyResponseBlock}>(), {block: undefined})

const minChoices = computed<number | string>({
  get: () => {
    const min = props.block!.config.minimum_choices
    return isNumber(min) ? min : ''
  },
  set: (value) => {
    const {uuid: blockId} = props.block!
    void dispatchBlockTypeAction(BLOCK_TYPE, 'setMinChoices', {blockId, value: isNumber(value) ? value : undefined})
  },
})
</script>
