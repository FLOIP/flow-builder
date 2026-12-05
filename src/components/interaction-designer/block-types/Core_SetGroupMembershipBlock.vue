<template>
  <div class="core-set-group-membership-block">
    <base-block
      :block="block"
      :show-semantic-label="false"
      :uses-default-contact-props-editor="usesDefaultContactPropsEditor"
      :uses-default-branching-editor="usesDefaultBranchingEditor"
      @handle-branching-type-changed-to-unified="handleBranchingTypeChangedToUnified">
      <template #description>
        <slot name="description" />
      </template>
      <template #resource-editors>
        <slot name="resource-editors" />
      </template>
      <template #extras>
        <slot name="extras">
          <group-membership-editor
            :block="block"
            :available-groups="finalGroupOptions"
            :has-groups-loading="hasGroupsLoading" />
        </slot>
      </template>
      <template #vendor-extras>
        <slot name="vendor-extras" />
      </template>
      <template #branching>
        <slot name="branching" />
      </template>
      <template #contact-props>
        <slot name="contact-props" />
      </template>
      <template #vendor>
        <slot name="vendor" />
      </template>
    </base-block>
  </div>
</template>

<script lang="ts">
import SetGroupMembershipStore, {BLOCK_TYPE} from '@/store/flow/block-types/Core_SetGroupMembershipStore'
import {createDefaultBlockTypeInstallerFor} from '@/store/builder'

export const install = createDefaultBlockTypeInstallerFor(BLOCK_TYPE, SetGroupMembershipStore)
</script>

<script setup lang="ts">
import {computed} from 'vue'
import {IBlock, IGroupMembership} from '@floip/flow-runner'
import {IGroupOption} from '@/store/flow/block-types/Core_SetGroupMembershipStore'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {useTreesStore} from '@/store/trees/trees'

const props = withDefaults(defineProps<{
  block: IBlock,
  usesDefaultBranchingEditor?: boolean,
  usesDefaultContactPropsEditor?: boolean,
  /** Forwarded to group-membership-editor as is. */
  availableGroups?: IGroupMembership[],
  hasGroupsLoading?: boolean,
}>(), {
  usesDefaultBranchingEditor: true,
  usesDefaultContactPropsEditor: false,
  availableGroups: undefined,
  hasGroupsLoading: undefined,
})

const trees = useTreesStore()

/** Consumers usually pass availableGroups; otherwise the groups from the ui config are used. */
const finalGroupOptions = computed<IGroupMembership[]>(() => props.availableGroups
  || trees.ui.groups.map(({id, name}: IGroupOption) => ({group_key: id, group_name: name})))

function handleBranchingTypeChangedToUnified(): void {
  dispatchBlockTypeAction(BLOCK_TYPE, 'handleBranchingTypeChangedToUnified', {block: props.block})
}
</script>

<style lang="css" scoped>
.invalid >>> .multiselect__tags {
  border-color: #dc3545;
}
</style>
