<template>
  <validation-message
    #input-control="{ isValid }"
    :message-key="`block/${block!.uuid}/config/maximum_choices`">
    <div class="maximum-choices-editor">
      <numeric-editor
        v-model.number="maxChoices"
        data-cy="maximum-choices--editor"
        :regex-numeric-filtering="'[0-9]'"
        :label="trans('flow-builder.maximum-choices')"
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

const maxChoices = computed<number | string>({
  get: () => {
    const max = props.block!.config.maximum_choices
    return isNumber(max) ? max : ''
  },
  set: (value) => {
    const {uuid: blockId} = props.block!
    void dispatchBlockTypeAction(BLOCK_TYPE, 'setMaxChoices', {blockId, value: isNumber(value) ? value : undefined})
  },
})
</script>
