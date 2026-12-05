<template>
  <div
    v-if="isActive"
    class="tab-pane active"
    role="tabpanel">
    <slot />
  </div>
</template>

<script setup lang="ts">
/** One pane of `FbTabs`; the `title` slot (or prop) is shown in the tab strip. */
import {computed, h, inject, onBeforeUnmount, useSlots} from 'vue'
import {nextTabId, TABS_KEY} from './tabs'

const props = withDefaults(defineProps<{title?: string}>(), {title: ''})
const slots = useSlots()

const id = nextTabId()
const tabs = inject(TABS_KEY)!

tabs.register({
  id,
  renderTitle: () => (slots.title ? h('span', slots.title()) : props.title),
})
onBeforeUnmount(() => tabs.unregister(id))

const isActive = computed(() => tabs.isActive(id))
</script>
