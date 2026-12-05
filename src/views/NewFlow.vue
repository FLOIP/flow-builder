<template>
  <div class="new-flow">
    <div
      v-if="flow.activeFlow"
      class="row">
      <div class="col-sm-12 m-2">
        <div class="card w-100 pb-3 bg-light">
          <div class="card-body">
            <div
              v-if="flowError"
              class="alert alert-danger"
              role="alert">
              {{ trans(flowError) }}
            </div>
            <flow-editor
              :flow="flow.activeFlow"
              :flow-header="createFlowTitle"
              :did-user-submit="didUserSubmit"
              :is-on-small-container="false" />
            <div class="float-right">
              <router-link
                :to="route('flows.cancelCreate')!"
                class="btn btn-outline-secondary mr-2">
                {{ trans('flow-builder.cancel') }}
              </router-link>

              <a
                :href="route('flows.editFlow', {flowId: flow.activeFlow.uuid, component: 'builder', mode: 'edit'}) ?? undefined"
                class="btn btn-primary"
                data-cy="create--btn"
                @click.prevent="handlePersistFlow(route('flows.editFlow', {flowId: flow.activeFlow.uuid, component: 'builder', mode: 'edit'}))">
                {{ trans('flow-builder.create') }}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {isEmpty} from 'lodash'
import {computed, onMounted, ref, watch} from 'vue'
import {RouteLocationRaw, useRouter} from 'vue-router'
import {trans} from '@/lib/filters/lang'
import {useRoutes} from '@/lib/mixins/Routes'
import {useFlowStore} from '@/store/flow'
import {useValidationStore} from '@/store/validation'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  appConfig?: object,
  builderConfig?: object,
}>(), {
  appConfig: () => ({}),
  builderConfig: () => ({}),
})

const flow = useFlowStore()
const validation = useValidationStore()
const trees = useTreesStore()
const router = useRouter()
const {route} = useRoutes()

const didUserSubmit = ref(false)
const flowError = ref<string | null>(null)

const createFlowTitle = computed(() => (trees.hasCreateFlowTitle ? 'flow-builder.create-flow' : ''))

watch(() => flow.activeFlow, async (newFlow) => {
  if (Boolean(newFlow) === true) {
    console.debug('watch/activeFlow:', 'active flow has changed from new flow flow page, validating ...')
    await validation.validate_flow({flow: newFlow!})
  }
}, {deep: true, immediate: true})

if ((!isEmpty(props.appConfig) && !isEmpty(props.builderConfig)) || !trees.isConfigured) {
  trees.configure({appConfig: props.appConfig, builderConfig: props.builderConfig})
}

onMounted(async () => {
  await flow.flow_addBlankFlow()
})

async function handlePersistFlow(target: RouteLocationRaw | null): Promise<void> {
  didUserSubmit.value = true
  if (!flow.isActiveFlowConsideredValidOnCreationForm) {
    return
  }

  flowError.value = null
  const flowContainer = await flow.flow_persist({
    persistRoute: route('flows.persistFlow', {}) ?? undefined,
    flowContainer: flow.activeFlowContainer,
  })
  if (flowContainer) {
    await router.push(target!)
  } else {
    flowError.value = 'flow-builder.problem-creating-flow'
    //TODO - hook into validation system when we have it.
  }
}
</script>
