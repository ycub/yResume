import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: () => import('~/pages/index.vue') },
    { path: '/edit/:id', component: () => import('~/pages/edit/[id].vue') },
  ],
})

export default router
