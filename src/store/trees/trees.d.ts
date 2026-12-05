// Types for the legacy JavaScript trees store; its state and members are untyped.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type {StoreDefinition} from 'pinia'

export declare const useTreesStore: StoreDefinition<'trees', {tree: any, ui: Record<string, any>}, Record<string, any>, Record<string, any>>
export default useTreesStore
