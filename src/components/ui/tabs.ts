import {InjectionKey, VNode} from 'vue'

export interface TabRegistration {
  id: number,
  renderTitle: () => VNode | VNode[] | string | undefined,
}

export interface TabsContext {
  register: (tab: TabRegistration) => void,
  unregister: (id: number) => void,
  isActive: (id: number) => boolean,
}

export const TABS_KEY: InjectionKey<TabsContext> = Symbol('fb-tabs')

let lastTabId = 0

export function nextTabId(): number {
  lastTabId += 1
  return lastTabId
}
