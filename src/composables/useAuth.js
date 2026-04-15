import { ref, computed } from 'vue'
import { apiRequest, ApiError } from '@/api/client'
import { clearCatalog } from '@/db/rainfallDb'
import { createSyncCatalog } from '@/services/catalogSync'

const TOKEN_KEY = 'gsafrica_token'
const USER_KEY = 'gsafrica_user'

function readUser () {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw || raw === 'undefined') return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

const token = ref(localStorage.getItem(TOKEN_KEY) || '')
const user = ref(readUser())

export function useAuth () {
  const isAuthenticated = computed(() => Boolean(token.value))

  const isCustomerUser = computed(() => {
    const u = user.value
    if (!u) return false
    if (u.type === 'customer_user') return true
    if (u.type === 'admin_user') return false
    return true
  })

  function persist (nextToken, nextUser) {
    token.value = nextToken || ''
    user.value = nextUser || null
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
    if (nextUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    } else {
      localStorage.removeItem(USER_KEY)
    }
  }

  async function login (email, password) {
    persist('', null)
    await clearCatalog()
    const json = await apiRequest('/login', {
      method: 'POST',
      body: { email, password }
    })
    if (!json || !json.token) {
      throw new Error('No token in login response')
    }
    persist(json.token, json.user || null)
    const syncCatalog = createSyncCatalog(() => Boolean(token.value))
    syncCatalog().catch(() => {})
    return json
  }

  async function logout () {
    try {
      await apiRequest('/logout', { method: 'POST' })
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) {
        console.warn(e)
      }
    } finally {
      persist('', null)
    }
  }

  return {
    token,
    user,
    isAuthenticated,
    isCustomerUser,
    login,
    logout,
    persist
  }
}
