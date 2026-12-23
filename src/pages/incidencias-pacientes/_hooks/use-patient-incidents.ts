import { useQuery } from "@tanstack/react-query"
import { patientIncidentsApi, type PatientIncidentFilters } from "@/api/patient-incidents"

export const patientIncidentKeys = {
  all: ["patient-incidents"] as const,
  list: (filters: PatientIncidentFilters) => ["patient-incidents", "list", filters] as const,
  detail: (id: string) => ["patient-incidents", "detail", id] as const,
}

export function usePatientIncidents(filters: PatientIncidentFilters, enabled = true) {
  return useQuery({
    queryKey: patientIncidentKeys.list(filters),
    queryFn: () => patientIncidentsApi.list(filters),
    enabled,
  })
}

export function usePatientIncident(id: string) {
  return useQuery({
    queryKey: patientIncidentKeys.detail(id),
    queryFn: () => patientIncidentsApi.get(id),
  })
}
