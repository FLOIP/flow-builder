// Types for the legacy JavaScript flights store; its state and members are untyped.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type {StoreDefinition} from 'pinia'

export declare const Statuses: {PENDING: -1, UNINITIALIZED: 0, SUCCESS: 1, FAILURE: 2}
export declare const FlightStatusToNameMap: Record<number, string>
export declare const useFlightsStore: StoreDefinition<'flights', {flights: Record<string, any>}, Record<string, any>, Record<string, any>>
export default useFlightsStore
