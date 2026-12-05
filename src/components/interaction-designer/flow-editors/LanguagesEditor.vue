<template>
  <div class="languages-editor form-group">
    <label class="text-primary">{{ trans('flow-builder.languages') }}</label>
    <vue-multiselect
      v-model="selectedLanguages"
      track-by="id"
      label="label"
      :placeholder="trans('flow-builder.select-languages')"
      :options="allLanguages"
      :multiple="true"
      :show-labels="false"
      :searchable="true" />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import VueMultiselect from 'vue-multiselect'
import {IFlow} from '@floip/flow-runner'
import {ILanguage} from '@floip/flow-runner/dist/flow-spec/ILanguage'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import {orderLanguages} from '@/store/flow/flow'
import {useTreesStore} from '@/store/trees/trees'

const props = defineProps<{
  flow: IFlow,
}>()

const flowStore = useFlowStore()
const trees = useTreesStore()

const allLanguages = computed((): ILanguage[] => orderLanguages(trees.ui.languages ?? []))

const selectedLanguages = computed({
  get: (): ILanguage[] => orderLanguages(props.flow.languages ?? []),
  set: (newLanguages: ILanguage[]) => {
    flowStore.flow_updateLanguages({flowId: props.flow.uuid, newLanguages})
  },
})
</script>
