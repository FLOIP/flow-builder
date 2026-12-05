<template>
  <Teleport to="body">
    <template v-if="isOpen">
      <div
        v-bind="$attrs"
        class="modal fade show d-block"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        @mousedown.self="onBackdrop"
        @keydown.esc="onEsc">
        <div
          class="modal-dialog"
          :class="size ? `modal-${size}` : ''"
          role="document">
          <div class="modal-content">
            <header
              v-if="!hideHeader"
              class="modal-header">
              <slot name="modal-header">
                <h5 class="modal-title">
                  <slot name="modal-title">
                    {{ title }}
                  </slot>
                </h5>
                <button
                  type="button"
                  class="close"
                  aria-label="Close"
                  @click="hide('headerclose')">
                  <span aria-hidden="true">&times;</span>
                </button>
              </slot>
            </header>
            <div class="modal-body">
              <slot />
            </div>
            <footer
              v-if="!hideFooter"
              class="modal-footer">
              <slot name="modal-footer">
                <button
                  v-if="!okOnly"
                  type="button"
                  class="btn btn-secondary"
                  @click="onCancel">
                  {{ cancelTitle }}
                </button>
                <button
                  type="button"
                  class="btn btn-primary"
                  @click="onOk">
                  {{ okTitle }}
                </button>
              </slot>
            </footer>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show" />
    </template>
  </Teleport>
</template>

<script setup lang="ts">
/**
 * Minimal Bootstrap 4 modal replacing bootstrap-vue's `b-modal` for the props, slots, events and
 * `show()`/`hide()` methods flow-builder used. `ok` and `cancel` carry an event whose `preventDefault()` keeps it open.
 */
import {ref, watch} from 'vue'
import type {ModalEvent} from './modal'

defineOptions({inheritAttrs: false})

const props = withDefaults(defineProps<{
  title?: string,
  okTitle?: string,
  cancelTitle?: string,
  okOnly?: boolean,
  size?: 'sm' | 'lg' | 'xl' | '',
  visible?: boolean,
  noCloseOnBackdrop?: boolean,
  noCloseOnEsc?: boolean,
  hideHeader?: boolean,
  hideFooter?: boolean,
}>(), {
  title: '',
  okTitle: 'OK',
  cancelTitle: 'Cancel',
  okOnly: false,
  size: '',
  visible: false,
  noCloseOnBackdrop: false,
  noCloseOnEsc: false,
  hideHeader: false,
  hideFooter: false,
})

const emit = defineEmits<{
  ok: [event: ModalEvent],
  cancel: [event: ModalEvent],
  hide: [event: ModalEvent],
  hidden: [],
  shown: [],
  'update:visible': [visible: boolean],
}>()

const isOpen = ref(props.visible)
watch(() => props.visible, (visible) => {
  isOpen.value = visible
})

function createEvent(trigger: string): ModalEvent {
  const event: ModalEvent = {
    trigger,
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true
    },
  }
  return event
}

function show(): void {
  if (!isOpen.value) {
    isOpen.value = true
    emit('update:visible', true)
    emit('shown')
  }
}

function hide(trigger = 'event'): void {
  if (!isOpen.value) {
    return
  }
  const event = createEvent(trigger)
  emit('hide', event)
  if (event.defaultPrevented) {
    return
  }
  isOpen.value = false
  emit('update:visible', false)
  emit('hidden')
}

function toggle(): void {
  if (isOpen.value) {
    hide('toggle')
  } else {
    show()
  }
}

function closeAfter(name: 'ok' | 'cancel'): void {
  const event = createEvent(name)
  if (name === 'ok') {
    emit('ok', event)
  } else {
    emit('cancel', event)
  }
  if (!event.defaultPrevented) {
    hide(name)
  }
}

const onOk = (): void => closeAfter('ok')
const onCancel = (): void => closeAfter('cancel')
const onBackdrop = (): void => {
  if (!props.noCloseOnBackdrop) {
    hide('backdrop')
  }
}
const onEsc = (): void => {
  if (!props.noCloseOnEsc) {
    hide('esc')
  }
}

defineExpose({show, hide, toggle})
</script>
