import {createApp} from 'vue'
import {createPinia} from 'pinia'

// allow us to assign new properties to window, eg: window.store = store
// useful cypress setup
declare global {
  interface Window {
    Cypress: any
    app: any
    store: any
  }
}

/**
 * This import modifies the jquery that should already be on the page globally at global.$
 * e.g. adding $().modal() and other jquery plugins
 */
import 'bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'vue-multiselect/dist/vue-multiselect.css'
import 'scss/main.scss'

import Toast, {POSITION, PluginOptions, useToast} from 'vue-toastification'
import 'vue-toastification/dist/index.css'
import {createFlowBuilder} from './plugin'
import {createStoreCompat} from './store/compat'
import router from './router'
import App from './App.vue'

/**
 * For more details about:
 * - available options, see https://vue-toastification.maronato.dev/
 * - Dismiss toasts programmatically OR update toasts' content, see https://www.npmjs.com/package/vue-toastification
 */
const VUE_TOAST_GENERAL_OPTIONS: PluginOptions = {
  position: POSITION.TOP_RIGHT,
  draggable: true,
  draggablePercent: 0.6,
  closeOnClick: false,
  timeout: false,
}

function main(): void {
  const app = createApp(App)
  app.use(createPinia())
  app.use(Toast, VUE_TOAST_GENERAL_OPTIONS)
  // Outside setup, useToast() reaches the plugin's toast container through the global event bus
  app.use(createFlowBuilder({notifier: useToast()}))
  app.use(router)
  app.mount('#app')

  if (window?.Cypress !== undefined) {
    console.debug('Cypress detected, exposing app on window')
    // This will allow us to test the stores in Cypress
    window.store = createStoreCompat()
  } else {
    console.debug('Cypress not detected, app not exposed on window')
  }
}

main()
