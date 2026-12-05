<template>
  <div
    v-if="modes.length > 0"
    class="per-mode-resource-editor">
    <div class="d-flex flex-column">
      <div
        v-for="(mode, modeIndex) in modes"
        :key="mode"
        :class="{
          'radius-on-top': modeIndex === 0,
          'radius-on-bottom': modeIndex === modes.length - 1
        }"
        class="resource-panel">
        <div
          :class="{
            'radius-on-top': modeIndex === 0,
            'radius-on-bottom': modeIndex === modes.length - 1,
          }"
          class="resource-panel-heading p-2 d-flex align-items-center"
          @click="updateIsPanelExpanded(`${block.uuid}-${mode}`)">
          <div class="mr-auto">
            <header class="d-flex channel-name">
              <font-awesome-icon
                v-if="iconsMap.get(mode)"
                class="ml-3"
                :class="{'custom-icons': iconsMap.get(mode)[0] === 'fac', 'library-icons': iconsMap.get(mode)[0] !== 'fac'}"
                :icon="iconsMap.get(mode)"
                size="lg" />
              <h6 class="ml-3 align-self-center mb-0">
                {{ trans(`flow-builder.${mode.toLowerCase()}-content`) }}
              </h6>
            </header>
          </div>
          <div class="ml-auto">
            <slot
              name="right"
              :mode="mode" />
            <font-awesome-icon
              :icon="[
                'fas',
                isPanelExpanded[`${block.uuid}-${mode}`] === true ? 'angle-up' : 'angle-down'
              ]"
              class="cursor-pointer text-primary align-self-center" />
          </div>
        </div>
        <div
          v-show="isPanelExpanded[`${block.uuid}-${mode}`] === true"
          :id="`collapse-lang-panel-${block.uuid}-${mode}`"
          class="resource-panel-body p-2 collapse multi-collapse show">
          <per-mode-resource-editor-row
            :block="block"
            :mode="mode"
            @change="emit('change')" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {IBlock, SupportedMode} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {orderModes} from '@/store/flow/flow'
import {useFlowStore} from '@/store/flow'

const props = withDefaults(defineProps<{
  block: IBlock,
  openResources?: string[],
}>(), {
  openResources: undefined,
})

const emit = defineEmits<{change: []}>()

const flow = useFlowStore()

const modes = computed((): SupportedMode[] => orderModes(flow.activeFlow!.supported_modes))

const iconsMap = new Map<string, any>([
  [SupportedMode.SMS, ['fac', 'message']],
  [SupportedMode.TEXT, ['fac', 'text']],
  [SupportedMode.USSD, ['fac', 'ussd']],
  [SupportedMode.IVR, ['fac', 'audio']],
  [SupportedMode.RICH_MESSAGING, ['far', 'comment-dots']],
  [SupportedMode.OFFLINE, ['fas', 'mobile-alt']],
])

const expandedPanels = ref<Record<string, boolean>>({})
const expandedPanelsOverridden = ref<Record<string, boolean>>({})

const hasOpenPanelsOverridden = computed(() => props.openResources === undefined || props.openResources.length > 0)

watch(() => props.openResources, (resources) => {
  if (resources !== undefined) {
    expandedPanelsOverridden.value = resources.reduce((map, key) => ({
      ...map,
      [key]: true,
    }), {})
  } else {
    expandedPanelsOverridden.value = {}
  }
})

const isPanelExpanded = computed((): Record<string, boolean> => (hasOpenPanelsOverridden.value
  ? expandedPanelsOverridden.value
  : expandedPanels.value))

function updateIsPanelExpanded(id: string): void {
  if (hasOpenPanelsOverridden.value) {
    expandedPanelsOverridden.value = {
      ...expandedPanelsOverridden.value,
      [id]: !expandedPanelsOverridden.value[id],
    }
  } else {
    expandedPanels.value = {
      ...expandedPanels.value,
      [id]: !expandedPanels.value[id],
    }
  }
}
</script>

<style lang="scss" scoped>
@import "../../../scss/custom_variables";

.resource-panel {
  margin-top: -1px; /** To avoid bold border separator on multiple languages **/
  border: 1px solid $neutral-200;
}

.radius-on-top {
  border-top-left-radius: 6px;
  border-top-right-radius: 6px;
}

.radius-on-bottom {
  border-bottom-left-radius: 6px;
  border-bottom-right-radius: 6px;
}

.resource-panel-heading {
  background-color: white;
  cursor: pointer;
}

.resource-panel-body {
  border-top: 1px solid $neutral-200;
  background-color: $neutral-25;
}
</style>
