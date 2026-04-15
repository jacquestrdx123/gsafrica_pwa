import { fetchAllPaginated } from '@/api/client'
import { db, setCatalogMeta } from '@/db/rainfallDb'

/** @type {Promise<{ ok: boolean, error?: string }>|null} */
let syncInFlight = null

/**
 * Map a `/rainfall-gauges` resource to the local catalog row.
 * Supports common Laravel shapes; extend as the API stabilises.
 */
function gaugeRowFromApi (g) {
  if (!g || typeof g !== 'object') return null
  const id = Number(g.id)
  if (!Number.isFinite(id)) return null

  const siteRaw =
    g.site_id ??
    g.siteId ??
    (g.site && typeof g.site === 'object' ? g.site.id : null)
  const areaRaw =
    g.area_id ??
    g.site_area_id ??
    g.siteAreaId ??
    g.areaId ??
    (g.site_area && typeof g.site_area === 'object'
      ? g.site_area.id
      : null) ??
    (g.siteArea && typeof g.siteArea === 'object' ? g.siteArea.id : null)

  const siteId = Number(siteRaw)
  const areaId = Number(areaRaw)

  const name =
    g.name ??
    g.title ??
    g.label ??
    (g.code != null ? String(g.code) : '')
  const label =
    typeof name === 'string' && name.trim()
      ? name.trim()
      : `Gauge #${id}`

  return {
    id,
    siteId: Number.isFinite(siteId) ? siteId : 0,
    areaId: Number.isFinite(areaId) ? areaId : 0,
    label
  }
}

function siteRowFromApi (s) {
  const id = Number(s.id)
  const name = s.name || s.title || `Site #${id}`
  return { id, name }
}

function areaRowFromApi (a, siteId) {
  const id = Number(a.id)
  const name = a.name || a.title || `Area #${id}`
  return { id, siteId, name }
}

/**
 * @param {() => boolean} isAuthenticated
 */
export function createSyncCatalog (isAuthenticated) {
  /**
   * @returns {Promise<{ ok: boolean, error?: string }>}
   */
  return async function syncCatalog () {
    if (syncInFlight) {
      return syncInFlight
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, error: 'Offline' }
    }
    if (!isAuthenticated()) {
      return { ok: false, error: 'Not signed in' }
    }

    syncInFlight = (async () => {
      try {
        const [siteList, gaugeList] = await Promise.all([
          fetchAllPaginated('/sites'),
          fetchAllPaginated('/rainfall-gauges')
        ])

        /** @type {{ id: number, name: string }[]} */
        const siteRows = []
        /** @type {{ id: number, siteId: number, name: string }[]} */
        const areaRows = []
        /** @type {{ id: number, siteId: number, areaId: number, label: string }[]} */
        const gaugeRows = []

        for (const s of siteList) {
          if (!s || typeof s !== 'object') continue
          siteRows.push(siteRowFromApi(s))
        }

        for (const site of siteRows) {
          const areas = await fetchAllPaginated(
            `/site-areas?site_id=${encodeURIComponent(String(site.id))}`
          )
          for (const a of areas) {
            if (!a || typeof a !== 'object') continue
            areaRows.push(areaRowFromApi(a, site.id))
          }
        }

        /** @type {Map<number, { id: number, siteId: number, areaId: number, label: string }>} */
        const gaugeById = new Map()
        for (const raw of gaugeList) {
          const row = gaugeRowFromApi(raw)
          if (row) gaugeById.set(row.id, row)
        }
        gaugeRows.push(...gaugeById.values())

        await db.transaction(
          'rw',
          db.catalog_sites,
          db.catalog_areas,
          db.catalog_gauges,
          db.catalog_meta,
          async () => {
            await db.catalog_sites.clear()
            await db.catalog_areas.clear()
            await db.catalog_gauges.clear()
            await db.catalog_meta.clear()
            if (siteRows.length) await db.catalog_sites.bulkPut(siteRows)
            if (areaRows.length) await db.catalog_areas.bulkPut(areaRows)
            if (gaugeRows.length) await db.catalog_gauges.bulkPut(gaugeRows)
            await setCatalogMeta({
              lastSyncedAt: Date.now(),
              syncError: undefined
            })
          }
        )

        return { ok: true }
      } catch (e) {
        const msg =
          e && typeof e === 'object' && 'message' in e
            ? String(e.message)
            : 'Catalog sync failed'
        await setCatalogMeta({ syncError: msg })
        return { ok: false, error: msg }
      }
    })()

    try {
      return await syncInFlight
    } finally {
      syncInFlight = null
    }
  }
}
