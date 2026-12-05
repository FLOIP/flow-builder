<template>
  <div class="audio-library-search-field dropdown">
    <div class="input-group">
      <input
        v-model="rawQuery"
        type="text"
        :placeholder="trans('flow-builder.search-audio-library')"
        :disabled="isEntireLibraryModeEnabled"
        class="form-control"
        @focus="activate"
        @blur="deactivate"
        @input="resetPagination">

      <span class="input-group-append">
        <button
          :class="{active: isEntireLibraryModeEnabled}"
          class="btn btn-primary dropdown-toggle"
          data-cy="audio-library-search--btn"
          @click.prevent="toggleAudioLibrary">
          <i class="glyphicon glyphicon-search" />
        </button>
      </span>
    </div>

    <div
      v-if="query || isAudioLibraryEmpty || isEntireLibraryModeEnabled"
      class="dropdown-menu">
      <template v-if="isEntireLibraryModeEnabled">
        <a
          href="#"
          class="disabled dropdown-item"
          @click.prevent="">
          <button
            class="close active"
            @click="toggleAudioLibrary">x
          </button>

          <i class="glyphicon glyphicon-info-sign" />
          {{ trans('flow-builder.showing-entire-audio-library') }}&hellip;
        </a>
        <div
          role="separator"
          class="dropdown-divider" />
      </template>

      <template v-if="!isAudioLibraryEmpty">
        <a
          v-for="audio in search(query).slice(offset * limit, (offset + 1) * limit)"
          :key="audio.audio_uuid"
          class="dropdown-item"
          href="#"
          @click.prevent="select(audio)">
          {{ audio.description }}
        </a>
        <a
          v-if="query.length >= 3 && !search(query).length"
          class="disabled dropdown-item"
          href="#"
          @click.prevent="">
          {{ trans('flow-builder.no-audio-files-found-for-X') }} "<em>{{ query }}</em>".
        </a>
        <a
          v-if="query && query.length < 3"
          class="disabled dropdown-item"
          href="#"
          @click.prevent="">
          {{ trans('flow-builder.enter-at-least-three-chars') }}
        </a>

        <template v-if="hasPrevious || hasNext">
          <div
            role="separator"
            class="dropdown-divider" />

          <div class="pagers dropdown-item">
            <a
              href="#"
              :class="{disabled: !hasPrevious}"
              class="col-md-6"
              @click.prevent="decrementPage">
              <i class="glyphicon glyphicon-chevron-left" />
              {{ trans('flow-builder.previous') }}
            </a>

            <a
              href="#"
              :class="{disabled: !hasNext}"
              class="col-md-6 text-right"
              @click.prevent="incrementPage">
              {{ trans('flow-builder.next') }}
              <i class="glyphicon glyphicon-chevron-right" />
            </a>
          </div>
        </template>
      </template>

      <a
        v-if="isAudioLibraryEmpty"
        class="disabled dropdown-item"
        href="#"
        @click.prevent="">
        <i class="glyphicon glyphicon-warning-sign" />
        {{ trans('flow-builder.audio-lib-empty-for-this-org') }}
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import Fuse from 'fuse.js'
import {trim} from 'lodash'
import {computed, ref} from 'vue'
import {trans} from '@/lib/filters/lang'
import {IAudioFileSelection} from '@/lib/types'
import {IAudioFile} from '../interaction-designer/resource-editors'

const props = withDefaults(defineProps<{
  langId?: string,
  audioFiles: IAudioFile[],
}>(), {
  langId: undefined,
})

const emit = defineEmits<{
  select: [selection: IAudioFileSelection],
}>()

const isActive = ref(false)

// querying
const rawQuery = ref('')
const cache: Record<string, IAudioFile[]> = {}
const isEntireLibraryModeEnabled = ref(false)

// pagination
const offset = ref(0)
const limit = 10

const query = computed(() => trim(rawQuery.value))

const isAudioLibraryEmpty = computed(() => isActive.value && props.audioFiles?.length === 0)

const hasNext = computed(() => (search(query.value).length / (offset.value + 1)) > limit)

const hasPrevious = computed(() => offset.value > 0)

function search(query: string): IAudioFile[] {
  if (isEntireLibraryModeEnabled.value) {
    return props.audioFiles ?? []
  }

  if (query.length < 3) {
    return []
  }

  console.debug('flow-builder.ResourceViewer.AudioLibrarySearchField', 'searching', query)

  if (query in cache) {
    console.debug('flow-builder.ResourceViewer.AudioLibrarySearchField', 'cache hit', query)
    return cache[query]
  }

  console.debug('flow-builder.ResourceViewer.AudioLibrarySearchField', 'cache miss', query)

  const keys = ['uri', 'description']
  cache[query] = new Fuse(props.audioFiles, {keys, fieldNormWeight: 1}).search(query).map(result => result.item)
  return cache[query]
}

// TODO: Push pagination into isolated component
function incrementPage(): void {
  if (hasNext.value) {
    offset.value += 1
  }
}

function decrementPage(): void {
  if (hasPrevious.value) {
    offset.value -= 1
  }
}

function resetPagination(): void {
  offset.value = 0
}

function toggleAudioLibrary(): void {
  isEntireLibraryModeEnabled.value = !isEntireLibraryModeEnabled.value
  resetPagination()
}

function select(audio: IAudioFile): void {
  emit('select', {value: audio, langId: props.langId} as IAudioFileSelection)
}

function activate(): void {
  isActive.value = true
}

function deactivate(): void {
  isActive.value = false
}
</script>

<style lang="scss" scoped>
.audio-library-search-field {
  &.dropdown {
    .dropdown-menu {
      display: block;
      min-width: 100%;

      > li.pagers > a {
        clear: none;
        margin-top: 0;
        margin-bottom: 0;
        padding-top: 0.5em;
        padding-bottom: 0.5em;

        &.disabled {
          text-decoration: none;
          background-color: transparent;
          background-image: none;
          filter: progid:DXImageTransform.Microsoft.gradient(enabled = false);
          cursor: not-allowed;
          color: #777777;
        }
      }
    }
  }
}

.close {
  pointer-events: auto;
}
</style>
