/**
 * Merges a Vuex module's mutations and actions into Pinia actions. A mutation sharing its name with
 * an action is kept as `<name>Raw`, which is where `commit(name)` goes.
 */
// eslint-disable-next-line @typescript-eslint/ban-types
export function toPiniaActions(mutations: Record<string, Function>, actions: Record<string, Function>): Record<string, Function> {
  const renamed = Object.fromEntries(Object.entries(mutations).map(([name, fn]) => [name in actions ? `${name}Raw` : name, fn]))
  return {...renamed, ...actions}
}
