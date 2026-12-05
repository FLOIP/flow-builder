import type {Directive, DirectiveBinding} from 'vue'

/* eslint-disable @typescript-eslint/no-explicit-any */
type JQueryWithTooltip = ((el: Element) => {tooltip: (options: unknown) => void}) & {fn?: {tooltip?: unknown}}

const PLACEMENTS = ['top', 'bottom', 'left', 'right', 'auto']

function jQueryTooltip(): JQueryWithTooltip | undefined {
  const jq = (globalThis as any).jQuery ?? (globalThis as any).jQ
  return jq?.fn?.tooltip ? jq : undefined
}

function apply(el: HTMLElement, binding: DirectiveBinding<string | undefined>): void {
  const title = binding.value ?? el.getAttribute('title') ?? ''
  el.setAttribute('title', title)
  const jq = jQueryTooltip()
  if (jq === undefined) {
    return
  }
  const placement = PLACEMENTS.find((name) => binding.modifiers[name]) ?? 'top'
  const trigger = binding.modifiers.click ? 'click' : 'hover focus'
  jq(el).tooltip('dispose' as unknown)
  if (title !== '') {
    jq(el).tooltip({title, placement, trigger, html: Boolean(binding.modifiers.html)})
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * `v-tooltip="text"` (or a `title` attribute) with `.top/.bottom/.left/.right/.click/.html` modifiers,
 * replacing bootstrap-vue's `v-b-tooltip`. Uses Bootstrap 4's jQuery tooltip when the host loaded it,
 * otherwise the native `title`.
 */
export const vTooltip: Directive<HTMLElement, string | undefined> = {
  mounted: apply,
  updated(el, binding) {
    if (binding.value !== binding.oldValue) {
      apply(el, binding)
    }
  },
  beforeUnmount(el) {
    jQueryTooltip()?.(el).tooltip('dispose' as unknown)
  },
}

export default vTooltip
