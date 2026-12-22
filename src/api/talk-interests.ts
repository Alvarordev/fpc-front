import { apiErrorFromBody } from "./api-error"
import type { components, paths } from "./schema"
import { api } from "./client"


export type TalkInterest = components["schemas"]["TalkInterestResponseDto"]
export type TalkInterestFilters = NonNullable<paths["/talk-interests"]["get"]["parameters"]["query"]>

export const talkInterestsApi = {
  async list(filters: TalkInterestFilters = {}): Promise<{ data: TalkInterest[]; total: number }> {
    const { data, error, response } = await api.GET("/talk-interests", { params: { query: filters } })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudieron obtener los interesados en charlas")
    return data
  },

  async listAll(filters: Omit<TalkInterestFilters, "limit" | "offset"> = {}): Promise<{ data: TalkInterest[]; total: number }> {
    const limit = 100
    const rows: TalkInterest[] = []
    for (let offset = 0; ; offset += limit) {
      const page = await talkInterestsApi.list({ ...filters, limit, offset })
      rows.push(...page.data)
      if (page.data.length === 0 || rows.length >= page.total) return { data: rows, total: page.total }
    }
  },

  async listByPatient(patientId: string): Promise<TalkInterest[]> {
    const { data, error, response } = await api.GET("/patients/{id}/talk-interests", { params: { path: { id: patientId } } })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudieron obtener las charlas de interés")
    return data
  },

  async create(patientId: string, companionId: string, talk: string, followUpId?: string): Promise<TalkInterest> {
    const { data, error, response } = await api.POST("/patients/{id}/companions/{companionId}/talk-interests", {
      params: { path: { id: patientId, companionId } },
      body: { talk, followUpId },
    })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudo registrar el interés en la charla")
    return data
  },

  async remove(patientId: string, interestId: string): Promise<void> {
    const { error, response } = await api.DELETE("/patients/{id}/talk-interests/{interestId}", {
      params: { path: { id: patientId, interestId } },
    })
    if (!response.ok) throw apiErrorFromBody(error, response.status, "No se pudo quitar el interés en la charla")
  },
}
