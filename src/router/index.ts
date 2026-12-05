import {createRouter, createWebHashHistory, RouteRecordRaw} from 'vue-router'
import {routes as treesRoutes} from '@/router/trees.js'
import {scrollBehavior} from '@/router/helpers'

export const routes: Array<RouteRecordRaw> = [
  // todo: rename trees module + url path to builder + add extensible children as intx-design & resource-viewer
  ...treesRoutes,
]

export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  scrollBehavior,
  routes,
})

export default router
