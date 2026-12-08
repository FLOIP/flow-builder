<template>
  <div
    class="flow-editor"
    data-cy="flow-editor">
    <h3
      v-if="flowHeader"
      class="no-room-above">
      {{ trans(flowHeader) }}
    </h3>

    <fieldset :disabled="!isEditable && isOnSmallContainer">
      <div class="row">
        <!-- We have `name` required according to IFlow, but it is auto-gen from `label`, therefore:
                    - name refers to validation message-key
                    - the UI field will be for label -->
        <validation-message
          #input-control="{ isValid }"
          :class="firstRowClass"
          :message-key="`flow/${flow.uuid}/name`"
          :should-hide-validation="!didUserSubmit">
          <flow-label-editor
            :flow="flow"
            :valid-state="isValid"
            data-cy="flow-label--editor"/>
        </validation-message>

        <validation-message
          v-if="!hasDefaultInteractionTimeout"
          #input-control="{ isValid }"
          :class="firstRowClass"
          :message-key="`flow/${flow.uuid}/interaction_timeout`"
          :should-hide-validation="!didUserSubmit">
          <interaction-timeout-editor
            :flow="flow"
            :valid-state="isValid"
            data-cy="interaction-timeout--editor"/>
        </validation-message>
      </div>
      <div class="row">
        <validation-message
          #input-control="{ isValid }"
          :class="otherRowsClass"
          :message-key="`flow/${flow.uuid}/languages`"
          :should-hide-validation="!didUserSubmit">
          <languages-editor :flow="flow" data-cy="languages--selector"/>
        </validation-message>

        <validation-message
          #input-control="{ isValid }"
          :class="otherRowsClass"
          :message-key="`flow/${flow.uuid}/supported_modes`"
          :should-hide-validation="!didUserSubmit">
          <modes-editor :flow="flow" data-cy="modes--selector"/>
        </validation-message>
      </div>

      <slot name="vendor-extras" />
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {IFlow} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useBuilderStore} from '@/store/builder'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  flow: IFlow,
  flowHeader?: string,
  isOnSmallContainer?: boolean,
  didUserSubmit?: boolean,
}>(), {
  flowHeader: '',
  isOnSmallContainer: true,
  didUserSubmit: false,
})

const builder = useBuilderStore()
const trees = useTreesStore()

const isEditable = computed(() => builder.isEditable)

const hasDefaultInteractionTimeout = computed(() => Boolean(trees.ui.appWideInteractionTimeout))

const firstRowClass = computed(() => {
  if (props.isOnSmallContainer) {
    // show full width, no matter we have default InteractionTimeout or not
    return 'col-12'
  }
  return hasDefaultInteractionTimeout.value ? 'col-12' : 'col-xl-6 col-lg-6 col-md-12 col-sm-12'
})

const otherRowsClass = computed(() => (props.isOnSmallContainer ? 'col-12' : 'col-xl-6 col-lg-6 col-md-12 col-sm-12'))
</script>
