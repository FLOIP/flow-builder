<template>
  <div
    class="group-membership-editor"
    data-cy="group-membership--editor">
    <div class="form-group">
      <label class="text-primary">{{ trans('flow-builder.action-label') }}</label>
      <p>{{ trans('flow-builder.group-membership-action-hint') }}</p>

      <div class="form-group">
        <div
          v-for="action in availableMembershipActions"
          :key="action.id"
          class="custom-control custom-radio">
          <input
            :id="action.id"
            v-model="membershipAction"
            type="radio"
            name="groupMembershipAction"
            :value="action.value"
            :data-cy="`${action.id}--radio`"
            class="custom-control-input">
          <label
            class="custom-control-label font-weight-normal"
            :for="action.id">
            {{ action.label }}
          </label>
        </div>
      </div>

      <ValidationMessage :message-key="`block/${block!.uuid}/config/groups`">
        <template #input-control="{isValid}">
          <vue-multiselect
            v-if="isGroupListVisible"
            v-model="selectedGroups"
            :class="{invalid: isValid === false}"
            :is-loading="hasGroupsLoading"
            :options="groupOptions"
            :taggable="!availableGroups"
            :multiple="true"
            :show-labels="false"
            track-by="group_key"
            label="group_name"
            data-cy="group-membership--selector"
            @seach-change="onSearchChange"
            @tag="onGroupAdd" />
        </template>
      </ValidationMessage>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {isEqual, unionWith} from 'lodash'
import VueMultiselect from 'vue-multiselect'
import {IBlock, ISetGroupMembershipBlockConfig, IGroupMembership} from '@floip/flow-runner'
import {trans} from '@/lib/filters/lang'
import {useFlowStore} from '@/store/flow'
import ValidationMessage from '../../common/ValidationMessage.vue'

type MembershipAction = {
  id: string,
  label: string,
  value: string,
}

enum MEMBERSHIP_ACTION {
  ADD = 'add',
  REMOVE = 'remove',
  CLEAR = 'clear',
}

const props = withDefaults(defineProps<{
  block?: IBlock,
  /*
   * The following two props should be used together
   * when a user is only be allowed to select groups
   * from a pre-defined list.
   *
   * availableGroups = [
   *  { group_key: 'gr1', group_name: 'Foo' },
   *  { group_key: 'gr2', group_name: 'Bar' },
   * ]
   *
   * hasGroupsLoading should be set when the availableGroups
   * list is unknown yet, e.g., while an asynchronous request
   * to fetch the list after the group-search event
   * has not been resolved.
   */
  availableGroups?: IGroupMembership[],
  hasGroupsLoading?: boolean,
}>(), {
  block: undefined,
  availableGroups: undefined,
  hasGroupsLoading: false,
})

const emit = defineEmits<{'group-search': [event: Event]}>()

const flow = useFlowStore()

function updateBlockConfig(config: Partial<ISetGroupMembershipBlockConfig>): void {
  Object.entries(config).forEach(([key, value]) => {
    flow.block_updateConfigByPath({
      blockId: props.block!.uuid,
      path: key,
      value,
    })
  })
}

// User adds these groups with vue-multiselect tagging interface
const userAddedGroups = computed({
  get: (): IGroupMembership[] => props.block!.vendor_metadata?.floip.ui_metadata.user_added_groups ?? [],
  set(groups: IGroupMembership[]) {
    flow.block_updateVendorMetadataByPath({
      blockId: props.block!.uuid,
      path: 'floip.ui_metadata.user_added_groups',
      value: groups,
    })
  },
})

const groupOptions = computed((): IGroupMembership[] => unionWith(props.availableGroups, userAddedGroups.value, isEqual))

const availableMembershipActions = computed((): MembershipAction[] => [
  {
    id: 'addGroup',
    label: trans('flow-builder.set-group-membership'),
    value: MEMBERSHIP_ACTION.ADD,
  },
  {
    id: 'removeGroup',
    label: trans('flow-builder.remove-group-membership'),
    value: MEMBERSHIP_ACTION.REMOVE,
  },
  {
    id: 'clearGroup',
    label: trans('flow-builder.clear-group-membership'),
    value: MEMBERSHIP_ACTION.CLEAR,
  },
])

const membershipAction = computed({
  get: (): MEMBERSHIP_ACTION => {
    const {clear, is_member: isMember} = props.block!.config

    if (clear === true) {
      return MEMBERSHIP_ACTION.CLEAR
    }

    return isMember === true
      ? MEMBERSHIP_ACTION.ADD
      : MEMBERSHIP_ACTION.REMOVE
  },
  set(value: MEMBERSHIP_ACTION) {
    if (value === MEMBERSHIP_ACTION.CLEAR) {
      updateBlockConfig({
        clear: true,
        is_member: undefined,
      })
    } else if (value === MEMBERSHIP_ACTION.ADD || value === MEMBERSHIP_ACTION.REMOVE) {
      updateBlockConfig({
        clear: false,
        is_member: value === MEMBERSHIP_ACTION.ADD,
      })
    } else {
      throw new Error(`Unknown membership action ${value}`)
    }
  },
})

const isGroupListVisible = computed(() => membershipAction.value !== MEMBERSHIP_ACTION.CLEAR)

const selectedGroups = computed({
  get: (): IGroupMembership[] => props.block!.config?.groups ?? [],
  set(groups: IGroupMembership[]) {
    updateBlockConfig({
      groups,
    })
  },
})

function onSearchChange(e: Event): void {
  emit('group-search', e)
}

function onGroupAdd(name: string): void {
  const newGroup: IGroupMembership = {
    group_key: name,
    group_name: name,
  }

  userAddedGroups.value = [...userAddedGroups.value, newGroup]
  selectedGroups.value = [...selectedGroups.value, newGroup]
}
</script>

<style lang="css" scoped>
.invalid >>> .multiselect__tags {
  border-color: #dc3545;
}
</style>
