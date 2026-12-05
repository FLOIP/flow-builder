import {isProxy, toRaw} from 'vue'
import structuredClone from '@ungap/structured-clone'

/**
 * `structuredClone` that accepts Vue reactive proxies, which the native algorithm refuses to clone.
 * Plain objects and arrays are copied key by key (undefined values kept); anything else goes through structuredClone.
 */
export function cloneRaw<T>(value: T): T {
  const raw = isProxy(value) ? toRaw(value) : value
  if (Array.isArray(raw)) {
    return raw.map((item) => cloneRaw(item)) as unknown as T
  }
  if (raw !== null && typeof raw === 'object' && Object.getPrototypeOf(raw) === Object.prototype) {
    return Object.fromEntries(Object.entries(raw).map(([key, item]) => [key, cloneRaw(item)])) as T
  }
  return raw !== null && typeof raw === 'object' ? structuredClone(raw) : raw
}
