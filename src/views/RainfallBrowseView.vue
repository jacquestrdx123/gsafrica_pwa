<template>
  <div class="page">
    <p class="browse__hint">
      Filter and browse rainfall records from the server. Requires a connection.
    </p>

    <form class="card filters" @submit.prevent="apply">
      <label class="field">
        <span class="field__label">Rainfall gauge ID</span>
        <input v-model="gaugeId" type="text" inputmode="numeric" class="field__input" placeholder="e.g. 1">
      </label>
      <div class="row">
        <label class="field">
          <span class="field__label">From</span>
          <input v-model="from" type="date" class="field__input">
        </label>
        <label class="field">
          <span class="field__label">To</span>
          <input v-model="to" type="date" class="field__input">
        </label>
      </div>
      <button type="submit" class="btn btn--primary" :disabled="loading || !isOnline">
        {{ loading ? 'Loading…' : 'Apply filters' }}
      </button>
    </form>

    <p v-if="!isOnline" class="msg msg--offline" role="status">
      You’re offline — open this screen when you have a connection to load records.
    </p>

    <p v-if="isOnline && loadError" class="msg msg--error">{{ loadError }}</p>

    <div v-else-if="isOnline && loading" class="state state--muted">Loading records…</div>

    <div v-else-if="isOnline && rows.length" class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th v-for="col in columns" :key="col">{{ col }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, idx) in rows" :key="idx">
            <td v-for="col in columns" :key="col">{{ cell(row, col) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p v-else-if="isOnline && !loading" class="state state--muted">No rows. Set a gauge ID or widen the date range.</p>
  </div>
</template>

<script>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiRequest, unwrapData, ApiError } from '@/api/client'
import { useConnectivity } from '@/composables/useConnectivity'

function yearStart () {
  const y = new Date().getFullYear()
  return `${y}-01-01`
}

function yearEnd () {
  const y = new Date().getFullYear()
  return `${y}-12-31`
}

export default {
  name: 'RainfallBrowseView',
  setup () {
    const route = useRoute()
    const router = useRouter()
    const { isOnline } = useConnectivity()

    const gaugeId = ref('')
    const from = ref(yearStart())
    const to = ref(yearEnd())
    const rows = ref([])
    const loading = ref(false)
    const loadError = ref('')

    const columns = computed(() => {
      const list = rows.value
      if (!list.length) return []
      const keys = new Set()
      list.forEach((row) => {
        if (row && typeof row === 'object') {
          Object.keys(row).forEach((k) => keys.add(k))
        }
      })
      const order = ['id', 'date', 'rain_mm', 'rainfall_gauge_id', 'created_at', 'updated_at']
      const rest = [...keys].filter((k) => !order.includes(k)).sort()
      return [...order.filter((k) => keys.has(k)), ...rest]
    })

    function cell (row, col) {
      const v = row[col]
      if (v === null || v === undefined) return '—'
      if (typeof v === 'object') return JSON.stringify(v)
      return String(v)
    }

    function syncFromRoute () {
      const q = route.query
      if (typeof q.rainfall_gauge_id === 'string' && q.rainfall_gauge_id) {
        gaugeId.value = q.rainfall_gauge_id
      }
      if (typeof q.from === 'string' && q.from) from.value = q.from
      if (typeof q.to === 'string' && q.to) to.value = q.to
    }

    async function fetchData () {
      if (!isOnline.value) {
        loadError.value = ''
        loading.value = false
        rows.value = []
        return
      }
      loadError.value = ''
      loading.value = true
      rows.value = []
      try {
        const params = new URLSearchParams()
        if (gaugeId.value.trim()) {
          params.set('rainfall_gauge_id', gaugeId.value.trim())
        }
        if (from.value) params.set('from', from.value)
        if (to.value) params.set('to', to.value)
        const qs = params.toString()
        const path = qs ? `/rainfall-data?${qs}` : '/rainfall-data'
        const json = await apiRequest(path)
        rows.value = unwrapData(json)
      } catch (e) {
        rows.value = []
        if (e instanceof ApiError) {
          loadError.value = e.message
        } else {
          loadError.value = 'Could not load rainfall data'
        }
      } finally {
        loading.value = false
      }
    }

    function apply () {
      router.replace({
        name: 'rainfallData',
        query: {
          rainfall_gauge_id: gaugeId.value.trim() || undefined,
          from: from.value || undefined,
          to: to.value || undefined
        }
      })
    }

    watch(
      () => route.query,
      () => {
        syncFromRoute()
        fetchData()
      },
      { deep: true, immediate: true }
    )

    watch(isOnline, (online) => {
      if (online) {
        fetchData()
      }
    })

    return {
      gaugeId,
      from,
      to,
      rows,
      loading,
      loadError,
      columns,
      cell,
      apply,
      isOnline
    }
  }
}
</script>

<style scoped>
.browse__hint {
  margin: 0 0 1rem;
  font-size: 0.85rem;
  color: var(--color-muted);
  line-height: 1.4;
}

.filters {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow);
  margin-bottom: 1rem;
}

.field {
  display: block;
  margin-bottom: 0.85rem;
}

.field__label {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  margin-bottom: 0.35rem;
  color: var(--color-text-muted);
}

.field__input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.95rem;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.btn--primary {
  width: 100%;
  margin-top: 0.25rem;
  padding: 0.65rem 1rem;
  border: none;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.btn--primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.msg--offline {
  padding: 0.75rem 0.85rem;
  border-radius: 8px;
  background: rgba(26, 95, 74, 0.08);
  color: var(--color-text);
  font-size: 0.9rem;
  line-height: 1.45;
  margin-bottom: 1rem;
}

.table-wrap {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.table th,
.table td {
  padding: 0.5rem 0.65rem;
  text-align: left;
  border-bottom: 1px solid var(--color-border);
  vertical-align: top;
}

.table th {
  font-weight: 600;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.msg--error {
  color: #b42318;
}

.state--muted {
  color: var(--color-muted);
}
</style>
