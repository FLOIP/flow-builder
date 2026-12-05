<template>
  <FbModal
    size="lg"
    class="phone-recording-recorder-selector"
    no-close-on-backdrop
    no-close-on-esc
    :title="trans('flow-builder.select-a-caller-from-the-list-below')"
    :visible="isModalVisible"
    :ok-title="trans('flow-builder.call-this-phone-number')"
    :cancel-title="trans('flow-builder.close')"
    @ok="handleModalClosed"
    @cancel="handleModalCancelled"
    @hide="handleModalHide">
    <div class="call-to-record-modal-table-container">
      <table class="table table-striped">
        <thead>
          <tr>
            <th class="recorder-selector-field" />
            <th>{{ trans('flow-builder.name') }}</th>
            <th>{{ trans('flow-builder.phone-number') }}</th>
          </tr>
        </thead>
        <tbody id="call-to-record-modal-list">
          <tr
            v-for="(recorder, i) in recorders"
            :key="i"
            class="call-to-record-item">
            <td class="recorder-selector-field">
              <input
                :id="`call-to-record-caller-${recorder.id}`"
                v-model="selectedRecorder"
                type="radio"
                x-name="calltorecord_caller_select"
                :value="recorder">
            </td>
            <td>
              <label
                :for="`call-to-record-caller-${recorder.id}`"
                @click="setSelectedRecorder(recorder)">{{ recorder.name }}</label>
            </td>
            <td>
              <label
                :for="`call-to-record-caller-${recorder.id}`"
                @click="setSelectedRecorder(recorder)">{{ recorder.phone }}</label>
            </td>
          </tr>
        </tbody>
      </table>

      <h4>{{ trans('flow-builder.add-a-description-to-this-recording') }}</h4>
      <input
        v-model="description"
        type="text"
        class="form-control"
        rows="2"
        :placeholder="trans('flow-builder.optional-description')">

      <h4>{{ trans('flow-builder.add-a-new-recorder') }}</h4>
      <table class="table">
        <tbody>
          <tr>
            <td class="recorder-selector-field">
              <input
                id="new_recorder_radio"
                v-model="selectedRecorder"
                type="radio"
                name="calltorecord_caller_select"
                :value="draft">
            </td>
            <td>
              <input
                v-model="draft.name"
                type="text"
                :placeholder="trans('flow-builder.name')"
                class="form-control"
                @click="selectNewRecorder">
            </td>
            <td>
              <input
                v-model="draft.phone"
                type="text"
                :placeholder="trans('flow-builder.phone-number')"
                class="form-control"
                @click="selectNewRecorder">
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </FbModal>
</template>

<script lang="ts">
export type Recorder = {
  name: string | null,
  phone: string | null,
  isNew: boolean,
} | null
</script>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {clone} from 'lodash'
import {FbModal} from '@/components/ui'
import type {ModalEvent} from '@/components/ui/modal'
import {trans} from '@/lib/filters/lang'
import {useAudioStore} from '@/store/trees/audio'

defineProps<{
  isModalVisible: boolean,
  modelValue?: unknown,
}>()

const emit = defineEmits<{
  'update:modelValue': [value: {value: Recorder, recorder: Recorder, description: string | null}],
}>()

const audio = useAudioStore()

const recorders = computed(() => audio.recording.recorders)

const description = ref<string | null>(null)
// reset() below fills it before the first render.
const draft = ref<NonNullable<Recorder>>({name: null, phone: null, isNew: true})
const selectedRecorder = ref<Recorder>(null)

function reset(): void {
  draft.value = {
    name: null,
    phone: null,
    isNew: true,
  }
  description.value = null
  selectedRecorder.value = null
}

reset()

function selectNewRecorder(): void {
  draft.value!.isNew = true
  selectedRecorder.value = draft.value
}

function setSelectedRecorder(recorder: Recorder): void {
  selectedRecorder.value = recorder
}

function handleModalClosed(): void {
  const currentDescription = description.value
  const value = clone(selectedRecorder.value)

  reset()
  emit('update:modelValue', {
    value,
    recorder: value,
    description: currentDescription,
  })
}

function handleModalCancelled(): void {
  reset()

  const currentDescription = description.value
  const value = clone(selectedRecorder.value)

  emit('update:modelValue', {
    value,
    recorder: value,
    description: currentDescription,
  })
}

// b-modal emitted `close` for the header close button; FbModal reports it as a `hide` with this trigger.
function handleModalHide(event: ModalEvent): void {
  if (event.trigger === 'headerclose') {
    handleModalCancelled()
  }
}
</script>

<style lang="scss" scoped>
.phone-recording-recorder-selector {
  padding-top: 3em;

  .modal-body {
    h4, .h4 {
      margin-top: 2em;
    }
  }

  .table {
    .recorder-selector-field {
      width: 3em;
      text-align: center;
      vertical-align: middle;
    }
  }
}
</style>
