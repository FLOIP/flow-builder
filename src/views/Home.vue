<template>
  <div class="bg-light home">
    <div class="container pt-5 bg-light">
      <div class="row">
        <div class="offset-1 col-10">
          <div class="card-deck mb-3">
            <div class="card mb-4 box-shadow">
              <div class="card-body">
                <h3>{{ trans('flow-builder.flow-builder') }}</h3>
                <div class="row mt-5 mb-5">
                  <div class="col-sm-5 border-right">
                    <div class="d-flex h-100 text-center">
                      <div class="cover-container d-flex w-100 h-100 mx-auto flex-column">
                        <main class="px-3">
                          <router-link
                            :to="route('flows.newFlow')!"
                            :title="trans('flow-builder.create-flow')"
                            class="btn btn-primary mr-2"
                            data-cy="create-flow--btn">
                            {{ trans('flow-builder.create-flow') }}
                          </router-link>
                          <div class="mt-4">
                            <router-link
                              :to="route('flows.importFlow')!"
                              :title="trans('flow-builder.import-flow')"
                              class="mt-3 mr-2 active">
                              {{ trans('flow-builder.import-flow') }}
                            </router-link>
                          </div>
                          <div class="mt-4">
                            <language-adder v-slot="scope">
                              <button
                                class="btn btn-outline-primary"
                                @click="scope.showAddLanguageModal">
                                {{ trans('flow-builder.add-language') }}
                              </button>
                            </language-adder>
                          </div>
                          <div class="mt-4">
                            <h4 v-if="!!flowStore.flows.length">
                              {{ trans('flow-builder.existing-flows') }}:
                            </h4>
                            <div
                              v-for="flow in flowStore.flows"
                              :key="flow.uuid">
                              <router-link
                                :to="route('flows.editFlow', {flowId: flow.uuid, component: 'builder', mode: 'edit'})!"
                                :title="trans('flow-builder.flow-details')"
                                class="mt-3 btn btn-outline-secondary mr-2 active">
                                {{ flow.label || flow.uuid }}
                              </router-link>
                            </div>
                          </div>
                        </main>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-7">
                    <p>
                      <span>
                        {{ trans('flow-builder.flow-builder-info-1') }}
                      </span>
                      <span>
                        <a
                          :class="{'d-none': !isExtraContentHidden}"
                          class="blue-link"
                          href="#"
                          @click="showExtraContent">{{ trans('flow-builder.learn-more') }}</a>
                      </span>
                      <span
                        ref="extra-content-1"
                        :class="{'d-none': isExtraContentHidden}">
                        {{ trans('flow-builder.flow-builder-info-2') }}
                      </span>
                    </p>
                    <p
                      ref="extra-content-2"
                      :class="{'d-none': isExtraContentHidden}">
                      <span>{{ trans('flow-builder.flow-builder-info-3-pt-1') }}</span>
                      <b><a href="https://flowinterop.org/">https://flowinterop.org/</a></b>
                      <span>{{ trans('flow-builder.flow-builder-info-3-pt-2') }}</span>
                      <a
                        href="#"
                        class="blue-link"
                        @click="hideExtraContent">{{ trans('flow-builder.less') }}</a>
                    </p>
                    <p>
                      <b>
                        <a
                          href="https://github.com/FLOIP/flow-builder"
                          :title="trans('flow-builder.flow-builder-documentation')"
                          class="mt-3 mr-2 active">
                          {{ trans('flow-builder.flow-builder-documentation') }}
                        </a>
                      </b>
                    </p>
                    <p>
                      {{ trans('flow-builder.flow-builder-info-4') }}
                      <b><a href="https://flowinteroperability.slack.com">flowinteroperability.slack.com</a></b>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {isEmpty} from 'lodash'
import {ref} from 'vue'
import {trans} from '@/lib/filters/lang'
import {useRoutes} from '@/lib/mixins/Routes'
import {useFlowStore} from '@/store/flow'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  appConfig?: object,
  builderConfig?: object,
}>(), {
  appConfig: () => ({}),
  builderConfig: () => ({}),
})

const flowStore = useFlowStore()
const trees = useTreesStore()
const {route} = useRoutes()

const isExtraContentHidden = ref(true)

function showExtraContent(e: Event): void {
  e.preventDefault()
  isExtraContentHidden.value = false
}

function hideExtraContent(e: Event): void {
  e.preventDefault()
  isExtraContentHidden.value = true
}

if ((!isEmpty(props.appConfig) && !isEmpty(props.builderConfig)) || !trees.isConfigured) {
  trees.configure({appConfig: props.appConfig, builderConfig: props.builderConfig})
}
</script>

<style lang="scss">
  .blue-link {
    color: #007bff;
  }
  .home {
    height: 100vh;
  }
</style>
