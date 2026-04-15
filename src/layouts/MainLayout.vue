<template>
  <div class="main-layout">
    <header class="app-bar">
      <div class="app-bar__left">
        <button
          v-if="showBack"
          type="button"
          class="app-bar__icon-btn"
          aria-label="Back"
          @click="goBack"
        >
          <span class="app-bar__back-icon" aria-hidden="true">←</span>
        </button>
        <button
          id="menu-button"
          ref="menuButtonRef"
          type="button"
          class="app-bar__icon-btn"
          :aria-expanded="menuOpen"
          aria-controls="nav-drawer"
          aria-label="Open menu"
          @click="toggleMenu"
        >
          <span class="hamburger" aria-hidden="true">
            <span class="hamburger__line" />
            <span class="hamburger__line" />
            <span class="hamburger__line" />
          </span>
        </button>
      </div>
      <h1 id="app-bar-title" class="app-bar__title">
        {{ pageTitle }}
      </h1>
      <div class="app-bar__right">
        <span
          v-if="!isOnline"
          class="app-bar__badge"
          role="status"
        >Offline</span>
      </div>
    </header>

    <main class="main-layout__content">
      <router-view />
    </main>

    <Teleport to="body">
      <div
        class="drawer-scrim"
        :class="{ 'drawer-scrim--visible': menuOpen }"
        aria-hidden="true"
        @click="closeMenu"
      />
      <aside
        id="nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        :aria-hidden="!menuOpen"
        class="drawer"
        :class="{ 'drawer--open': menuOpen }"
      >
        <div class="drawer__inner">
          <div class="drawer__head">
            <h2 id="drawer-title" class="drawer__title">
              Menu
            </h2>
            <button
              type="button"
              class="drawer__close"
              aria-label="Close menu"
              @click="closeMenu"
            >
              ×
            </button>
          </div>
          <p class="drawer__user">
            <template v-if="isAuthenticated">{{ userLine }}</template>
            <template v-else>Not signed in</template>
          </p>
          <nav class="drawer__nav" aria-label="Main">
            <router-link
              class="drawer__link"
              :to="{ name: 'home' }"
              @click="closeMenu"
            >
              Home
            </router-link>
            <template v-if="isAuthenticated">
              <router-link
                class="drawer__link"
                :to="{ name: 'sites' }"
                @click="closeMenu"
              >
                Sites
              </router-link>
              <router-link
                class="drawer__link"
                :to="{ name: 'areas' }"
                @click="closeMenu"
              >
                Areas
              </router-link>
              <router-link
                class="drawer__link"
                :to="{ name: 'gauges' }"
                @click="closeMenu"
              >
                Gauges
              </router-link>
            </template>
            <router-link
              class="drawer__link"
              :to="{ name: 'captureRainfall' }"
              @click="closeMenu"
            >
              Capture Rainfall data
            </router-link>
            <router-link
              class="drawer__link"
              :to="{ name: 'pendingReadings' }"
              @click="closeMenu"
            >
              Pending readings
            </router-link>
          </nav>
          <div class="drawer__divider" />
          <router-link
            v-if="!isAuthenticated"
            class="drawer__signin"
            :to="{ name: 'login', query: { redirect: redirectPath } }"
            @click="closeMenu"
          >
            Sign in
          </router-link>
          <button
            v-else
            type="button"
            class="drawer__signout"
            @click="onSignOut"
          >
            Sign out
          </button>
        </div>
      </aside>
    </Teleport>
  </div>
</template>

