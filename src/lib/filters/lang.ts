type globalType = typeof global & {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Lang: any,
}
const thisGlobal: globalType = global as globalType

/** Translates through the global `Lang` (lang.js) that `configure` installs; returns the key when it is absent. */
export function trans(translation: string, interpolations?: object): string {
  return thisGlobal.Lang ? thisGlobal.Lang.trans(translation, interpolations) : translation
}

export function choice(translation: string, count: number, interpolations?: object): string {
  return thisGlobal.Lang ? thisGlobal.Lang.choice(translation, count, interpolations) : translation
}

/**
 * `transIf(condition, ...)` should only be used when we encounter an issue with `:disabled="!condition"` approach
 * eg: for tooltips, we may need to remove completely the tooltip on block view mode
 */
export function transIf(condition: boolean, translation: string): string {
  return condition ? trans(translation) : ''
}

/** Replaces the `Lang` class mixin and the `trans` template filter: `const {trans} = useLang()`. */
export function useLang(): {trans: typeof trans, choice: typeof choice, transIf: typeof transIf} {
  return {trans, choice, transIf}
}

const Lang = {trans, choice, transIf}

export default Lang

export const lang = Lang
