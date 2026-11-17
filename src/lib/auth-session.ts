import { ACCESS_TOKEN_KEY, API_URL } from "@/lib/constants"

const storage = typeof localStorage === "undefined" ? null : localStorage

let accessToken: string | null = storage?.getItem(ACCESS_TOKEN_KEY) ?? null
let authExpiredHandler: (() => void) | null = null
let refreshPromise: Promise<string> | null = null
let tokenRefreshedHandler: ((token: string) => void) | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function registerAuthExpiredHandler(handler: () => void): () => void {
  authExpiredHandler = handler

  return () => {
    if (authExpiredHandler === handler) {
      authExpiredHandler = null
    }
  }
}

/**
 * Se llama tras cada renovación del token. El rol viaja en el JWT: si un
 * administrador cambia el rol de la cuenta, el token nuevo lo refleja aunque el
 * usuario en memoria siga siendo el del inicio de sesión.
 */
export function registerTokenRefreshedHandler(
  handler: (token: string) => void,
): () => void {
  tokenRefreshedHandler = handler

  return () => {
    if (tokenRefreshedHandler === handler) {
      tokenRefreshedHandler = null
    }
  }
}

export function setAccessToken(access: string): void {
  accessToken = access
  storage?.setItem(ACCESS_TOKEN_KEY, access)
}

export function clearAccessToken(): void {
  accessToken = null
  storage?.removeItem(ACCESS_TOKEN_KEY)
}

export function isAccessTokenExpired(
  token: string | null = accessToken,
): boolean {
  if (!token) return true

  const exp = decodeAccessToken(token)?.exp
  if (typeof exp !== "number") return false

  return exp * 1000 <= Date.now()
}

export function decodeAccessToken(
  token: string | null = accessToken,
): Record<string, unknown> | null {
  if (!token) return null

  try {
    const [, payload] = token.split(".")
    if (!payload) return null

    const normalizedPayload = payload.replace(/-/g, "+").replace(/_/g, "/")
    const paddedPayload = normalizedPayload.padEnd(
      normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
      "=",
    )
    const decoded = JSON.parse(atob(paddedPayload)) as unknown
    return decoded && typeof decoded === "object"
      ? (decoded as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

export function expireAuthSession(): void {
  clearAccessToken()
  authExpiredHandler?.()
}

export function refreshAccessToken(): Promise<string> {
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

    const data = (await response.json()) as { accessToken?: unknown }

    if (typeof data.accessToken !== "string" || data.accessToken.length === 0) {
      throw new Error("La sesión no es válida")
    }

    setAccessToken(data.accessToken)
    tokenRefreshedHandler?.(data.accessToken)
    return data.accessToken
  })().finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}
