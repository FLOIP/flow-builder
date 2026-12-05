import {defineStore} from 'pinia'
import {IPrompt} from '@floip/flow-runner'

export interface BlocksData {
  isFocused: boolean,
  prompt: IPrompt,
}

export interface IClipboardState {
  isSimulatorActive: boolean,
  blocksData: BlocksData[],
}

export const stateFactory = (): IClipboardState => ({
  isSimulatorActive: false,
  blocksData: [],
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ClipboardStoreContext = IClipboardState & Record<string, any>

// `isSimulatorActive` and `blocksData` were getters returning the state key of the same name.
export const getters = {
  getBlockPrompt: (state: IClipboardState) => (index: number): IPrompt => state.blocksData[index].prompt,
  isBlockFocused: (state: IClipboardState) => (index: number): boolean => state.blocksData[index].isFocused,
}

/** The former mutations `setSimulatorActive` and `setIsFocused` did the same as the actions of those names. */
export const actions = {
  setSimulatorActive(this: ClipboardStoreContext, value: boolean) {
    this.isSimulatorActive = value
  },
  resetBlocksData(this: ClipboardStoreContext) {
    this.blocksData = []
  },
  setIsFocused(this: ClipboardStoreContext, {index, value}: {index: number, value: boolean}) {
    this.blocksData[index].isFocused = value
  },
  setLastBlockUnEditable(this: ClipboardStoreContext) {
    const lastIndex = this.blocksData.length - 1
    this.setIsFocused({index: lastIndex, value: false})
  },
  setLastBlockEditable(this: ClipboardStoreContext) {
    const lastIndex = this.blocksData.length - 1
    this.setIsFocused({index: lastIndex, value: true})
  },
  addToBlocksData(this: ClipboardStoreContext, data: BlocksData) {
    this.blocksData.push(data)
  },
  removeFromBlocksData(this: ClipboardStoreContext, index: number) {
    this.blocksData.splice(index)
  },
}

export const useClipboardStore = defineStore('clipboard', {
  state: stateFactory,
  getters,
  actions,
})

export type ClipboardStore = ReturnType<typeof useClipboardStore>

export default useClipboardStore