<script>
import {
  ref,
  computed,
  watch,
  onMounted,
  onUnmounted,
  nextTick
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { useConnectivity } from '@/composables/useConnectivity'
import { createFlushQueue } from '@/services/rainfallSync'
import { createSyncCatalog } from '@/services/catalogSync'
import { useCatalogSyncPoll } from '@/composables/useCatalogSyncPoll'

export default {
  name: 'MainLayout',
  setup () {
    const route = useRoute()
    const router = useRouter()
    const { user, logout, token, isAuthenticated } = useAuth()
    const { isOnline } = useConnectivity()

    const flushQueue = createFlushQueue(() => Boolean(token.value))
    const syncCatalog = createSyncCatalog(() => Boolean(token.value))
    useCatalogSyncPoll(isOnline, syncCatalog)

    const menuOpen = ref(false)
    const menuButtonRef = ref(null)

    const pageTitle = computed(() => route.meta.title || 'GS Africa')

    const showBack = computed(() => Boolean(route.meta.showBack))

    const userLine = computed(() => {
      const u = user.value
      if (!u) return ''
      const name = u.name || u.email || ''
      const role = u.type === 'admin_user' ? 'Admin' : 'Customer'
      return name ? `${name} · ${role}` : role
    })

    const redirectPath = computed(() => route.fullPath)

    function toggleMenu () {
      if (menuOpen.value) {
        closeMenu()
      } else {
        openMenu()
      }
    }

    function openMenu () {
      menuOpen.value = true
    }

    function closeMenu (withFocus = true) {
      const wasOpen = menuOpen.value
      menuOpen.value = false
      if (wasOpen && withFocus) {
        nextTick(() => {
          menuButtonRef.value?.focus()
        })
      }
    }

    function goBack () {
      if (window.history.length > 1) {
        router.back()
      } else {
        router.push({ name: 'home' })
      }
    }

    async function onSignOut () {
      closeMenu()
      await logout()
      await router.replace({ name: 'login' })
    }

    watch(
      () => route.fullPath,
      () => {
        if (menuOpen.value) {
          menuOpen.value = false
        }
      }
    )

    watch(menuOpen, (open) => {
      document.body.style.overflow = open ? 'hidden' : ''
    })

    function onKeydown (e) {
      if (e.key === 'Escape' && menuOpen.value) {
        e.preventDefault()
        closeMenu()
      }
    }

    function onVisibility () {
      if (document.visibilityState === 'visible') {
        flushQueue()
        syncCatalog()
      }
    }

    onMounted(() => {
      window.addEventListener('keydown', onKeydown)
      document.addEventListener('visibilitychange', onVisibility)
      flushQueue()
      syncCatalog()
    })

    watch(isOnline, (online) => {
      if (online) {
        flushQueue()
        syncCatalog()
      }
    })

    onUnmounted(() => {
      window.removeEventListener('keydown', onKeydown)
      document.removeEventListener('visibilitychange', onVisibility)
      document.body.style.overflow = ''
    })

    return {
      menuOpen,
      menuButtonRef,
      pageTitle,
      showBack,
      userLine,
      isAuthenticated,
      redirectPath,
      isOnline,
      toggleMenu,
      closeMenu,
      goBack,
      onSignOut
    }
  }
}
</script>

<style scoped>
.main-layout {
  min-height: 100vh;
  min-height: 100dvh;
}

.app-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: var(--z-app-bar);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: var(--app-bar-height);
  padding: calc(env(safe-area-inset-top, 0px) + 0.35rem) 0.65rem 0.5rem;
  padding-left: max(0.65rem, env(safe-area-inset-left));
  padding-right: max(0.65rem, env(safe-area-inset-right));
  background: var(--color-surface);
  box-shadow: 0 1px 0 var(--color-border);
}

.app-bar__left {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.15rem;
}

.app-bar__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--color-primary);
  cursor: pointer;
  font-family: inherit;
}

.app-bar__icon-btn:hover {
  background: rgba(26, 95, 74, 0.08);
}

.app-bar__back-icon {
  font-size: 1.35rem;
  line-height: 1;
}

.hamburger {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  width: 22px;
}

.hamburger__line {
  display: block;
  height: 2px;
  border-radius: 1px;
  background: currentColor;
}

.app-bar__title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-primary);
  text-align: center;
  line-height: 1.2;
}

.app-bar__right {
  min-width: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.app-bar__badge {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.25rem 0.45rem;
  border-radius: 6px;
  background: rgba(180, 35, 24, 0.12);
  color: #8a2c1f;
}

.main-layout__content {
  padding-top: calc(
    var(--app-bar-height) + env(safe-area-inset-top, 0px) + 0.35rem
  );
}

.drawer-scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-scrim);
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.22s ease, visibility 0.22s ease;
  pointer-events: none;
}

.drawer-scrim--visible {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.drawer {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: var(--z-drawer);
  width: min(var(--drawer-width), 85vw);
  max-width: 100%;
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--color-surface);
  box-shadow: 4px 0 24px rgba(0, 0, 0, 0.12);
  transform: translateX(-100%);
  transition: transform 0.24s ease;
  pointer-events: none;
}

.drawer--open {
  transform: translateX(0);
  pointer-events: auto;
}

.drawer__inner {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 0.75rem 1rem 1.25rem;
  overflow: auto;
  -webkit-overflow-scrolling: touch;
}

.drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}

.drawer__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-primary);
}

.drawer__close {
  min-width: 44px;
  min-height: 44px;
  border: none;
  background: transparent;
  font-size: 1.75rem;
  line-height: 1;
  color: var(--color-muted);
  cursor: pointer;
  border-radius: 8px;
}

.drawer__close:hover {
  background: rgba(0, 0, 0, 0.05);
}

.drawer__user {
  margin: 0 0 1rem;
  font-size: 0.85rem;
  color: var(--color-muted);
  line-height: 1.35;
}

.drawer__nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.drawer__link {
  display: block;
  padding: 0.85rem 0.75rem;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
}

.drawer__link:hover,
.drawer__link.router-link-active {
  background: rgba(26, 95, 74, 0.1);
  color: var(--color-primary);
}

.drawer__divider {
  height: 1px;
  margin: 1rem 0;
  background: var(--color-border);
}

.drawer__signin {
  align-self: flex-start;
  padding: 0.65rem 0.75rem;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-primary);
  text-decoration: none;
  font-family: inherit;
}

.drawer__signin:hover {
  background: rgba(26, 95, 74, 0.1);
}

.drawer__signout {
  align-self: flex-start;
  padding: 0.65rem 0.75rem;
  border: none;
  border-radius: 10px;
  background: transparent;
  font-size: 1rem;
  font-weight: 600;
  color: #b42318;
  cursor: pointer;
  font-family: inherit;
}

.drawer__signout:hover {
  background: rgba(180, 35, 24, 0.08);
}
</style>
