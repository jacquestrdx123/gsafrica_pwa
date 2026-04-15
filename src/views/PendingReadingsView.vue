<template>
  <div class="page">
    <p class="pending-page__intro">
      Readings are stored on this device until they sync to the server.
      <router-link
        class="pending-page__link"
        :to="{ name: 'captureRainfall' }"
      >
        Capture another
      </router-link>
    </p>

    <div v-if="loading" class="state state--muted">Loading…</div>

    <section v-else-if="!pendingRows.length" class="card pending-page__empty">
      <p class="pending-page__empty-text">
        No pending readings on this device.
      </p>
    </section>

    <section v-else class="card pending">
      <h2 class="card__h">
        Pending ({{ pendingRows.length }})
      </h2>
      <p class="pending__hint">
        <template v-if="isSignedIn">
          These readings upload in the background when possible. You can remove a row before it syncs if it was entered by mistake.
        </template>
        <template v-else>
          Sign in while online to upload these. You can remove a row before it syncs if it was entered by mistake.
        </template>
      </p>
      <ul class="pending__list">
        <li v-for="row in pendingRows" :key="row.id" class="pending__item">
          <div class="pending__main">
            <span class="pending__meta">{{ formatPendingLine(row) }}</span>
            <span
              class="pending__status"
              :class="{
                'pending__status--failed': row.status === 'failed',
                'pending__status--syncing': row.status === 'syncing'
              }"
            >{{ row.status }}</span>
          </div>
          <p v-if="row.lastError" class="pending__err">
            {{ row.lastError }}
          </p>
          <div class="pending__actions">
            <button
              v-if="row.status === 'failed'"
              type="button"
              class="btn btn--small btn--ghost"
              :disabled="syncing"
              @click="retryOne(row.id)"
            >
              Retry sync
            </button>
            <button
              type="button"
              class="btn btn--small btn--ghost pending__remove"
              @click="removePending(row.id)"
            >
              Remove
            </button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script>
import { ref, computed, onMounted, watch } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { useConnectivity } from '@/composables/useConnectivity'
import { usePendingReadingsList } from '@/composables/usePendingReadingsList'

export default {
  name: 'PendingReadingsView',
  setup () {
    const { token } = useAuth()
    const { isOnline } = useConnectivity()
    const isSignedIn = computed(() => Boolean(token.value))

    const {
      pendingRows,
      syncing,
      refreshPending,
      removePending,
      retryOne,
      formatPendingLine,
      flushQueue
    } = usePendingReadingsList()

    const loading = ref(true)

    onMounted(async () => {
      await refreshPending()
      await flushQueue()
      await refreshPending()
      loading.value = false
    })

    watch(isOnline, (online) => {
      if (online) {
        flushQueue().then(() => refreshPending())
      }
    })

    return {
      loading,
      isSignedIn,
      pendingRows,
      syncing,
      removePending,
      retryOne,
      formatPendingLine
    }
  }
}
</script>

<style scoped>
.pending-page__intro {
  margin: 0 0 1rem;
  font-size: 0.88rem;
  color: var(--color-muted);
  line-height: 1.45;
}

.pending-page__link {
  color: var(--color-primary);
  font-weight: 600;
}

.pending-page__empty {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.25rem;
  box-shadow: var(--shadow);
}

.pending-page__empty-text {
  margin: 0;
  font-size: 0.95rem;
  color: var(--color-muted);
  text-align: center;
}

.card__h {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-primary);
}

.pending {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow);
}

.pending__hint {
  margin: 0 0 0.85rem;
  font-size: 0.82rem;
  color: var(--color-muted);
  line-height: 1.4;
}

.pending__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.pending__item {
  padding: 0.65rem 0;
  border-bottom: 1px solid var(--color-border);
}

.pending__item:last-child {
  border-bottom: none;
}

.pending__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.pending__meta {
  font-size: 0.88rem;
  line-height: 1.35;
}

.pending__status {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-muted);
  flex-shrink: 0;
}

.pending__status--failed {
  color: #b42318;
}

.pending__status--syncing {
  color: var(--color-primary);
}

.pending__err {
  margin: 0.35rem 0 0;
  font-size: 0.8rem;
  color: #b42318;
  line-height: 1.35;
}

.pending__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.pending__remove {
  color: #b42318;
}

.btn--small {
  padding: 0.35rem 0.6rem;
  font-size: 0.82rem;
}

.state--muted {
  color: var(--color-muted);
  font-size: 0.9rem;
  margin-bottom: 1rem;
}
</style>
