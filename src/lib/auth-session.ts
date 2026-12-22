import { API_URL, LEGACY_ACCESS_TOKEN_KEY } from "@/lib/constants"

if (typeof localStorage !== "undefined") {
  localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY)
}

export type SessionInfo = {
  userId: string
  role: string
  expiresAt: number
}

export type SessionPayload = {
  user: { id: string; role: string }
  accessTokenExpiresAt: string
}

let session: SessionInfo | null = null
let authExpiredHandler: (() => void) | null = null
let refreshPromise: Promise<SessionInfo> | null = null
let sessionRefreshedHandler: ((session: SessionInfo) => void) | null = null

export function getSession(): SessionInfo | null {
  return session
}

export function registerAuthExpiredHandler(handler: () => void): () => void {
  authExpiredHandler = handler

  return () => {
    if (authExpiredHandler === handler) {
      authExpiredHandler = null
    }
  }
}

export function registerSessionRefreshedHandler(
  handler: (session: SessionInfo) => void,
): () => void {
  sessionRefreshedHandler = handler

  return () => {
    if (sessionRefreshedHandler === handler) {
      sessionRefreshedHandler = null
    }
  }
}

export function startSession(payload: SessionPayload): SessionInfo {
  const expiresAt = Date.parse(payload.accessTokenExpiresAt)
  session = {
    userId: payload.user.id,
    role: payload.user.role,
    expiresAt: Number.isFinite(expiresAt) ? expiresAt : 0,
  }
  return session
}

export function clearSessionInfo(): void {
  session = null
}

export function isSessionExpired(current: SessionInfo | null = session): boolean {
  if (!current) return true
  return current.expiresAt <= Date.now()
}

export function expireAuthSession(): void {
  clearSessionInfo()
  authExpiredHandler?.()
}

function isSessionPayload(value: unknown): value is SessionPayload {
  if (!value || typeof value !== "object") return false
  const candidate = value as Partial<SessionPayload>
  return (
    typeof candidate.accessTokenExpiresAt === "string" &&
    typeof candidate.user?.id === "string" &&
    typeof candidate.user?.role === "string"
  )
}

export function refreshSession(): Promise<SessionInfo> {
  if (refreshPromise) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    })

    if (!response.ok) {
      throw new Error("La sesión no es válida")
    }

    const data: unknown = await response.json()
    if (!isSessionPayload(data)) {
      throw new Error("La sesión no es válida")
    }

    const next = startSession(data)
    sessionRefreshedHandler?.(next)
    return next
  })().finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}
