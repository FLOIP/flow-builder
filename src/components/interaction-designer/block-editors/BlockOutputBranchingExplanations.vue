<!-- v-html is required for displaying markdown -->
<!-- eslint-disable vue/no-v-html -->
<template>
  <dl
    v-if="definitions"
    class="block-output-branching-explanations">
    <template
      v-for="(definition, i) in definitions"
      :key="i">
      <dt>
        {{ definition.title }}
      </dt>
      <dd>
        <markdown-view :markdown="definition.description" />
      </dd>
    </template>
  </dl>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {trans} from '@/lib/filters/lang'
import {IBlockClass, IExplanatoryText} from '@/lib/types'
import {useTreesStore} from '@/store/trees/trees'
import MarkdownView from '@/components/common/MarkdownView.vue'

const props = defineProps<{
  blockType: string,
  branchingType: string,
}>()

const trees = useTreesStore()

const blockClasses = computed((): Record<string, IBlockClass> => trees.ui.blockClasses)
const blockClass = computed((): IBlockClass => blockClasses.value[props.blockType])
const explanatoryTexts = computed((): IExplanatoryText[] => blockClass.value.explanatory_texts ?? [] as IExplanatoryText[])

const definitions = computed(() => explanatoryTexts.value
  .filter((text) => text.show_for_branching_types === undefined
    || text.show_for_branching_types.includes(props.branchingType))
  .map((text) => ({
    title: trans(text.title),
    description: trans(text.description),
  })))
</script>
