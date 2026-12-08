/**
 * Toasts are shown by the host's notification library. The builder store reaches it through this
 * adapter; `createFlowBuilder({notifier})` or `setNotifier()` supplies one with vue-toastification's API.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type ToastId = string | number

export interface Notifier {
  info: (content: any, options?: Record<string, any>) => ToastId,
  success: (content: any, options?: Record<string, any>) => ToastId,
  error: (content: any, options?: Record<string, any>) => ToastId,
  dismiss: (id: ToastId) => void,
}
/* eslint-enable @typescript-eslint/no-explicit-any */

let warned = false

const consoleNotifier: Notifier = {
  info: (content) => warnOnce('info', content),
  success: (content) => warnOnce('success', content),
  error: (content) => warnOnce('error', content),
  dismiss: () => undefined,
}

function warnOnce(level: string, content: unknown): ToastId {
  if (!warned) {
    warned = true
    console.warn('[flow-builder] no notifier configured; pass one to createFlowBuilder({notifier})')
  }
  console.info(`[flow-builder] ${level}:`, content)
  return -1
}

let current: Notifier = consoleNotifier

export function setNotifier(notifier: Notifier | undefined): void {
  current = notifier ?? consoleNotifier
}

export function useNotifier(): Notifier {
  return current
}
