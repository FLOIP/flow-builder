/** Argument of `FbModal`'s `ok`, `cancel` and `hide` events; `preventDefault()` keeps the modal open. */
export interface ModalEvent {
  trigger: string,
  defaultPrevented: boolean,
  preventDefault: () => void,
}

/** What `FbModal` exposes through a template ref. */
export interface ModalHandle {
  show: () => void,
  hide: (trigger?: string) => void,
  toggle: () => void,
}
