import type {Directive} from 'vue'

/** `v-focus="condition"` focuses the element whenever the condition becomes true; replaces vue-focus. */
export const vFocus: Directive<HTMLElement, boolean | undefined> = {
  mounted(el, {value}) {
    if (value !== false) {
      el.focus()
    }
  },
  updated(el, {value, oldValue}) {
    if (value && !oldValue) {
      el.focus()
    }
  },
}

export default vFocus
