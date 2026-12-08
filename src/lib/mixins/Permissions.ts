import {every, find, isArray} from 'lodash'
import {useAppContextStore} from '@/store/app-context'

export function can(userPermissions: { [key: string]: any }, permissionOrPermissions: string[] | string, requireAll = false) {
  if (isArray(permissionOrPermissions)) {
    if (requireAll) {
      return every(permissionOrPermissions, (requestedPermission) => userPermissions[requestedPermission])
    }
    return find(permissionOrPermissions, (requestedPermission) => userPermissions[requestedPermission])
  }
  return userPermissions[permissionOrPermissions]
}

/**
 * Replaces the `Permissions` class mixin. `can` cannot be relied on for real security; it only hides
 * and curbs navigation to prohibited parts of the app (ported from Zizaco/entrust EntrustUserTrait::can).
 */
export function usePermissions(): {can: (permission: string | string[], requireAll?: boolean) => unknown} {
  const appContext = useAppContextStore()
  return {
    can: (permission, requireAll = false) => can(appContext.permissions ?? {}, permission, requireAll),
  }
}
