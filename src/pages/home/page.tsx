import { Navigate } from "react-router-dom"
import { useAuthStore } from "@/store/auth-store"
import { canAccess, homePathFor } from "@/lib/permissions"
import { DashboardPage } from "@/pages/dashboard/page"
import AgentAgendaPage from "@/pages/agente-agenda/page"

export function HomePage() {
  const role = useAuthStore((s) => s.user?.role)

  if (canAccess(role, "dashboard")) return <DashboardPage />
  if (canAccess(role, "agentAgenda")) return <AgentAgendaPage />

  return <Navigate to={role ? homePathFor(role) : "/login"} replace />
}
