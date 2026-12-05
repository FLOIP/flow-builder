// vue-router 4 wants a component on every leaf record. These leaves only set meta and params;
// InteractionDesigner reads them and renders no <router-view>.
const RouteMarker = {render: () => null}

// todo: children of /trees base url
export const routes = [
  {
    path: '/',
    component: () => import(/* webpackChunkName:"chunk-builder" */ '@/views/Home.vue'),
  },
  {
    path: '/flows/new',
    component: () => import(/* webpackChunkName:"chunk-builder" */ '@/views/NewFlow.vue'),
  },
  {
    path: '/flows/import',
    component: () => import(/* webpackChunkName:"chunk-builder" */ '@/views/ImportFlow.vue'),
  },
  {
    path: '/flows/:uuid',
    props: (route) => ({uuid: route.params.uuid}),
    component: () => import(/* webpackChunkName:"chunk-builder" */ '@/views/FetchFlow.vue'),
  },
  {
    path: '/flows/:id/:component/:mode',
    name: 'flow-canvas',
    props: (route) => ({
      id: route.params.id,
      mode: route.params.mode,
      mainComponent: route.params.component,
    }),
    component: () => import(/* webpackChunkName:"chunk-builder" */ '@/views/InteractionDesigner.vue'),
    children: [
      {
        path: 'details',
        name: 'flow-details',
        meta: {isFlowEditorShown: true},
        component: RouteMarker,
      },
      {
        path: 'block/:blockId',
        name: 'block-selected',
        props: (route) => ({blockId: route.params.blockId}),
        children: [
          {
            path: 'details',
            name: 'block-selected-details',
            meta: {isBlockEditorShown: true},
            component: RouteMarker,
          },
          {
            path: ':field',
            name: 'block-scroll-to-anchor',
            meta: {isBlockEditorShown: true},
            component: RouteMarker,
          },
        ],
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

export default routes
