import { useQuery } from "@tanstack/react-query"
import { agentsApi } from "@/api/agents"
export function useAgentNames() {
  const agents = useQuery({
    queryKey: ["agents", "prospect-options"],
    queryFn: agentsApi.list,
  })
  return Object.fromEntries((agents.data ?? []).map((a) => [a.id, a.fullName]))
}
