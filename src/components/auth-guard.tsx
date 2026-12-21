import { Navigate, useLocation } from "react-router-dom"
import { useEffect } from "react"
import { getAccessToken, isAccessTokenExpired } from "@/lib/auth-session"
import { useAuthStore } from "@/store/auth-store"

interface AuthGuardProps {
  children: React.ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  const user = useAuthStore((s) => s.user)
  const isLoading = useAuthStore((s) => s.isLoading)
  const restoreSession = useAuthStore((s) => s.restoreSession)
  const location = useLocation()
  const needsSessionRestore =
    user === null || isAccessTokenExpired(getAccessToken())

  useEffect(() => {
    if (needsSessionRestore) {
      void restoreSession()
    }
  }, [needsSessionRestore, restoreSession])

  if (!user && isLoading) {
    return null
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}

function redirectAfterLogin(state: unknown): string {
  const from = (state as { from?: { pathname?: unknown; search?: unknown } } | null)?.from
  if (!from || typeof from.pathname !== "string") return "/"
  if (!from.pathname.startsWith("/") || from.pathname.startsWith("//")) return "/"
  if (from.pathname === "/login") return "/"
  return from.pathname + (typeof from.search === "string" ? from.search : "")
}

export function GuestGuard({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const isLoading = useAuthStore((s) => s.isLoading)
  const location = useLocation()

  if (isLoading) {
    return null
  }

  if (user) {
    return <Navigate to={redirectAfterLogin(location.state)} replace />
  }

  return <>{children}</>
}
