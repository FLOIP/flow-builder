import axios, {CancelToken} from 'axios'
import lodash from 'lodash'
import qs from 'qs'
import {defineStore} from 'pinia'
import {legacyContext} from '@/store/legacy-context'
import {toPiniaActions} from '@/store/pinia-actions'

// todo: are these values odd?

export const Statuses = {
  PENDING: -1,
  UNINITIALIZED: 0,
  SUCCESS: 1,
  FAILURE: 2,
}

export const FlightStatusToNameMap = {
  [Statuses.PENDING]: 'pending',
  [Statuses.UNINITIALIZED]: 'uninitialized',
  [Statuses.SUCCESS]: 'success',
  [Statuses.FAILURE]: 'failure',
}

const legacyModule = {
  state() {
    return {flights: {}}
  },

  mutations: {
    create({key, promise, cancellation}) {
      const {flights} = this.$state
      flights[key] = {
        status: Statuses.PENDING,
        progress: 0,
        error: null,
        promise,
        cancel: cancellation,
      }
    },

    cancel({key}) {
      const {flights} = this.$state
      lodash.invoke(flights, `${key}.cancel`)
    },
  },

  actions: {
    async create({key, promise, cancellation}) {
      const {commit, dispatch, state: {flights}} = legacyContext(this, {namespaced: true})
      // todo: figure out queuing + streaming
      // todo: convert to .push() + flights.invoke('cancel')

      const previousFlight = flights[key]
      if (previousFlight && cancellation) {
        previousFlight.cancel()
      }

      commit('create', {key, promise, cancellation})
      const flight = flights[key]
      flight.id = `flight-${lodash.uniqueId()}`

      try {
        const response = await promise
        Object.assign(flight, {status: Statuses.SUCCESS, progress: 100})

        // surface response to next promises

        return response
        // failed request
      } catch (e) {
        flight.error = e
        flight.status = Statuses.FAILURE
        return null
      }
    },

    createCancellableXhr(config) {
      const {commit, dispatch, state} = legacyContext(this, {namespaced: true})
      const
        {key} = config
      const {token, cancel: cancellation} = CancelToken.source()
      const promise = axios.request({
        paramsSerializer: (p) => qs.stringify(p, {arrayFormat: 'bracket'}),
        cancelToken: token,
        // todo: migrate file upload to use this flights api
        onUploadProgress: null,
        onDownloadProgress: null,
        headers: {'X-Requested-With': 'XMLHttpRequest'},
        ...config,
      })

      return dispatch('create', {key, promise, cancellation})
    },

    resetStatus({key}) {
      const {commit, dispatch, state: {flights}} = legacyContext(this, {namespaced: true})
      if (!flights[key]) {
        return
      }
      flights[key].status = Statuses.UNINITIALIZED
      commit('cancel', {key})

      // should rather be a m reset mutation to reset other values as well as cancel()
      // eg. (value, error, progress, status, cancel-token), the whole shebang!
    },

    cancelAll() {
      const {commit, dispatch, state: {flights}} = legacyContext(this, {namespaced: true})
      for (const key of Object.keys(flights)) {
        commit('cancel', {key})
      }
    },
  },
  getters: {
    hasPendingFlight(state) {
      return Object.values(state.flights)
        .find((f) => f.status === Statuses.PENDING)
    },
  },
}

export const useFlightsStore = defineStore('flights', {
  state: legacyModule.state,
  getters: legacyModule.getters,
  actions: toPiniaActions(legacyModule.mutations, legacyModule.actions),
})

export default useFlightsStore
