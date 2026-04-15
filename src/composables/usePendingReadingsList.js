import { ref } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { createFlushQueue } from '@/services/rainfallSync'
import { listPending, deletePending, retryPending } from '@/db/rainfallDb'

export function usePendingReadingsList () {
  const { token } = useAuth()
  const flushQueue = createFlushQueue(() => Boolean(token.value))
  const pendingRows = ref([])
  const syncing = ref(false)

  async function refreshPending () {
    pendingRows.value = await listPending()
  }

  async function removePending (id) {
    await deletePending(id)
    await refreshPending()
  }

  async function retryOne (id) {
    syncing.value = true
    try {
      await retryPending(id)
      await flushQueue()
      await refreshPending()
    } finally {
      syncing.value = false
    }
  }

  function formatPendingLine (row) {
    const p = row.payload
    const mm =
      p.rain_mm != null && p.rain_mm !== ''
        ? `${p.rain_mm} mm`
        : '—'
    return `Gauge ${p.rainfall_gauge_id} · ${p.date} · ${mm}`
  }

  return {
    pendingRows,
    syncing,
    refreshPending,
    removePending,
    retryOne,
    formatPendingLine,
    flushQueue
  }
}
