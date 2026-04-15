import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const LoginView = () => import('@/views/LoginView.vue')
const MainLayout = () => import('@/layouts/MainLayout.vue')
const HomeView = () => import('@/views/HomeView.vue')
const DashboardView = () => import('@/views/DashboardView.vue')
const SiteDetailView = () => import('@/views/SiteDetailView.vue')
const AreasView = () => import('@/views/AreasView.vue')
const GaugesView = () => import('@/views/GaugesView.vue')
const CaptureRainfallView = () => import('@/views/CaptureRainfallView.vue')
const PendingReadingsView = () => import('@/views/PendingReadingsView.vue')
const RainfallBrowseView = () => import('@/views/RainfallBrowseView.vue')

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { guestOnly: true }
    },
    {
      path: '/field',
      redirect: { name: 'captureRainfall' }
    },
    {
      path: '/capture',
      redirect: { name: 'captureRainfall' }
    },
    {
      path: '/',
      component: MainLayout,
      children: [
        {
          path: '',
          name: 'home',
          component: HomeView,
          meta: { requiresAuth: false, title: 'Home' }
        },
        {
          path: 'sites',
          name: 'sites',
          component: DashboardView,
          meta: { requiresAuth: true, title: 'Sites' }
        },
        {
          path: 'sites/:siteId',
          name: 'site',
          component: SiteDetailView,
          props: true,
          meta: { requiresAuth: true, title: 'Site', showBack: true }
        },
        {
          path: 'areas',
          name: 'areas',
          component: AreasView,
          meta: { requiresAuth: true, title: 'Areas' }
        },
        {
          path: 'gauges',
          name: 'gauges',
          component: GaugesView,
          meta: { requiresAuth: true, title: 'Gauges' }
        },
        {
          path: 'capture-rainfall',
          name: 'captureRainfall',
          component: CaptureRainfallView,
          meta: { requiresAuth: false, title: 'Capture Rainfall data' }
        },
        {
          path: 'pending-readings',
          name: 'pendingReadings',
          component: PendingReadingsView,
          meta: {
            requiresAuth: false,
            title: 'Pending readings',
            showBack: true
          }
        },
        {
          path: 'rainfall-data',
          name: 'rainfallData',
          component: RainfallBrowseView,
          meta: { requiresAuth: true, title: 'Rainfall data', showBack: true }
        },
        {
          path: 'rainfall',
          redirect: { name: 'captureRainfall' }
        }
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
})

router.beforeEach((to) => {
  const { isAuthenticated } = useAuth()
  const requiresAuth = to.matched.some(
    (record) => record.meta.requiresAuth === true
  )
  if (requiresAuth && !isAuthenticated.value) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && isAuthenticated.value) {
    return { name: 'home' }
  }
  return true
})

export default router
