<template>
  <validation-message
    #input-control="{isValid}"
    :message-key="`block/${block!.uuid}/tags`">
    <div
      class="tag-selector"
      data-cy="tag--selector">
      <label v-if="!noLabel">{{ trans('flow-builder.tags-label') }}</label>
      <vue-multiselect
        v-model="selectedTags"
        track-by="name"
        label="name"
        :class="{invalid: isValid === false}"
        :multiple="true"
        :placeholder="trans('flow-builder.tags-selector-placeholder')"
        :options="availableTagOptions"
        :searchable="true"
        :show-labels="false"
        :close-on-select="false"
        :taggable="taggable"
        :tag-placeholder="taggable ? trans('flow-builder.create-a-tag-prompt') : ''"
        :disabled="!builder.isEditable"
        @tag="addTag">
        <template #clear>
          <div
            v-if="selectedTags.length"
            v-tooltip.hover="trans('flow-builder.clear-all')"
            class="multiselect__clear-all"
            @click="clearAll()">
            <font-awesome-icon :icon="['fas', 'times-circle']" />
          </div>
        </template>
        <template #tag="{ remove, option, search }">
          <slot
            name="tag"
            :remove="remove"
            :option="option"
            :search="search" />
        </template>
      </vue-multiselect>
    </div>
  </validation-message>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import VueMultiselect from 'vue-multiselect'
import {IBlock} from '@floip/flow-runner'
import {map, uniq} from 'lodash'
import {trans} from '@/lib/filters/lang'
import {useBuilderStore} from '@/store/builder'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'

type Option = {
  id: string,
  name: string,
}

const props = withDefaults(defineProps<{
  block?: IBlock,
  taggable?: boolean,
  noLabel?: boolean,
}>(), {
  block: undefined,
  taggable: true,
  noLabel: false,
})

const flow = useFlowStore()
const builder = useBuilderStore()
const trees = useTreesStore()

function stringListToOptions(list: string[]): Option[] {
  return map(uniq(list), (value) => ({id: value, name: value}))
}

const selectedTags = computed<Option[]>({
  get: () => stringListToOptions(props.block!.tags || []),
  set: (value) => {
    flow.block_setTags({
      blockId: props.block!.uuid,
      value: map(value, 'name'),
    })
  },
})

const availableTagOptions = computed(() => stringListToOptions(trees.ui.blockTags))

function addTag(newTag: string): void {
  trees.ui.blockTags.push(newTag)
  flow.block_addTag({
    blockId: props.block!.uuid,
    value: newTag,
  })
}

function clearAll(): void {
  selectedTags.value = []
}
</script>

<style lang="css" scoped>
.invalid >>> .multiselect__tags {
  border-color: #dc3545;
}
.multiselect >>> .multiselect__clear-all {
  position: absolute;
  right: 41px;
  top: 1px;
  box-sizing: border-box;
  width: 18px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
</style>
