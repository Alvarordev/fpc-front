import { Navigate } from "react-router-dom"
import { useAuthStore } from "@/store/auth-store"
import { canAccess, homePathFor, type AccessArea } from "@/lib/permissions"

interface RoleGuardProps {
  area: AccessArea
  children: React.ReactNode
}

export function RoleGuard({ area, children }: RoleGuardProps) {
  const user = useAuthStore((s) => s.user)

  if (!user) return <Navigate to="/login" replace />
  if (!canAccess(user.role, area)) return <Navigate to={homePathFor(user.role)} replace />

  return <>{children}</>
}
