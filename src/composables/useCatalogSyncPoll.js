import { watch, onUnmounted } from 'vue'

/**
 * Background refresh of the local catalog (`/sites`, `/site-areas`, `/rainfall-gauges`).
 * In DevTools Network, look for those paths (paginated with `?page=`).
 *
 * @param {import('vue').Ref<boolean>} isOnline
 * @param {() => Promise<{ ok: boolean, error?: string }>} syncCatalog
 */
export function useCatalogSyncPoll (isOnline, syncCatalog) {
  const POLL_MS =
    Number(process.env.VUE_APP_CATALOG_SYNC_INTERVAL_MS) > 0
      ? Number(process.env.VUE_APP_CATALOG_SYNC_INTERVAL_MS)
      : process.env.NODE_ENV === 'development'
        ? 120_000
        : 300_000

  let timerId = null

  function stop () {
    if (timerId != null) {
      clearInterval(timerId)
      timerId = null
    }
  }

  function start () {
    stop()
    timerId = setInterval(() => {
      syncCatalog().catch(() => {})
    }, POLL_MS)
  }

  watch(
    isOnline,
    (online) => {
      if (online) start()
      else stop()
    },
    { immediate: true }
  )

  onUnmounted(stop)
}
