<template>
  <div
    class="choices-builder form-group"
    data-cy="choices-builder">
    <label class="text-primary">{{ trans('flow-builder.choices') }}</label>

    <!-- Show non-empty choices -->
    <template
      v-for="(resource, i) in choiceResourcesOrderedByResourcesList"
      :key="resource.uuid">
      <!--the index for resource-variant-text-editor will always be `0` because we have only 01 text resource.
      This will make sure we have the right validation message displayed -->
      <resource-variant-text-editor
        ref="choices"
        :index="0"
        class="choices-builder-item"
        data-cy="choices-builder--editor"
        :prepend-text="(i + 1).toString()"
        :title="resource.uuid"
        :rows="1"
        :placeholder="'Enter choice...'"
        :resource-id="resource.uuid"
        :resource-variant="resource.values[0]"
        :mode="SupportedMode.TEXT"
        :disabled-auto-complete="true"
        @afterResourceVariantChanged="handleExistingResourceVariantChangedFor(
          {choiceIndex: i},
          $event
        )" />
    </template>

    <!--Show empty choice-->
    <resource-variant-text-editor
      v-if="draftResource"
      ref="draftChoice"
      class="choices-builder-item"
      data-cy="choices-builder--editor-new"
      :prepend-text="(choiceResourcesOrderedByResourcesList.length + 1).toString()"
      :rows="1"
      :placeholder="'Enter choice...'"
      :resource-id="draftResource.uuid"
      :resource-variant="findOrGenerateStubbedVariantOn(
        draftResource,
        {language_id: activeFlow!.languages[0].id,
         content_type: SupportedContentType.TEXT,
         mime_type: choiceMimeType,
         modes: [SupportedMode.TEXT]})"
      :mode="SupportedMode.TEXT"
      :disabled-auto-complete="true"
      @beforeResourceVariantChanged="addDraftResourceToChoices"
      @afterResourceVariantChanged="handleNewChoiceChange" />

    <validation-message
      #input-control="{ isValid }"
      :message-key="`block/${block!.uuid}/config/choices`">
      <!--Display programmatic validation & AJV validation related to /config/choices -->
    </validation-message>

    <choice-mapping-modal :block="block!" />
  </div>
</template>

<script setup lang="ts">
import {computed, ComponentPublicInstance, nextTick, ref, useTemplateRef} from 'vue'
import {intersectionWith, isEmpty, last} from 'lodash'
import {IResource, IResourceValue, SupportedContentType, SupportedMode} from '@floip/flow-runner'
import {ISelectOneResponseBlock} from '@floip/flow-runner/src/model/block/ISelectOneResponseBlock'
import {IdGeneratorUuidV4} from '@floip/flow-runner/dist/domain/IdGeneratorUuidV4'
import {findOrGenerateStubbedVariantOn} from '@/store/flow/utils/resourceHelpers'
import {trans} from '@/lib/filters/lang'
import {BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_SelectOneResponseBlockStore'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {useFlowStore} from '@/store/flow'
import {useValidationStore} from '@/store/validation'
import ChoiceMappingModal from '@/components/interaction-designer/block-editors/choices/ChoiceMappingModal.vue'

const props = withDefaults(defineProps<{
  block?: ISelectOneResponseBlock,
}>(), {
  block: undefined,
})

const emit = defineEmits<{choiceChanged: [payload: {resourceId: IResource['uuid']}]}>()

const flow = useFlowStore()
const validation = useValidationStore()

const choiceEditors = useTemplateRef<ComponentPublicInstance[]>('choices')
const draftChoiceEditor = useTemplateRef<ComponentPublicInstance>('draftChoice')

const draftResource = ref<IResource | null>(null)

const activeFlow = computed(() => flow.activeFlow)
const choiceMimeType = computed(() => validation.choiceMimeType)

const choiceResourcesOrderedByResourcesList = computed<IResource[]>(() => intersectionWith(
  activeFlow.value!.resources,
  props.block!.config.choices,
  (resource, choice) => resource.uuid === choice?.prompt,
))

async function generateDraftResource(): Promise<void> {
  // todo: abstract as createResourceForVanillaChoice()
  draftResource.value = await flow.resource_createWith({
    props: {uuid: await (new IdGeneratorUuidV4()).generate()},
  })
}

function focusInputElFor(editor?: ComponentPublicInstance | null): void {
  if (editor) {
    // Target input may be nested inside another component
    (editor.$el.querySelector('input, textarea') as HTMLElement)?.focus()
  }
}

async function addDraftResourceToChoices(): Promise<void> {
  if (draftResource.value == null) {
    console.warn(
      'interaction-designer/block-editors/ChoicesBuilder',
      'Unable to add absent draft resource to block choices.',
      {block: props.block},
    )
    return
  }

  flow.resource_add({resource: draftResource.value})
  void dispatchBlockTypeAction(BLOCK_TYPE, 'addChoiceByResourceIdTo', {
    blockId: props.block!.uuid,
    resourceId: draftResource.value.uuid,
  })

  void nextTick(() => focusInputElFor(last(choiceEditors.value ?? [])))

  await generateDraftResource()
}

function deleteLastAndPreviousChoicesIfEmpty(choiceIndex: number): void {
  const block = props.block!
  let i = choiceIndex
  let choice = block.config.choices[i]

  do {
    console.debug('delete previous empty choice at index', i)
    void dispatchBlockTypeAction(BLOCK_TYPE, 'deleteChoiceByResourceIdFrom', {blockId: block.uuid, resourceId: choice.prompt})
    // Delete the choice before removing its resource, otherwise this throws
    void flow.flow_removeResourcesAndRelatedValidationsOnActiveFlow({
      resourceUuids: [choice.prompt],
    })
    i -= 1
    choice = block.config.choices[i]
  } while (i >= 0 && choice.name === '')
}

function handleExistingResourceVariantChangedFor(
  {choiceIndex}: {choiceIndex: number},
  {resourceId, value}: {variant: IResourceValue, resourceId: IResource['uuid'], value: IResourceValue['value']},
): void {
  const isLast = choiceIndex === choiceResourcesOrderedByResourcesList.value.length - 1
  const hasEmptyValue = isEmpty(value)

  if (isLast && hasEmptyValue) {
    deleteLastAndPreviousChoicesIfEmpty(choiceIndex)
    focusInputElFor(draftChoiceEditor.value)
  } else {
    void dispatchBlockTypeAction(BLOCK_TYPE, 'choice_change', {blockId: props.block!.uuid, resourceId, value})
  }

  emit('choiceChanged', {resourceId})
}

function handleNewChoiceChange({resourceId, value}: {variant: IResourceValue, resourceId: IResource['uuid'], value: string}): void {
  void dispatchBlockTypeAction(BLOCK_TYPE, 'choice_create', {
    blockId: props.block!.uuid,
    resourceId,
    value,
  })
  emit('choiceChanged', {resourceId})
}

void generateDraftResource()
</script>
