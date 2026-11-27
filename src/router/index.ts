import { createRouter, createWebHashHistory } from 'vue-router'
import CustomizerView from '../views/CustomizerView.vue'
import CalculatorView from '../views/CalculatorView.vue'
import HeliaCalculatorView from '../views/HeliaCalculatorView.vue'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'workshop',
      component: CustomizerView,
    },
    {
      path: '/workbench',
      redirect: '/',
    },
    {
      path: '/calculator',
      name: 'calculator',
      component: CalculatorView,
    },
    {
      path: '/helia',
      name: 'helia',
      component: HeliaCalculatorView,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

export default router
