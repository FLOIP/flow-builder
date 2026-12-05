import {toRaw} from 'vue'
import {
  findFlowWith,
  IBlock,
  IContext,
  IFlow,
  IResource,
  IResourceValue as IResourceDefinitionVariantOverModes,
  SupportedMode,
} from '@floip/flow-runner'
import {ValidationException} from '@floip/flow-runner/src/domain/exceptions/ValidationException'
import {cloneDeep, compact, defaults, difference, first, isEmpty, keyBy, map, union, without} from 'lodash'
import type {FlowStoreContext, IFlowsState} from '@/store/flow/index'
import {
  findBlockRelatedResourcesUuids,
  findResourceVariantOverModesWith,
  findResourceWith,
  IResourceDefinitionVariantOverModesFilter,
  IResourceDefinitionVariantOverModesFilterAsKey,
} from '@/store/flow/utils/resourceHelpers'

export const getters = {
  resourcesByUuidOnActiveFlow(this: FlowStoreContext): Record<string, IResource> {
    return keyBy(this.activeFlow?.resources, 'uuid')
  },

  resourceUuidsOnActiveFlow(this: FlowStoreContext): IBlock['uuid'][] {
    return compact(map(this.activeFlow?.resources, (res: IResource) => res.uuid)) as IBlock['uuid'][]
  },

  nonOrphanResourceUuidsOnActiveFlow(this: FlowStoreContext): IBlock['uuid'][] {
    let results: IBlock['uuid'][] = []
    this.activeFlow?.blocks?.forEach((block: IBlock) => {
      results = union(results, findBlockRelatedResourcesUuids({block}))
    })

    return results
  },

  orphanResourceUuidsOnActiveFlow(this: FlowStoreContext): IBlock['uuid'][] {
    return difference(
      this.resourceUuidsOnActiveFlow as IBlock['uuid'][],
      this.nonOrphanResourceUuidsOnActiveFlow as IBlock['uuid'][],
    )
  },
}

export const mutations = {
  resource_addOnFlow(this: FlowStoreContext, {flowId, resource}: {flowId: IFlow['uuid'], resource: IResource}) {
    findFlowWith(flowId, this.$state as unknown as IContext).resources.push(resource)
  },

  resource_createVariantOnFlow(
    this: FlowStoreContext,
    {flowId, resourceId, variant}: {flowId: IFlow['uuid'], resourceId: string, variant: IResourceDefinitionVariantOverModes},
  ) {
    const flow = findFlowWith(flowId, this.$state as unknown as IContext)
    // append to given flow's resource
    findResourceWith(resourceId, flow)
      .values
      .push(cloneDeep(variant))
  },

  resource_removeVariantsOnFlow(
    this: FlowStoreContext,
    {flowId, resourceId, variants}: {flowId: IFlow['uuid'], resourceId: string, variants: IResourceDefinitionVariantOverModes[]},
  ): void {
    const flow = findFlowWith(flowId, this.$state as unknown as IContext)
    const resource = findResourceWith(resourceId, flow)
    // Compare raw objects: callers may pass reactive proxies or the plain values behind them.
    const rawVariants = variants.map((variant) => toRaw(variant))
    resource.values = resource.values.filter(value => !rawVariants.includes(toRaw(value)))
  },

  resource_setValueOnFlow(
    this: FlowStoreContext,
    {flowId, resourceId, filter, value}: {
      flowId: IFlow['uuid'],
      resourceId: string,
      filter: IResourceDefinitionVariantOverModesFilter,
      value: string,
    },
  ) {
    const flow = findFlowWith(flowId, this.$state as unknown as IContext)
    findResourceVariantOverModesWith(resourceId, filter, flow)
      .value = value || ''
  },
  // @note -- modes in this case does not tighten filter, but rather exists solely for update operation
  resource_setModesOnFlow(
    this: FlowStoreContext,
    {flowId, resourceId, filter, modes}:
      {
        flowId: IFlow['uuid'],
        resourceId: string,
        filter: IResourceDefinitionVariantOverModesFilter,
      } & { modes: SupportedMode[] },
  ) {
    if (isEmpty(modes)) {
      // todo: create type that requires both resourceId & modes with (N>1) entries
      throw new ValidationException('`mode` is required to assign mode on `IResourceDefinitionVariantOverModes`.')
    }

    // todo: this should likely validate whether or not we're intersecting with other variants with this operation
    //       eg. variants: [{modes: [a, b]}, {modes: [c]}] => variants[0].modes = [c]
    const flow = findFlowWith(flowId, this.$state as unknown as IContext)
    findResourceVariantOverModesWith(resourceId, filter, flow)
      .modes = modes
  },
}

