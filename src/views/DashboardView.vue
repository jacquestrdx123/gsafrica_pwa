<template>
  <div class="page">
    <div v-if="adminBanner" class="banner" role="status">
      {{ adminBanner }}
    </div>

    <div v-if="fromCache" class="banner banner--info" role="status">
      Showing saved locations from this device. Connect to refresh the list.
    </div>

    <div v-if="loading" class="state state--muted">Loading sites…</div>
    <p v-else-if="loadError" class="msg msg--error">{{ loadError }}</p>

    <ul v-else class="list">
      <li v-for="site in sites" :key="site.id">
        <router-link class="list__link" :to="{ name: 'site', params: { siteId: String(site.id) } }">
          <span class="list__title">{{ siteLabel(site) }}</span>
          <span class="list__chev" aria-hidden="true">›</span>
        </router-link>
      </li>
    </ul>

    <p v-if="!loading && !loadError && sites.length === 0" class="state state--muted">
      No sites returned for this account.
    </p>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { useConnectivity } from '@/composables/useConnectivity'
import { apiRequest, unwrapData, ApiError } from '@/api/client'
import { listCatalogSites } from '@/db/rainfallDb'

export default {
  name: 'DashboardView',
  setup () {
    const { isCustomerUser } = useAuth()
    const { isOnline } = useConnectivity()

    const sites = ref([])
    const loading = ref(true)
    const loadError = ref('')
    const fromCache = ref(false)

    const adminBanner = computed(() => {
      if (isCustomerUser.value) return ''
      return 'You are signed in as an admin user. Customer accounts only see their own sites.'
    })

    function siteLabel (site) {
      return site.name || site.title || `Site #${site.id}`
    }

    async function loadSitesFromCache () {
      const rows = await listCatalogSites()
      if (!rows.length) return false
      sites.value = rows.map((r) => ({
        id: r.id,
        name: r.name,
        title: r.name
      }))
      fromCache.value = true
      return true
    }

    async function load () {
      loadError.value = ''
      loading.value = true
      fromCache.value = false
      try {
        if (!isOnline.value) {
          const ok = await loadSitesFromCache()
          if (!ok) {
            loadError.value = 'Could not load sites (offline and no saved locations)'
          }
          return
        }
        const json = await apiRequest('/sites')
        sites.value = unwrapData(json)
      } catch (e) {
        sites.value = []
        const cached = await loadSitesFromCache()
        if (!cached) {
          if (e instanceof ApiError) {
            loadError.value = e.message
          } else {
            loadError.value = 'Could not load sites'
          }
        }
      } finally {
        loading.value = false
      }
    }

    onMounted(load)

    return {
      sites,
      loading,
      loadError,
      adminBanner,
      siteLabel,
      fromCache
    }
  }
}
</script>

<style scoped>
.banner {
  background: rgba(180, 35, 24, 0.08);
  color: #7a271a;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  font-size: 0.85rem;
  margin-bottom: 1rem;
}

.banner--info {
  background: rgba(26, 95, 74, 0.1);
  color: var(--color-primary-dark);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.list__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.1rem;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  text-decoration: none;
  color: inherit;
  margin-bottom: 0.65rem;
}

.list__link:active {
  opacity: 0.92;
}

.list__title {
  font-weight: 600;
}

.list__chev {
  color: var(--color-muted);
  font-size: 1.25rem;
  line-height: 1;
}

.state {
  padding: 1rem 0;
}

.state--muted {
  color: var(--color-muted);
}

.msg--error {
  color: #b42318;
}
</style>
