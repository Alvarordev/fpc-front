import { readApiErrorMessage } from "./api-error"
import type { components } from "./schema"
import { api } from "./client"

export type Survey = components["schemas"]["SurveyResponseDto"]
export type CreateSurveyInput = components["schemas"]["CreateSurveyDto"]
export type SurveyScript = components["schemas"]["SurveyScriptResponseDto"]
export type PendingThreeMonthSurvey =
  components["schemas"]["PendingThreeMonthSurveyDto"]
export type PendingSurvey = components["schemas"]["PendingSurveyDto"]
export type PatientPendingSurvey = components["schemas"]["PatientPendingSurveyDto"]
export type SurveyHistoryEntry = components["schemas"]["SurveyHistoryEntryDto"]
export type UpdateSurveyInput = components["schemas"]["UpdateSurveyDto"]
export type SurveyNavigationAnswer = NonNullable<Survey["navigationAnswer"]>
export type SurveyType = CreateSurveyInput["type"]
export type SurveyChannel = CreateSurveyInput["channel"]

export class SurveysApiError extends Error {
  readonly status: number

  constructor(status: number, body?: unknown) {
    super(readApiErrorMessage(body) ?? "No se pudo completar la solicitud de encuestas")
    this.name = "SurveysApiError"
    this.status = status
  }
}

export const surveysApi = {
  async list(
    filters: {
      patientId?: string
      type?: SurveyType
      psychooncologyAppointmentId?: string
      includeHidden?: boolean
    } = {},
  ): Promise<Survey[]> {
    const { data, error, response } = await api.GET("/surveys", {
      params: { query: filters },
    })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async create(input: CreateSurveyInput): Promise<Survey> {
    const { data, error, response } = await api.POST("/surveys", { body: input })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async update(id: string, input: UpdateSurveyInput): Promise<Survey> {
    const { data, error, response } = await api.PATCH("/surveys/{id}", {
      params: { path: { id } },
      body: input,
    })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  /** Oculta una encuesta registrada por error; queda en el historial con quién y por qué. */
  async hide(id: string, reason: string): Promise<Survey> {
    const { data, error, response } = await api.DELETE("/surveys/{id}", {
      params: { path: { id } },
      body: { reason },
    })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async history(id: string): Promise<SurveyHistoryEntry[]> {
    const { data, error, response } = await api.GET("/surveys/{id}/history", {
      params: { path: { id } },
    })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async pendingForPatient(patientId: string): Promise<PatientPendingSurvey[]> {
    const { data, error, response } = await api.GET(
      "/surveys/patients/{patientId}/pending",
      { params: { path: { patientId } } },
    )

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async script(query: {
    type: SurveyType
    patientId?: string
    variant?: "DIAGNOSED" | "SIGNS_AND_SYMPTOMS"
  }): Promise<SurveyScript> {
    const { data, error, response } = await api.GET("/surveys/script", {
      params: { query },
    })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async pendingThreeMonths(): Promise<PendingThreeMonthSurvey[]> {
    const { data, error, response } = await api.GET("/surveys/pending/three-months")

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },

  async pending(type: SurveyType): Promise<PendingSurvey[]> {
    const { data, error, response } = await api.GET("/surveys/pending", {
      params: { query: { type } },
    })

    if (!data) throw new SurveysApiError(response.status, error)
    return data
  },
}
