<template>
  <div class="page">
    <div class="topbar">
      <h1 class="topbar__title">
        GS Africa
      </h1>
      <p class="topbar__meta">
        Rainfall capture
      </p>
    </div>

    <section class="card home__status">
      <h2 class="card__h">
        Pending on this device
      </h2>
      <p v-if="pendingLoading" class="home__count home__count--muted">
        Loading…
      </p>
      <p v-else-if="pendingCount === 0" class="home__count">
        No readings waiting to sync.
      </p>
      <p v-else class="home__count home__count--emph">
        {{ pendingCount }}
        {{ pendingCount === 1 ? 'reading' : 'readings' }} waiting to sync
      </p>
    </section>

    <nav class="home__actions" aria-label="Main actions">
      <router-link
        class="btn btn--primary home__btn"
        :to="{ name: 'captureRainfall' }"
      >
        Capture rainfall
      </router-link>
      <router-link
        class="btn btn--ghost home__btn"
        :to="{ name: 'pendingReadings' }"
      >
        Pending readings
      </router-link>
      <router-link
        v-if="!isAuthenticated"
        class="btn btn--ghost home__btn"
        :to="{ name: 'login', query: { redirect: redirectPath } }"
      >
        Sign in
      </router-link>
      <router-link
        v-if="isAuthenticated"
        class="btn btn--ghost home__btn"
        :to="{ name: 'sites' }"
      >
        Sites
      </router-link>
    </nav>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { listPending } from '@/db/rainfallDb'

export default {
  name: 'HomeView',
  setup () {
    const route = useRoute()
    const { isAuthenticated } = useAuth()

    const pendingCount = ref(0)
    const pendingLoading = ref(true)

    const redirectPath = computed(() => route.fullPath)

    async function refresh() {
      pendingLoading.value = true
      try {
        const rows = await listPending()
        pendingCount.value = rows.length
      } finally {
        pendingLoading.value = false
      }
    }

    function onVisibility () {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }

    onMounted(() => {
      refresh()
      document.addEventListener('visibilitychange', onVisibility)
    })

    onUnmounted(() => {
      document.removeEventListener('visibilitychange', onVisibility)
    })

    return {
      isAuthenticated,
      redirectPath,
      pendingCount,
      pendingLoading
    }
  }
}
</script>

<style scoped>
.home__status {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow);
  margin-bottom: 1.25rem;
}

.card__h {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-primary);
}

.home__count {
  margin: 0;
  font-size: 1rem;
  line-height: 1.45;
  color: var(--color-text);
}

.home__count--muted {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.home__count--emph {
  font-weight: 600;
  color: var(--color-primary-dark);
}

.home__actions {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.home__btn {
  width: 100%;
  box-sizing: border-box;
  text-decoration: none;
  text-align: center;
  padding: 0.65rem 1rem;
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  border: none;
  font-family: inherit;
}

.btn--primary {
  background: var(--color-primary);
  color: #fff;
}

.btn--primary:hover {
  background: var(--color-primary-dark);
}

.btn--ghost {
  color: var(--color-primary);
  background: rgba(26, 95, 74, 0.08);
}

.btn--ghost:hover {
  background: rgba(26, 95, 74, 0.14);
}
</style>
