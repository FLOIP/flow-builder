import {computed, ComputedRef} from 'vue'
import {get, isEmpty} from 'lodash'
import {useTreesStore} from '@/store/trees/trees'

const PATH_PARAM_DISCOVERER = /(\/){(.*?)(\?)?}/g
const raiseFor = (p: any) => {
  throw new Error(`InvalidContextError - Missing param: ${p}`)
}

export function interpolateRouteWith(context: any, route?: any) {
  if (!route) {
    return null
  }

  context = context || {}

  const {
    path, params,
  } = route
  const isPathComplete = isEmpty(params)

  if (isPathComplete) {
    return path
  }

  return path.replace(PATH_PARAM_DISCOVERER, (_m: any, prefix = '', captured: string, isOptional: boolean) => {
    const param = captured.trim()
    const absent = !(param in context)

    if (absent && !isOptional) {
      raiseFor(param)
    }

    if (absent && isOptional) {
      return ''
    }

    return `${prefix}${context[param]}`
  })
}

export function routeFrom(routeKey: string, context: any, routes: any) {
  return interpolateRouteWith(context, get(routes, routeKey))
}

/** Replaces the `Routes` class mixin: route lookups against the configured `trees.ui.routes`. */
export function useRoutes(): {routes: ComputedRef<any>, route: (routeKey: string, context?: any) => string | null} {
  const trees = useTreesStore()
  const routes = computed(() => trees.ui.routes)
  return {
    routes,
    route: (routeKey: string, context?: any) => routeFrom(routeKey, context, routes.value),
  }
}
