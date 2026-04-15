<template>
  <div class="page">
    <h2 class="page-heading">{{ title }}</h2>

    <div v-if="fromCache" class="banner banner--info" role="status">
      Showing saved data from this device. Connect for full details.
    </div>

    <div v-if="loading" class="state state--muted">Loading…</div>
    <p v-else-if="error" class="msg msg--error">{{ error }}</p>

    <template v-else>
      <section v-if="site && siteRows.length" class="card">
        <h2 class="card__h">Site details</h2>
        <dl class="kv">
          <template v-for="row in siteRows" :key="row.key">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.display }}</dd>
          </template>
        </dl>
      </section>

      <section class="card">
        <div class="card__head">
          <h2 class="card__h">Site areas</h2>
        </div>
        <ul v-if="areas.length" class="sublist">
          <li v-for="area in areas" :key="area.id" class="sublist__item">
            <div class="sublist__main">
              <span class="sublist__title">{{ areaLabel(area) }}</span>
            </div>
            <router-link
              v-if="gaugeId(area)"
              class="btn btn--small btn--ghost"
              :to="rainfallLink(gaugeId(area))"
            >
              Rainfall
            </router-link>
          </li>
        </ul>
        <p v-else class="state state--muted">No site areas for this site.</p>
      </section>

      <div class="footer-actions">
        <router-link class="btn btn--secondary" :to="{ name: 'rainfallData' }">
          Browse rainfall data
        </router-link>
        <router-link class="btn btn--secondary btn--secondary--mt" :to="{ name: 'captureRainfall' }">
          Capture Rainfall data
        </router-link>
      </div>
    </template>
  </div>
</template>

<script>
import { ref, computed, watch } from 'vue'
import { apiRequest, unwrapData, ApiError } from '@/api/client'
import { useConnectivity } from '@/composables/useConnectivity'
import {
  getCatalogSite,
  listCatalogAreasForSite,
  listCatalogGaugesForArea
} from '@/db/rainfallDb'

export default {
  name: 'SiteDetailView',
  props: {
    siteId: {
      type: String,
      required: true
    }
  },
  setup (props) {
    const { isOnline } = useConnectivity()

    const site = ref(null)
    const areas = ref([])
    const loading = ref(true)
    const error = ref('')
    const fromCache = ref(false)

    const title = computed(() => {
      const s = site.value
      if (!s) return 'Site'
      return s.name || s.title || 'Site'
    })

    function snakeToCamel (str) {
      return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
    }

    /** API key → Title Case label, e.g. name → Name, site_name → Site Name */
    function labelFromKey (key) {
      const camel = snakeToCamel(key)
      const spaced = camel.replace(/([A-Z])/g, ' $1').trim()
      const words = spaced.split(/\s+/).filter(Boolean)
      return words
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    }

    /** Prefer nested name/title for relationship objects; avoid raw JSON when possible */
    function formatValue (v) {
      if (v === null || v === undefined) return '—'
      if (typeof v !== 'object') return String(v)
      if (Array.isArray(v)) {
        if (!v.length) return '—'
        return v.map((item) => formatValue(item)).join(', ')
      }
      if (v.name != null) return String(v.name)
      if (v.title != null) return String(v.title)
      return JSON.stringify(v)
    }

    const siteRows = computed(() => {
      const s = site.value
      if (!s || typeof s !== 'object') return []
      const skip = new Set(['created_at', 'updated_at', 'id'])
      return Object.keys(s)
        .filter((k) => {
          if (skip.has(k)) return false
          if (/_id$/i.test(k)) return false
          return true
        })
        .map((key) => ({
          key,
          label: labelFromKey(key),
          display: formatValue(s[key])
        }))
    })

    function areaLabel (area) {
      return area.name || area.title || 'Area'
    }

    function gaugeId (area) {
      const g =
        area.rainfall_gauge_id ??
        area.rainfall_gauge?.id ??
        (Array.isArray(area.rainfall_gauges) && area.rainfall_gauges[0]?.id)
      return g != null ? String(g) : ''
    }

    function rainfallLink (gauge) {
      return {
        name: 'rainfallData',
        query: { rainfall_gauge_id: gauge }
      }
    }

    async function loadFromCache () {
      const sid = Number(props.siteId)
      if (!Number.isFinite(sid)) return false
      const row = await getCatalogSite(sid)
      if (!row) return false
      site.value = { id: row.id, name: row.name, title: row.name }
      const areaRows = await listCatalogAreasForSite(sid)
      const out = []
      for (const a of areaRows) {
        const gauges = await listCatalogGaugesForArea(a.id)
        const first = gauges[0]
        out.push({
          id: a.id,
          name: a.name,
          title: a.name,
          rainfall_gauge_id: first?.id,
          rainfall_gauge: first ? { id: first.id } : null
        })
      }
      areas.value = out
      fromCache.value = true
      error.value = ''
      return true
    }

    async function load () {
      loading.value = true
      error.value = ''
      site.value = null
      areas.value = []
      fromCache.value = false
      try {
        if (!isOnline.value) {
          const ok = await loadFromCache()
          if (!ok) {
            error.value = 'Could not load site (offline and no saved data)'
          }
          return
        }
        const s = await apiRequest(`/sites/${props.siteId}`)
        site.value = s && s.data !== undefined ? s.data : s
        const list = await apiRequest(`/site-areas?site_id=${encodeURIComponent(props.siteId)}`)
        areas.value = unwrapData(list)
      } catch (e) {
        site.value = null
        areas.value = []
        const ok = await loadFromCache()
        if (!ok) {
          if (e instanceof ApiError) {
            error.value = e.message
          } else {
            error.value = 'Could not load site'
          }
        }
      } finally {
        loading.value = false
      }
    }

    watch(() => props.siteId, load, { immediate: true })

    return {
      site,
      areas,
      loading,
      error,
      title,
      siteRows,
      formatValue,
      areaLabel,
      gaugeId,
      rainfallLink,
      fromCache
    }
  }
}
</script>

<style scoped>
.page-heading {
  margin: 0 0 1rem;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
  letter-spacing: -0.02em;
}

.banner {
  margin: 0;
}

.banner--info {
  background: rgba(26, 95, 74, 0.1);
  color: var(--color-primary-dark);
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  font-size: 0.85rem;
  margin-bottom: 1rem;
}

.card {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow);
  margin-bottom: 1rem;
}

.card__h {
  margin: 0 0 0.75rem;
  font-size: 1rem;
  font-weight: 600;
}

.card__head {
  margin-bottom: 0.5rem;
}

.kv {
  display: grid;
  grid-template-columns: minmax(0, 38%) 1fr;
  gap: 0.35rem 0.75rem;
  font-size: 0.9rem;
  margin: 0;
}

.kv dt {
  color: var(--color-text-muted);
  font-weight: 500;
}

.kv dd {
  margin: 0;
  word-break: break-word;
}

.sublist {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sublist__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 0;
  border-top: 1px solid var(--color-border);
}

.sublist__item:first-child {
  border-top: none;
  padding-top: 0;
}

.sublist__main {
  min-width: 0;
}

.sublist__title {
  font-weight: 500;
}

.footer-actions {
  margin-top: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.btn--secondary--mt {
  margin-top: 0;
}

.btn--small {
  padding: 0.4rem 0.65rem;
  font-size: 0.85rem;
  white-space: nowrap;
}

.btn--secondary {
  display: inline-block;
  text-align: center;
  width: 100%;
  box-sizing: border-box;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-primary);
  border: 1px solid var(--color-primary);
  text-decoration: none;
  font-weight: 600;
}

.msg--error {
  color: #b42318;
}
</style>
