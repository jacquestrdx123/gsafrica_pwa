<template>
  <div class="page">
    <p class="capture__intro">
      Readings are saved on this device first, then synced to the server when you’re online.
    </p>
    <p v-if="!isSignedIn" class="capture__intro capture__intro--guest">
      You’re not signed in. Readings stay on this device until you sign in; they upload once you’re online with an account.
    </p>

    <section class="card capture">
      <h2 class="card__h">
        Add reading
      </h2>
      <form class="capture__form" @submit.prevent="submitCapture">
        <label class="field">
          <span class="field__label">Rainfall gauge</span>
          <select
            v-model="capGaugeId"
            class="field__input field__select"
            required
            :disabled="gaugesLoading || !gauges.length"
          >
            <option value="" disabled>
              {{ gaugesLoading ? 'Loading gauges…' : 'Select a gauge…' }}
            </option>
            <option
              v-for="g in gauges"
              :key="g.id"
              :value="String(g.id)"
            >
              #{{ g.id }} — {{ g.label }}
            </option>
          </select>
          <p v-if="routeGaugeMissing" class="field__hint field__hint--warn">
            {{ routeGaugeMissing }}
          </p>
          <p v-else-if="!gaugesLoading && !gauges.length" class="field__hint">
            No gauges on this device yet. Sign in once while online and open Gauges to sync your catalog.
          </p>
        </label>
        <label class="field">
          <span class="field__label">Date</span>
          <input
            v-model="capDate"
            type="date"
            class="field__input"
            required
          >
        </label>
        <label class="field">
          <span class="field__label">Rain (mm)</span>
          <input
            v-model="capRainMm"
            type="text"
            inputmode="decimal"
            class="field__input"
            placeholder="e.g. 12.5"
          >
        </label>
        <details class="capture__more">
          <summary>Optional stats (mm)</summary>
          <div class="row row--3">
            <label class="field">
              <span class="field__label">Average</span>
              <input v-model="capAvg" type="text" inputmode="decimal" class="field__input">
            </label>
            <label class="field">
              <span class="field__label">Max</span>
              <input v-model="capMax" type="text" inputmode="decimal" class="field__input">
            </label>
            <label class="field">
              <span class="field__label">Min</span>
              <input v-model="capMin" type="text" inputmode="decimal" class="field__input">
            </label>
          </div>
        </details>
        <p v-if="captureMsg" class="msg msg--ok">
          {{ captureMsg }}
        </p>
        <p v-if="captureError" class="msg msg--error">
          {{ captureError }}
        </p>
        <button
          type="submit"
          class="btn btn--primary"
          :disabled="captureSubmitting || gaugesLoading || !gauges.length"
        >
          {{ captureSubmitting ? 'Saving…' : 'Save reading' }}
        </button>
      </form>
    </section>

    <section v-if="pendingRows.length" class="card pending pending--compact">
      <p class="pending__compact">
        {{ pendingRows.length }}
        {{ pendingRows.length === 1 ? 'reading' : 'readings' }} waiting to sync.
        <router-link
          class="pending__all-link"
          :to="{ name: 'pendingReadings' }"
        >
          View all pending
        </router-link>
      </p>
    </section>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { apiRequest, ApiError } from '@/api/client'
import { useConnectivity } from '@/composables/useConnectivity'
import { useAuth } from '@/composables/useAuth'
import { usePendingReadingsList } from '@/composables/usePendingReadingsList'
import { createSyncCatalog } from '@/services/catalogSync'
import {
  addPending,
  deletePending,
  listCatalogGauges
} from '@/db/rainfallDb'

