import { apiErrorFromBody } from "./api-error"
import { api } from "./client"
import type { components, paths } from "./schema"

export type PatientIncident = components["schemas"]["PatientIncidentSummaryDto"]
export type PatientIncidentStatus = PatientIncident["status"]
export type NewPatientIncident = components["schemas"]["CreatePatientIncidentDto"]
export type PatientIncidentComment = components["schemas"]["AddPatientIncidentCommentDto"]
export type PatientIncidentStatusUpdate = components["schemas"]["UpdatePatientIncidentStatusDto"]["status"]
export type PatientIncidentFilters = NonNullable<paths["/patient-incidents"]["get"]["parameters"]["query"]>

export const patientIncidentsApi = {
  async list(filters: PatientIncidentFilters) {
    const { data, error, response } = await api.GET("/patient-incidents", { params: { query: filters } })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudieron cargar las incidencias")
    return data
  },

  async get(id: string) {
    const { data, error, response } = await api.GET("/patient-incidents/{id}", { params: { path: { id } } })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudo cargar la incidencia")
    return data
  },

  async updateStatus(id: string, status: PatientIncidentStatusUpdate) {
    const { error, response } = await api.PATCH("/patient-incidents/{id}/status", {
      params: { path: { id } },
      body: { status },
    })
    if (!response.ok) throw apiErrorFromBody(error, response.status, "No se pudo actualizar el estado")
  },
}
