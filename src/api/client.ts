import createClient from "openapi-fetch"
import { expireAuthSession, refreshSession } from "@/lib/auth-session"
import type { paths } from "./schema"

const AUTH_RETRY_HEADER = "X-Auth-Retry"

export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_URL,
  fetch: (request) =>
    fetch(request.clone(), {
      credentials: "include",
    }),
})

function isAuthPath(pathOrUrl: string): boolean {
  try {
    return new URL(pathOrUrl, "http://local.invalid").pathname.includes(
      "/auth/",
    )
  } catch {
    return pathOrUrl.includes("/auth/")
  }
}

async function recoverFromUnauthorized(
  request: Request,
): Promise<Response | null> {
  if (isAuthPath(request.url)) {
    return null
  }

  if (request.headers.get(AUTH_RETRY_HEADER) === "1") {
    expireAuthSession()
    return null
  }

  try {
    await refreshSession()
  } catch {
    expireAuthSession()
    return null
  }

  const headers = new Headers(request.headers)
  headers.set(AUTH_RETRY_HEADER, "1")

  const retryResponse = await fetch(new Request(request, { headers }), {
    credentials: "include",
  })

  if (retryResponse.status === 401) {
    expireAuthSession()
  }

  return retryResponse
}

api.use({
  async onResponse({ request, response }) {
    if (response.status !== 401) {
      return response
    }

    const retried = await recoverFromUnauthorized(request)
    return retried ?? response
  },
})

export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "") ?? ""
  const request = new Request(`${baseUrl}${path}`, {
    ...init,
    credentials: "include",
  })

  const response = await fetch(request.clone())

  if (response.status !== 401 || isAuthPath(path)) {
    return response
  }

  const retried = await recoverFromUnauthorized(request)
  return retried ?? response
}
