<template>
  <div class="upload-monitor">
    <div
      v-if="hasProgress"
      class="upload-monitor-progress">
      <h6>{{ trans('flow-builder.uploading') }}&hellip; {{ upload!.file.name }}</h6>

      <div class="progress">
        <FbProgress
          :value="progress * 1"
          show-value
          animated
          class="mb-3" />
      </div>
    </div>

    <p
      v-if="isFailure"
      class="text-danger small">
      {{ trans('flow-builder.error-uploading-file-try-again') }}
      <span
        v-if="upload!.message"
        class="details">({{ upload!.message }})</span>
    </p>

    <slot v-if="!hasProgress" />
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {get} from 'lodash'
import {FbProgress} from '@/components/ui'
import {trans} from '@/lib/filters/lang'
import {Statuses as UploadStatuses, useMultimediaUploadStore} from '@/store/trees/multimediaUpload'

type Upload = {
  progress: number,
  status: number,
  file: {name: string},
  message?: string | null,
}

const props = defineProps<{uploadKey: string}>()

const multimediaUpload = useMultimediaUploadStore()

const upload = computed<Upload | null>(() => multimediaUpload.uploadsById[multimediaUpload.uploadIdsByKey[props.uploadKey]] ?? null)

const hasProgress = computed(() => upload.value !== null
  && upload.value.status !== UploadStatuses.SUCCESS
  && upload.value.status !== UploadStatuses.FAILURE)

const isFailure = computed(() => upload.value !== null && upload.value.status === UploadStatuses.FAILURE)

const progress = computed<number>(() => get(upload.value, 'progress', 0) * 100)
</script>

<style lang="scss">
.progress {
  margin-bottom: 0.5em;
}
</style>
