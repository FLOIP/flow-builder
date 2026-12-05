<template>
  <!-- eslint-disable vue/no-v-html -->
  <!-- eslint-disable vue/no-v-text-v-html-on-component -->
  <component
    :is="tag"
    class="markdown-view"
    v-html="html" />
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {markdownToHtml} from '@/lib/markdown'

const props = withDefaults(defineProps<{
  tag?: string,
  markdown: string,
}>(), {
  tag: 'div',
})

const html = computed(() => markdownToHtml(props.markdown))
</script>
