import { createRouter, createWebHashHistory } from 'vue-router'
import CustomizerView from '@/views/CustomizerView.vue'

const CalculatorView = () => import('@/views/CalculatorView.vue')
const HeliaCalculatorView = () => import('@/views/HeliaCalculatorView.vue')
const BloodletterCalculatorView = () => import('@/views/BloodletterCalculatorView.vue')
const ArmorPenStudyView = () => import('@/views/ArmorPenStudyView.vue')
const AdcFirstItemStudyView = () => import('@/views/AdcFirstItemStudyView.vue')
const SeraphineStudyView = () => import('@/views/SeraphineStudyView.vue')

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'workshop',
      component: CustomizerView,
      meta: { title: 'Draft & Workshop | LoL Simulator' },
    },
    {
      path: '/workbench',
      redirect: '/',
    },
    {
      path: '/calculator',
      name: 'calculator',
      component: CalculatorView,
      meta: { title: 'Damage Calculator | LoL Simulator' },
    },
    {
      path: '/helia',
      name: 'helia',
      component: HeliaCalculatorView,
      meta: { title: 'Echoes of Helia Lab | LoL Simulator' },
    },
    {
      path: '/bloodletter',
      name: 'bloodletter',
      component: BloodletterCalculatorView,
      meta: { title: "Bloodletter's Curse Lab | LoL Simulator" },
    },
    {
      path: '/armor-pen',
      name: 'armor-pen',
      component: ArmorPenStudyView,
      meta: { title: 'Armor Pen Study | LoL Simulator' },
    },
    {
      path: '/adc-first-item',
      name: 'adc-first-item',
      component: AdcFirstItemStudyView,
      meta: { title: 'Kraken & BotRK Study | LoL Simulator' },
    },
    {
      path: '/seraphine',
      name: 'seraphine',
      component: SeraphineStudyView,
      meta: { title: 'Seraphine Lab | LoL Simulator' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.afterEach((to) => {
  if (typeof document !== 'undefined' && typeof to.meta['title'] === 'string') {
    document.title = to.meta['title']
  }
})

export { router }
