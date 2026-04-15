import { apiRequest, ApiError } from '@/api/client'
import {
  listPending,
  deletePending,
  updateStatus,
  STATUS
} from '@/db/rainfallDb'

let flushing = false

/**
 * @param {() => boolean} isAuthenticated
 */
export function createFlushQueue (isAuthenticated) {
  return async function flushQueue () {
    if (flushing) return { synced: 0, failed: 0 }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { synced: 0, failed: 0 }
    }
    if (!isAuthenticated()) {
      return { synced: 0, failed: 0 }
    }

    flushing = true
    let synced = 0
    let failed = 0
    try {
      const rows = await listPending()
      for (const row of rows) {
        if (row.status === STATUS.SYNCING) {
          await updateStatus(row.id, STATUS.PENDING)
        }
      }

      const pending = (await listPending()).filter(
        (r) => r.status === STATUS.PENDING || r.status === STATUS.FAILED
      )

      for (const row of pending) {
        await updateStatus(row.id, STATUS.SYNCING)
        try {
          await apiRequest('/rainfall-data', {
            method: 'POST',
            body: row.payload
          })
          await deletePending(row.id)
          synced += 1
        } catch (e) {
          failed += 1
          const msg =
            e instanceof ApiError
              ? e.message
              : e instanceof Error
                ? e.message
                : 'Sync failed'
          await updateStatus(row.id, STATUS.FAILED, msg)
        }
      }
    } finally {
      flushing = false
    }
    return { synced, failed }
  }
}
