import Dexie from 'dexie'

export const STATUS = {
  PENDING: 'pending',
  SYNCING: 'syncing',
  FAILED: 'failed'
}

/** @typedef {{ rainfall_gauge_id: number, date: string, rain_mm?: number|null, rain_mm_average?: number|null, rain_mm_max?: number|null, rain_mm_min?: number|null }} RainfallPayload */

/**
 * @typedef {object} PendingReading
 * @property {string} id
 * @property {RainfallPayload} payload
 * @property {'pending'|'syncing'|'failed'} status
 * @property {string} [lastError]
 * @property {number} createdAt
 * @property {number} updatedAt
 */

/**
 * @typedef {object} CatalogSiteRow
 * @property {number} id
 * @property {string} name
 */

/**
 * @typedef {object} CatalogAreaRow
 * @property {number} id
 * @property {number} siteId
 * @property {string} name
 */

/**
 * @typedef {object} CatalogGaugeRow
 * @property {number} id
 * @property {number} siteId
 * @property {number} areaId
 * @property {string} label
 */

/**
 * @typedef {object} CatalogMetaRow
 * @property {string} key
 * @property {number} [lastSyncedAt]
 * @property {string} [syncError]
 */

class RainfallDb extends Dexie {
  /** @type {import('dexie').Table<PendingReading, string>} */
  pending_readings

  /** @type {import('dexie').Table<CatalogSiteRow, number>} */
  catalog_sites

  /** @type {import('dexie').Table<CatalogAreaRow, number>} */
  catalog_areas

  /** @type {import('dexie').Table<CatalogGaugeRow, number>} */
  catalog_gauges

  /** @type {import('dexie').Table<CatalogMetaRow, string>} */
  catalog_meta

  constructor () {
    super('gsafrica_rainfall')
    this.version(1).stores({
      pending_readings: 'id, status, createdAt'
    })
    this.version(2).stores({
      pending_readings: 'id, status, createdAt',
      catalog_sites: 'id, name',
      catalog_areas: 'id, siteId, name',
      catalog_gauges: 'id, siteId, areaId, label',
      catalog_meta: 'key'
    })
  }
}

export const db = new RainfallDb()

export function newId () {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `pr_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
}

/**
 * @param {RainfallPayload} payload
 * @returns {Promise<string>} local id
 */
export async function addPending (payload) {
  const now = Date.now()
  const id = newId()
  await db.pending_readings.add({
    id,
    payload,
    status: STATUS.PENDING,
    createdAt: now,
    updatedAt: now
  })
  return id
}

/** @returns {Promise<PendingReading[]>} */
export async function listPending () {
  return db.pending_readings.orderBy('createdAt').toArray()
}

/** @param {string} id */
export async function deletePending (id) {
  await db.pending_readings.delete(id)
}

/**
 * @param {string} id
 * @param {'pending'|'syncing'|'failed'} status
 * @param {string} [lastError]
 */
export async function updateStatus (id, status, lastError) {
  const patch = {
    status,
    updatedAt: Date.now()
  }
  if (lastError !== undefined) {
    patch.lastError = lastError
  }
  await db.pending_readings.update(id, patch)
}

/**
 * @param {string} id
 * @param {RainfallPayload} payload
 */
export async function updatePayload (id, payload) {
  const row = await db.pending_readings.get(id)
  if (!row) return
  await db.pending_readings.put({
    ...row,
    payload,
    status: STATUS.PENDING,
    lastError: undefined,
    updatedAt: Date.now()
  })
}

/** Mark a failed row for another sync attempt */
export async function retryPending (id) {
  const row = await db.pending_readings.get(id)
  if (!row) return
  await db.pending_readings.put({
    ...row,
    status: STATUS.PENDING,
    lastError: undefined,
    updatedAt: Date.now()
  })
}

const META_KEY = 'sync'

/** Clear cached sites, areas, gauges (not pending rainfall readings). */
export async function clearCatalog () {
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
    }
  )
}

/**
 * @param {{ lastSyncedAt?: number, syncError?: string }} patch
 */
export async function setCatalogMeta (patch) {
  const prev = (await db.catalog_meta.get(META_KEY)) || { key: META_KEY }
  await db.catalog_meta.put({
    ...prev,
    key: META_KEY,
    ...patch
  })
}

/** @returns {Promise<CatalogMetaRow|null>} */
export async function getCatalogMeta () {
  return db.catalog_meta.get(META_KEY)
}

/** @returns {Promise<CatalogSiteRow[]>} */
export async function listCatalogSites () {
  const rows = await db.catalog_sites.toArray()
  rows.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )
  return rows
}

/** @returns {Promise<CatalogAreaRow[]>} */
export async function listCatalogAreas () {
  const rows = await db.catalog_areas.toArray()
  rows.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )
  return rows
}

/** @returns {Promise<CatalogGaugeRow[]>} */
export async function listCatalogGauges () {
  const rows = await db.catalog_gauges.toArray()
  rows.sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })
  )
  return rows
}

/** @param {number} siteId */
export async function listCatalogAreasForSite (siteId) {
  const rows = await db.catalog_areas
    .where('siteId')
    .equals(siteId)
    .toArray()
  rows.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )
  return rows
}

/** @param {number} areaId */
export async function listCatalogGaugesForArea (areaId) {
  const rows = await db.catalog_gauges
    .where('areaId')
    .equals(areaId)
    .toArray()
  rows.sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })
  )
  return rows
}

/** @param {number} siteId */
export async function getCatalogSite (siteId) {
  return db.catalog_sites.get(siteId)
}

/** @param {number} areaId */
export async function getCatalogArea (areaId) {
  return db.catalog_areas.get(areaId)
}

/** @param {number} gaugeId */
export async function getCatalogGauge (gaugeId) {
  return db.catalog_gauges.get(gaugeId)
}
