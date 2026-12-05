<template>
  <div class="tabs">
    <ul
      class="nav nav-tabs"
      role="tablist">
      <li
        v-for="(tab, index) in tabs"
        :key="tab.id"
        class="nav-item"
        role="presentation">
        <a
          href="#"
          class="nav-link"
          :class="{active: index === activeIndex}"
          role="tab"
          :aria-selected="index === activeIndex"
          @click.prevent="activate(index)">
          <component :is="tab.renderTitle" />
        </a>
      </li>
    </ul>
    <div class="tab-content">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
/** Bootstrap 4 tab set replacing bootstrap-vue's `b-tabs`; children are `FbTab`. */
import {computed, provide, ref} from 'vue'
import {TABS_KEY, TabRegistration} from './tabs'

const props = withDefaults(defineProps<{modelValue?: number}>(), {modelValue: 0})
const emit = defineEmits<{'update:modelValue': [index: number]}>()

const tabs = ref<TabRegistration[]>([])
const selected = ref(props.modelValue)
const activeIndex = computed(() => Math.min(selected.value, Math.max(tabs.value.length - 1, 0)))

function activate(index: number): void {
  selected.value = index
  emit('update:modelValue', index)
}

provide(TABS_KEY, {
  register(tab: TabRegistration) {
    tabs.value.push(tab)
  },
  unregister(id: number) {
    tabs.value = tabs.value.filter((tab) => tab.id !== id)
  },
  isActive: (id: number) => tabs.value[activeIndex.value]?.id === id,
})
</script>
