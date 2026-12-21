import { useQuery } from "@tanstack/react-query"
import { dashboardApi, type DashboardQuery } from "@/api/dashboard"

export function useDashboardData(query: DashboardQuery) {
  return useQuery({
    // Toda la query (periodo, rango y filtros) define el resultado.
    queryKey: ["dashboard", JSON.stringify(query)],
    queryFn: () => dashboardApi.get(query),
    staleTime: 30_000,
  })
}