function todayIso () {
  const d = new Date()
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

function optionalNum (v) {
  if (v === '' || v == null) return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export default {
  name: 'CaptureRainfallView',
  setup () {
    const route = useRoute()
    const { isOnline } = useConnectivity()
    const { token } = useAuth()
    const isSignedIn = computed(() => Boolean(token.value))
    const { pendingRows, refreshPending, flushQueue } = usePendingReadingsList()
    const syncCatalog = createSyncCatalog(() => Boolean(token.value))

    const gauges = ref([])
    const gaugesLoading = ref(true)
    const routeGaugeMissing = ref('')
    const capGaugeId = ref('')
    const capDate = ref(todayIso())
    const capRainMm = ref('')
    const capAvg = ref('')
    const capMax = ref('')
    const capMin = ref('')
    const captureSubmitting = ref(false)
    const captureMsg = ref('')
    const captureError = ref('')

    function syncGaugeFromRoute () {
      const q = route.query
      if (typeof q.rainfall_gauge_id === 'string' && q.rainfall_gauge_id) {
        capGaugeId.value = q.rainfall_gauge_id
      }
    }

    function resolveGaugeFromRoute () {
      routeGaugeMissing.value = ''
      const q = route.query.rainfall_gauge_id
      if (typeof q !== 'string' || !q.trim()) return
      const id = Number.parseInt(String(q).trim(), 10)
      if (!Number.isFinite(id)) return
      if (!gauges.value.length) return
      if (!gauges.value.some((g) => g.id === id)) {
        routeGaugeMissing.value = `Gauge #${id} is not in your saved catalog.`
        capGaugeId.value = ''
        return
      }
      capGaugeId.value = String(id)
    }

    async function loadGauges () {
      gaugesLoading.value = true
      try {
        gauges.value = await listCatalogGauges()
        if (isOnline.value) {
          await syncCatalog()
          gauges.value = await listCatalogGauges()
        }
      } catch {
        gauges.value = await listCatalogGauges()
      } finally {
        gaugesLoading.value = false
        resolveGaugeFromRoute()
      }
    }

    function buildCapturePayload () {
      const gid = Number.parseInt(String(capGaugeId.value).trim(), 10)
      if (!Number.isFinite(gid) || gid < 1) {
        throw new Error('Select a rainfall gauge')
      }
      const payload = {
        rainfall_gauge_id: gid,
        date: capDate.value
      }
      const mm = optionalNum(capRainMm.value)
      if (mm != null) payload.rain_mm = mm
      const av = optionalNum(capAvg.value)
      const mx = optionalNum(capMax.value)
      const mn = optionalNum(capMin.value)
      if (av != null) payload.rain_mm_average = av
      if (mx != null) payload.rain_mm_max = mx
      if (mn != null) payload.rain_mm_min = mn
      return payload
    }

    function clearOptionalFields () {
      capRainMm.value = ''
      capAvg.value = ''
      capMax.value = ''
      capMin.value = ''
    }

    async function submitCapture () {
      captureMsg.value = ''
      captureError.value = ''
      let payload
      try {
        payload = buildCapturePayload()
      } catch (e) {
        captureError.value = e instanceof Error ? e.message : 'Invalid input'
        return
      }

      captureSubmitting.value = true
      try {
        const localId = await addPending(payload)
        await refreshPending()
        captureMsg.value = 'Saved on this device. Syncing…'

        if (!token.value) {
          captureMsg.value =
            'Saved on this device. Sign in while online to sync to the server.'
          return
        }

        try {
          await apiRequest('/rainfall-data', {
            method: 'POST',
            body: payload
          })
          await deletePending(localId)
          await refreshPending()
          captureMsg.value = 'Saved and synced to the server.'
          clearOptionalFields()
        } catch (e) {
          if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
            if (e.status === 401 || e.status === 403) {
              await flushQueue()
              await refreshPending()
              captureMsg.value = isOnline.value
                ? 'Saved on this device. Sign in again to sync to the server.'
                : 'Saved on this device. It will sync when you’re online and signed in.'
              return
            }
            if (e.status === 422) {
              await deletePending(localId)
              await refreshPending()
              captureError.value = e.message
              captureMsg.value = ''
              return
            }
          }
          await flushQueue()
          await refreshPending()
          captureMsg.value = isOnline.value
            ? 'Saved on this device. Could not reach the server — will retry when the connection is stable.'
            : 'Saved on this device. It will sync when you’re online.'
        }
      } finally {
        captureSubmitting.value = false
      }
    }

    watch(
      () => route.query.rainfall_gauge_id,
      () => {
        syncGaugeFromRoute()
        resolveGaugeFromRoute()
      },
      { immediate: true }
    )

    watch(isOnline, (online) => {
      if (online) {
        loadGauges()
        flushQueue().then(() => refreshPending())
      }
    })

    onMounted(() => {
      syncGaugeFromRoute()
      loadGauges()
      refreshPending()
      flushQueue().then(() => refreshPending())
    })

    return {
      isSignedIn,
      gauges,
      gaugesLoading,
      routeGaugeMissing,
      capGaugeId,
      capDate,
      capRainMm,
      capAvg,
      capMax,
      capMin,
      captureSubmitting,
      captureMsg,
      captureError,
      pendingRows,
      submitCapture
    }
  }
}
</script>

<style scoped>
.capture__intro {
  margin: 0 0 1rem;
  font-size: 0.88rem;
  color: var(--color-muted);
  line-height: 1.45;
}

.capture__intro--guest {
  margin-top: -0.35rem;
  padding: 0.65rem 0.75rem;
  border-radius: 8px;
  background: rgba(26, 95, 74, 0.08);
  color: var(--color-text-muted);
}

.card__h {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-primary);
}

.capture {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow);
  margin-bottom: 1rem;
}

.capture__form {
  margin: 0;
}

.capture__more {
  margin-bottom: 0.85rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.capture__more summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--color-primary);
}

.pending {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow);
  margin-bottom: 1rem;
}

.pending--compact {
  padding: 0.85rem 1rem;
}

.pending__compact {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.pending__all-link {
  display: inline-block;
  margin-left: 0.35rem;
  font-weight: 600;
  color: var(--color-primary);
}

.msg--ok {
  color: var(--color-primary-dark);
  font-size: 0.9rem;
}

.row--3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  margin-top: 0.65rem;
  gap: 0.75rem;
}

@media (max-width: 520px) {
  .row--3 {
    grid-template-columns: 1fr;
  }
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

.field__select {
  appearance: auto;
  background: var(--color-surface);
  cursor: pointer;
}

.field__select:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.field__hint {
  margin: 0.35rem 0 0;
  font-size: 0.78rem;
  line-height: 1.35;
  color: var(--color-muted);
}

.field__hint--warn {
  color: #b42318;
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

.msg--error {
  color: #b42318;
}
</style>
