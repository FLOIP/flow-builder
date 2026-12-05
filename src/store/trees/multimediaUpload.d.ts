// Types for the legacy JavaScript multimedia upload store; its state and members are untyped.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type {StoreDefinition} from 'pinia'

export declare const Statuses: {UPLOADING: -1, UNINITIALIZED: 0, SUCCESS: 1, FAILURE: 2}
export declare const UploadStatusToStateMap: Record<number, string>
export declare const useMultimediaUploadStore: StoreDefinition<'multimediaUpload', Record<string, any>, Record<string, any>, Record<string, any>>
export default useMultimediaUploadStore
