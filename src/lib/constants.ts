function normalizeApiUrl(rawUrl?: string): string {
  const value = rawUrl?.trim()

  if (!value || value === "/") {
    return ""
  }

  return value.replace(/\/+$/, "")
}

export const API_URL = normalizeApiUrl(import.meta.env.VITE_API_URL)

export const LEGACY_ACCESS_TOKEN_KEY = "fpc-access-token"