export const actions = {
  resource_add(this: FlowStoreContext, {resource}: {resource: IResource}) {
    this.resource_addOnFlow({flowId: this.activeFlow.uuid, resource})
  },

  resource_createVariant(
    this: FlowStoreContext,
    {resourceId, variant}: {resourceId: IResource['uuid'], variant: IResourceDefinitionVariantOverModes},
  ) {
    this.resource_createVariantOnFlow({flowId: this.activeFlow.uuid, resourceId, variant})
  },

  resource_removeVariants(
    this: FlowStoreContext,
    {resourceId, variants}: {resourceId: IResource['uuid'], variants: IResourceDefinitionVariantOverModes},
  ) {
    this.resource_removeVariantsOnFlow({flowId: this.activeFlow.uuid, resourceId, variants})
  },

  resource_setValue(
    this: FlowStoreContext,
    {resourceId, filter, value}: {
      resourceId: IResource['uuid'],
      filter: IResourceDefinitionVariantOverModesFilter,
      value: string,
    },
  ) {
    this.resource_setValueOnFlow({flowId: this.activeFlow.uuid, resourceId, filter, value})
  },

  resource_setModes(
    this: FlowStoreContext,
    {resourceId, filter, modes}:
      {resourceId: IResource['uuid'], filter: IResourceDefinitionVariantOverModesFilter} & { modes: SupportedMode[]},
  ) {
    this.resource_setModesOnFlow({flowId: this.activeFlow.uuid, resourceId, filter, modes})
  },

  async resource_createWith(this: FlowStoreContext, {props}: { props: { uuid: string } & Partial<IResource> }): Promise<IResource> {
    return {
      ...defaults(
        props,
        {values: []},
      ),
    }
  },

  resource_setOrCreateValueModeSpecific(
    this: FlowStoreContext,
    {resourceId, filter, value}: {resourceId: IResource['uuid'], filter: IResourceDefinitionVariantOverModesFilterAsKey, value: string },
  ) {
    try {
      // @note - `find()` raises when absent; this verifies its presence
      findResourceVariantOverModesWith(resourceId, filter, this.activeFlow)
      this.resource_setValueModeSpecific({resourceId, filter, value})
    } catch (e) {
      if (!(e instanceof ValidationException)) {
        throw e
      }

      this.resource_createVariant({resourceId, variant: Object.assign(cloneDeep(filter), {value})})
    }
  },

  resource_setValueModeSpecific(
    this: FlowStoreContext,
    {resourceId, filter, value}: {resourceId: IResource['uuid'], filter: IResourceDefinitionVariantOverModesFilterAsKey, value: string },
  ) {
    // find resource variant over modes
    const mode = first(filter.modes)
    const variant = findResourceVariantOverModesWith(resourceId, filter, this.activeFlow)

    // need to disambiguate b/c value is spread over multiple modes
    if (variant.modes.length > 1) {
      // remove mode from existing variant
      this.resource_setModes({
        resourceId,
        filter: variant,
        modes: without(variant.modes, mode),
      })

      // generate new variant-over-modes with single targeted mode
      this.resource_createVariant({
        resourceId,
        variant: Object.assign(
          cloneDeep(variant),
          {modes: [mode], value},
        ),
      })

      // specialized case, we're done here
      return
    }

    this.resource_setValue({resourceId, filter: variant, value})
  },
}
