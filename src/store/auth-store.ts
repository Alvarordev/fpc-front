import { create } from "zustand"
import { authApi } from "@/api/auth"
import { api } from "@/api/client"
import { queryClient } from "@/lib/query-client"
import {
  clearSessionInfo,
  refreshSession,
  registerAuthExpiredHandler,
  registerSessionRefreshedHandler,
  expireAuthSession,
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
        ? refreshSession().then(() => undefined)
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
    await authApi.logout().catch(() => undefined)
    get().clearSession()
  },

  clearSession: () => {
    clearSessionInfo()
    queryClient.clear()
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

let syncingUser = false
registerSessionRefreshedHandler((session) => {
  const { user } = useAuthStore.getState()
  if (!user || syncingUser) return
  if (session.userId === user.id && session.role === user.role) return
  syncingUser = true
  api
    .GET("/users/me")
    .then(({ data }) => {
      if (!useAuthStore.getState().user) return
      if (data && data.id === session.userId && data.role === session.role) {
        useAuthStore.getState().setUser(data as User)
        return
      }
      expireAuthSession()
    })
    .catch(() => expireAuthSession())
    .finally(() => {
      syncingUser = false
    })
})
