<template>
  <div class="login">
    <header class="login__brand">
      <h1>GS Africa</h1>
      <p class="login__subtitle">Customer sign in</p>
    </header>

    <p
      v-if="pendingCount > 0"
      class="login__pending"
      role="status"
    >
      You have {{ pendingCount }}
      {{ pendingCount === 1 ? 'reading' : 'readings' }} on this device waiting to sync after you sign in.
    </p>

    <form class="card" @submit.prevent="submit">
      <label class="field">
        <span class="field__label">Email</span>
        <input
          v-model.trim="email"
          type="email"
          name="email"
          autocomplete="username"
          required
          class="field__input"
        >
      </label>
      <label class="field">
        <span class="field__label">Password</span>
        <input
          v-model="password"
          type="password"
          name="password"
          autocomplete="current-password"
          required
          class="field__input"
        >
      </label>

      <p v-if="error" class="msg msg--error" role="alert">
        {{ error }}
      </p>

      <button type="submit" class="btn btn--primary" :disabled="loading">
        {{ loading ? 'Signing in…' : 'Sign in' }}
      </button>
    </form>

    <router-link
      class="btn btn--ghost login__capture"
      :to="{ name: 'captureRainfall' }"
    >
      Capture rainfall
    </router-link>

    <p class="login__hint">
      Uses the same API as Postman: <code>POST /login</code> with Sanctum token.
    </p>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/api/client'
import { listPending } from '@/db/rainfallDb'
import { createFlushQueue } from '@/services/rainfallSync'

export default {
  name: 'LoginView',
  setup () {
    const route = useRoute()
    const router = useRouter()
    const { login, token } = useAuth()
    const flushQueue = createFlushQueue(() => Boolean(token.value))

    const email = ref('customer@example.com')
    const password = ref('')
    const loading = ref(false)
    const error = ref('')
    const pendingCount = ref(0)

    async function refreshPendingCount () {
      const rows = await listPending()
      pendingCount.value = rows.length
    }

    onMounted(() => {
      refreshPendingCount()
    })

    async function submit () {
      error.value = ''
      loading.value = true
      try {
        await login(email.value, password.value)
        await flushQueue()
        const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
        await router.replace(redirect || '/')
      } catch (e) {
        if (e instanceof ApiError) {
          const body = e.body
          if (body && body.errors) {
            const first = Object.values(body.errors)[0]
            error.value = Array.isArray(first) ? first[0] : String(first)
          } else {
            error.value = e.message
          }
        } else {
          error.value = e.message || 'Sign in failed'
        }
      } finally {
        loading.value = false
      }
    }

    return { email, password, loading, error, pendingCount, submit }
  }
}
</script>

<style scoped>
.login {
  max-width: 400px;
  margin: 0 auto;
  padding: 2rem 1.25rem;
}

.login__brand {
  text-align: center;
  margin-bottom: 1.75rem;
}

.login__brand h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-primary);
}

.login__subtitle {
  margin: 0.35rem 0 0;
  color: var(--color-muted);
  font-size: 0.95rem;
}

.login__pending {
  margin: 0 0 1.25rem;
  padding: 0.65rem 0.75rem;
  border-radius: 8px;
  font-size: 0.88rem;
  line-height: 1.4;
  color: var(--color-text-muted);
  background: rgba(26, 95, 74, 0.08);
  text-align: center;
}

.card {
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: 1.5rem;
  box-shadow: var(--shadow);
}

.field {
  display: block;
  margin-bottom: 1rem;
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
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 1rem;
  background: #fff;
}

.field__input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(26, 95, 74, 0.15);
}

.btn {
  width: 100%;
  padding: 0.75rem 1rem;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
}

.btn--primary {
  background: var(--color-primary);
  color: #fff;
}

.btn--primary:hover:not(:disabled) {
  background: var(--color-primary-dark);
}

.btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.login__capture {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 400px;
  margin: 1rem auto 0;
  box-sizing: border-box;
  text-decoration: none;
  text-align: center;
}

.msg {
  font-size: 0.9rem;
  margin: 0 0 1rem;
}

.msg--error {
  color: #b42318;
}

.login__hint {
  margin-top: 1.5rem;
  font-size: 0.8rem;
  color: var(--color-muted);
  text-align: center;
  line-height: 1.4;
}

.login__hint code {
  font-size: 0.75rem;
  background: rgba(26, 95, 74, 0.08);
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
}
</style>
