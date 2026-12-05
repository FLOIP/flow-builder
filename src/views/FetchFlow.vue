<template>
  <div class="fetch-flow">
    <div class="d-flex h-100 text-center">
      <div class="cover-container d-flex w-100 h-100 p-3 mx-auto flex-column">
        <main class="px-3">
          <h2>{{ trans(message) }}</h2>
          <router-link
            v-if="showNewButton"
            :to="route('flows.newFlow')!"
            :title="trans('flow-builder.create-a-new-flow')"
            class="mt-3 btn btn-outline-secondary mr-2 active">
            {{ trans('flow-builder.new-flow') }}
          </router-link>
          <router-link
            v-if="flowLink"
            :to="flowLink"
            :title="trans('flow-builder.flow-details')"
            class="mt-3 btn btn-outline-secondary mr-2 active">
            {{ trans('flow-builder.go-to-flow') }}
          </router-link>
        </main>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {isEmpty} from 'lodash'
import {onMounted, ref} from 'vue'
import {useRoute as useVueRoute, useRouter} from 'vue-router'
import {trans} from '@/lib/filters/lang'
import {useRoutes} from '@/lib/mixins/Routes'
import {useFlowStore} from '@/store/flow'
import {useValidationStore} from '@/store/validation'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  uuid: string,
  appConfig?: object,
  builderConfig?: object,
}>(), {
  appConfig: () => ({}),
  builderConfig: () => ({}),
})

const flow = useFlowStore()
const validation = useValidationStore()
const trees = useTreesStore()
const vueRoute = useVueRoute()
const router = useRouter()
const {route} = useRoutes()

const message = ref('flow-builder.fetching-flow')
const showNewButton = ref(false)
const flowLink = ref<string | null>(null)

if ((!isEmpty(props.appConfig) && !isEmpty(props.builderConfig)) || !trees.isConfigured) {
  trees.configure({appConfig: props.appConfig, builderConfig: props.builderConfig})
}

onMounted(async () => {
  const nextUrl = vueRoute.query.nextUrl as string
  const url = new URL(nextUrl, window.location.origin)
  const urlParams = url.searchParams.toString()
  const baseFetchRoute = route('flows.fetchFlowServer', {flowId: props.uuid})
  const fetchRoute = `${baseFetchRoute}?${urlParams}`
  const flowContainer = await flow.flow_fetch({fetchRoute})
  if (flowContainer) {
    flow.flow_setActiveFlowId({flowId: props.uuid})
    if (nextUrl) {
      await router.replace(nextUrl)
    } else {
      message.value = 'flow-builder.flow-found'
      flowLink.value = route('flows.editFlow', {flowId: flow.activeFlow!.uuid, component: 'builder', mode: 'edit'})
    }

    await validation.validate_allBlocksFromBackend()
  } else {
    message.value = 'flow-builder.flow-not-found'
    showNewButton.value = true
  }
})
</script>
