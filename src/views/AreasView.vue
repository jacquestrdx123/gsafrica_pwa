<template>
  <div class="page">
    <p v-if="cacheHint" class="cache-banner" role="status">
      {{ cacheHint }}
    </p>

    <div v-if="loading && !areas.length" class="state state--muted">Loading areas…</div>
    <p v-else-if="loadError" class="msg msg--error">{{ loadError }}</p>

    <ul v-else class="list">
      <li v-for="area in areas" :key="area.id">
        <div class="list__row">
          <div class="list__main">
            <span class="list__title">{{ area.name }}</span>
            <span class="list__meta">{{ area.siteName }}</span>
          </div>
        </div>
      </li>
    </ul>

    <p v-if="!loading && !loadError && areas.length === 0" class="state state--muted">
      No areas in your saved data yet. Connect to the internet to sync sites and areas.
    </p>
  </div>
</template>

<script>
import { ref, computed, onMounted, watch } from 'vue'
import { useConnectivity } from '@/composables/useConnectivity'
import { useAuth } from '@/composables/useAuth'
import { createSyncCatalog } from '@/services/catalogSync'
import {
  listCatalogAreas,
  listCatalogSites,
  getCatalogMeta
} from '@/db/rainfallDb'

export default {
  name: 'AreasView',
  setup () {
    const { isOnline } = useConnectivity()
    const { token } = useAuth()
    const syncCatalog = createSyncCatalog(() => Boolean(token.value))

    const areas = ref([])
    const loading = ref(true)
    const loadError = ref('')

    const cacheHint = computed(() => {
      if (!isOnline.value) {
        return 'Showing saved data from this device. Connect to refresh.'
      }
      return ''
    })

    async function loadFromCache () {
      const siteRows = await listCatalogSites()
      const siteNames = new Map(siteRows.map((s) => [s.id, s.name]))
      const raw = await listCatalogAreas()
      areas.value = raw.map((a) => ({
        id: a.id,
        name: a.name,
        siteName: siteNames.get(a.siteId) || `Site #${a.siteId}`
      }))
    }

    async function load () {
      loadError.value = ''
      loading.value = true
      try {
        await loadFromCache()
        if (isOnline.value) {
          const r = await syncCatalog()
          if (!r.ok && r.error && r.error !== 'Offline') {
            loadError.value = r.error
          }
          await loadFromCache()
        } else {
          const meta = await getCatalogMeta()
          if (!areas.value.length && meta?.syncError) {
            loadError.value = meta.syncError
          }
        }
      } catch (e) {
        loadError.value =
          e instanceof Error ? e.message : 'Could not load areas'
      } finally {
        loading.value = false
      }
    }

    onMounted(load)

    watch(isOnline, (online) => {
      if (online) {
        load()
      }
    })

    return {
      areas,
      loading,
      loadError,
      cacheHint
    }
  }
}
</script>

<style scoped>
.cache-banner {
  margin: 0 0 1rem;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  background: rgba(26, 95, 74, 0.08);
  color: var(--color-text);
  font-size: 0.85rem;
  line-height: 1.4;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.list__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.1rem;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  margin-bottom: 0.65rem;
}

.list__main {
  min-width: 0;
}

.list__title {
  display: block;
  font-weight: 600;
}

.list__meta {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.82rem;
  color: var(--color-muted);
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
