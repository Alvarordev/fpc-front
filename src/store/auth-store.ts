import { create } from "zustand"
import { authApi } from "@/api/auth"
import { api } from "@/api/client"
import {
  clearAccessToken,
  decodeAccessToken,
  refreshAccessToken,
  registerAuthExpiredHandler,
  registerTokenRefreshedHandler,
} from "@/lib/auth-session"
import type { LoginRequest, User } from "@/types"

interface AuthState {
  user: User | null
  isLoading: boolean

  login: (credentials: LoginRequest) => Promise<User>
  restoreSession: () => Promise<void>
  logout: () => Promise<void>
  clearSession: () => void
  setUser: (user: User) => void

  isAuthenticated: () => boolean
  isAdmin: () => boolean
  isAgent: () => boolean
  isVolunteer: () => boolean
}

let restoreSessionPromise: Promise<void> | null = null

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isLoading: true,

  // No activa isLoading: GuestGuard desmontaría el formulario y se perdería el error.
  login: async (credentials) => {
    const user = await authApi.login(credentials)
    set({ user, isLoading: false })
    return user
  },

  restoreSession: () => {
    if (restoreSessionPromise) {
      return restoreSessionPromise
    }

    const hasUser = get().user !== null

    if (!hasUser) {
      set({ isLoading: true })
    }

    restoreSessionPromise = (
      hasUser
        ? refreshAccessToken().then(() => undefined)
        : authApi.restoreSession().then((user) => {
            set({ user })
          })
    )
      .catch(() => {
        get().clearSession()
      })
      .finally(() => {
        set({ isLoading: false })
        restoreSessionPromise = null
      })

    return restoreSessionPromise
  },

  logout: async () => {
    try {
      await authApi.logout()
    } catch {
      // Clear local state even if the server is unreachable.
    } finally {
      get().clearSession()
    }
  },

  clearSession: () => {
    clearAccessToken()
    set({ user: null, isLoading: false })
  },

  setUser: (user) => set({ user }),

  isAuthenticated: () => get().user !== null,
  isAdmin: () => get().user?.role === "ADMIN",
  isAgent: () => get().user?.role === "AGENT",
  isVolunteer: () => get().user?.role === "VOLUNTEER",
}))

registerAuthExpiredHandler(() => {
  useAuthStore.getState().clearSession()
})

// Si la sesión cambió de cuenta o de rol (rol editado, o login con otra cuenta
// en otra pestaña), el usuario en memoria quedaba con el del inicio de sesión:
// el front seguía mostrando pantallas que el backend ya rechaza con 403. Se
// recarga el perfil para que los RoleGuard reaccionen.
let syncingUser = false
registerTokenRefreshedHandler((token) => {
  const { user } = useAuthStore.getState()
  const payload = decodeAccessToken(token)
  if (!user || !payload || syncingUser) return
  if (payload.sub === user.id && payload.role === user.role) return
  syncingUser = true
  api
    .GET("/users/me")
    .then(({ data }) => {
      // Puede ser otra cuenta: la cookie de renovación es compartida entre
      // pestañas, así que un login en otra pestaña cambia la sesión de esta.
      if (data && useAuthStore.getState().user)
        useAuthStore.getState().setUser(data as User)
    })
    .catch(() => undefined)
    .finally(() => {
      syncingUser = false
    })
})
