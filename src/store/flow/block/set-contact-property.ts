import {
  findBlockOnActiveFlowWith as findBlock,
  IBlock,
  IChoice,
  IContext,
  SetContactProperty,
} from '@floip/flow-runner'
import {choicesToExpression} from '@/components/interaction-designer/block-editors/choices/expressionTransformers'
import {ISelectOneResponseBlock} from '@floip/flow-runner/src/model/block/ISelectOneResponseBlock'
import type {FlowStoreContext, IFlowsState} from '../index'

export interface ISetContactPropertyBlockKey {
  blockId: IBlock['uuid'],
  key: SetContactProperty['property_key'],
}

export interface ISetContactPropertyBlockKeyWithValue extends ISetContactPropertyBlockKey {
  value: SetContactProperty['property_value'],
}

export const getters = {
  /**
   * Get contact property element on a given index
   */
  block_getContactPropertyOnIndex: (state: IFlowsState) => ({blockId, index}: {blockId: string, index: number}): SetContactProperty | undefined =>
    findBlock(blockId, state as unknown as IContext)
      .config
      ?.set_contact_property
      ?.[index],

  block_getContactPropertyValueByKey: (state: IFlowsState) => ({blockId, key}: ISetContactPropertyBlockKey): string | undefined =>
    findBlock(blockId, state as unknown as IContext)
      .config
      .set_contact_property
      ?.find(({property_key}) => property_key === key)
      ?.property_value,
}

export const mutations = {
  /**
   * Adds a new contact_property to a specific block.
   *
   * @throws {Error} When a property with given key already exists
   */
  block_addContactProperty(this: FlowStoreContext, {blockId, key, value}: ISetContactPropertyBlockKeyWithValue) {
    const block = findBlock(blockId, this.$state as unknown as IContext)

    if (!block.config.set_contact_property) {
      block.config.set_contact_property = []
    }

    if (block.config.set_contact_property.find(({property_key}) => property_key === key)) {
      throw new Error(`set_contact_property[${key}] already exists`)
    }

    block.config.set_contact_property.push({
      property_key: key,
      property_value: value,
    })
  },

  block_removeContactProperty(this: FlowStoreContext, {blockId, key}: ISetContactPropertyBlockKey) {
    const block = findBlock(blockId, this.$state as unknown as IContext)

    block.config.set_contact_property = (block.config.set_contact_property ?? [])
      .filter(({property_key}) => property_key !== key)
  },

  block_removeAllContactProperties(this: FlowStoreContext, {blockId}: ISetContactPropertyBlockKey) {
    const block = findBlock(blockId, this.$state as unknown as IContext)
    block.config.set_contact_property = []
  },

  block_changeContactProperty(this: FlowStoreContext, {blockId, key, value: newValue}: ISetContactPropertyBlockKeyWithValue) {
    const block = findBlock(blockId, this.$state as unknown as IContext)

    block.config.set_contact_property = (block.config.set_contact_property ?? [])
      .map(({property_key, property_value: oldValue}) => ({
        property_key,
        property_value: property_key === key ? newValue : oldValue,
      }))
  },
}

export const actions = {
  /**
   * Make sure we have Array set_contact_property,
   * if it's not an array, then the mutation will set an object like {set_contact_property: {0: object1, 1: object2}} instead
   */
     block_makeSureSetContactPropertyExistsAsArray(this: FlowStoreContext, {blockId}: { blockId: string}) {
      const block = findBlock(blockId, this.$state as unknown as IContext)
      if (block.config?.set_contact_property === undefined) {
        this.block_updateConfigByPath({
          blockId,
          path: 'set_contact_property',
          value: [],
        })
      }
    },
    /**
     * Set contact property element on a given index
     */
    block_setContactPropertyOnIndex(
      this: FlowStoreContext,
      {blockId, index, propertyKey, propertyValue}: { blockId: string, index: number, propertyKey?: string, propertyValue?: string },
    ) {
      this.block_makeSureSetContactPropertyExistsAsArray({blockId})

      this.block_updateConfigByPath({
        blockId,
        path: `set_contact_property.[${index}]`,
        value: {
          property_key: propertyKey,
          property_value: propertyValue,
        },
      })
    },

    /**
     * Set contact property element's property_key on a given index
     */
    block_setContactPropertyKeyOnIndex(
      this: FlowStoreContext,
      {blockId, index, propertyKey}: { blockId: string, index: number, propertyKey?: string | null },
    ) {
      this.block_makeSureSetContactPropertyExistsAsArray({blockId})
      this.block_updateConfigByPath({
        blockId,
        path: `set_contact_property.[${index}].property_key`,
        value: propertyKey,
      })
    },

    /**
     * Set contact property element's property_value on a given index
     */
    block_setContactPropertyValueOnIndex(
      this: FlowStoreContext,
      {blockId, index, propertyValue}: { blockId: string, index: number, propertyValue: string },
    ) {
      this.block_makeSureSetContactPropertyExistsAsArray({blockId})
      this.block_updateConfigByPath({
        blockId,
        path: `set_contact_property.[${index}].property_value`,
        value: propertyValue,
      })
    },

  block_setContactPropertyByKey(this: FlowStoreContext, {blockId, key, value}: ISetContactPropertyBlockKeyWithValue): void {
    if (this.block_getContactPropertyValueByKey({blockId, key}) === undefined) {
      this.block_addContactProperty({blockId, key, value})
    } else {
      this.block_changeContactProperty({blockId, key, value})
    }
  },

  block_deleteContactPropertyByKey(this: FlowStoreContext, {blockId, key}: ISetContactPropertyBlockKey): void {
    this.block_removeContactProperty({blockId, key})
  },

  /**
   * update expression in property_value if a choice is renamed (and if set-contact-property is turned on)
   */
  block_updateContactPropertyAfterChoicesChange(this: FlowStoreContext, {blockId}: {blockId: IBlock['uuid']}): void {
    const block = findBlock(blockId, this.$state as unknown as IContext)
    const propertyValueMapping = block.vendor_metadata?.floip?.ui_metadata?.set_contact_property?.property_value_mapping

    if (propertyValueMapping !== undefined) {
      this.block_setContactPropertyValueOnIndex({
        blockId,
        index: 0,
        propertyValue: choicesToExpression(block.config.choices, propertyValueMapping),
      })
    }
  },

  block_updateContactPropertyMetadataAfterNewChoiceAdded(
    this: FlowStoreContext,
    {blockId, prompt}: {blockId: IBlock['uuid'], prompt: IChoice['prompt']},
  ): void {
    this.block_updateVendorMetadataByPath({
      blockId,
      path: `floip.ui_metadata.set_contact_property.property_value_mapping.${prompt}`,
      value: '',
    })
  },

  block_resetContactPropertyMetadata(this: FlowStoreContext, {blockId}: {blockId: IBlock['uuid']}): void {
    const {config: {choices}} = findBlock(blockId, this.$state as unknown as IContext) as ISelectOneResponseBlock

    choices.forEach((choice) => {
      this.block_updateVendorMetadataByPath({
        blockId,
        path: `floip.ui_metadata.set_contact_property.property_value_mapping.${choice.prompt}`,
        value: '',
      })
    })
  },
}
