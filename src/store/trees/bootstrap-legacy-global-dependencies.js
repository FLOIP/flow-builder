import ImportedLang from 'lang.js'
import ImportedMoment from 'moment'
import ImportedJquery from 'jquery'
import {isEmpty, merge} from 'lodash'
import defaultAppConfig from '../../app.config.json'
import defaultBuilderConfig from '../../builder.config.json'
import defaultMessages from '../../assets/messages.json'

export function bootstrapLegacyGlobalDependencies(appConfig = {}, builderConfig = {}) {
  // initialize configuration sources
  const __APP__ = !isEmpty(appConfig) ? appConfig : defaultAppConfig
  const __CONTEXT__ = !isEmpty(builderConfig) ? builderConfig : defaultBuilderConfig
  const source = appConfig.i18n ? appConfig.i18n : defaultMessages

  // todo: the remaining legacy code still expects the ability to mutate data directly on `app.ui.*` rather than using trees store
  //      for now, we'll need to ensure app.ui === __TREES_UI__ */
  const app = merge(global.app || {}, __CONTEXT__)
  const __TREES_UI__ = app.ui
  const __AUDIO__ = app.audio

  // configure libraries
  const Lang = new ImportedLang()
  Lang.setMessages(source)
  Lang.setLocale(__APP__.locale)
  Lang.defaultLocale = 'en'

  const moment = ImportedMoment
  moment.locale(Lang.getLocale())

  const jQuery = ImportedJquery
  const jQ = ImportedJquery

  // export as globals (overwrites pre-existing)
  const exported = {
    Lang,
    moment,
    // aliasing $ to jQ to avoid jQuery conflict in consumer side
    jQ,
    jQuery,

    __APP__,
    __CONTEXT__,
    __TREES_UI__,
    __AUDIO__,

    app,
  }
  Object.assign(global, exported)

  // The plugin attaches itself to the global jQuery set above, so it is loaded after that assignment.
  import('bootstrap-datetimepicker/src/js/bootstrap-datetimepicker')
    .then(() => {
      jQ.fn.datetimepicker.defaults.locale = Lang.getLocale()
    })
    .catch((error) => console.error('[flow-builder] bootstrap-datetimepicker failed to load', error))

  return exported
}

export default bootstrapLegacyGlobalDependencies
