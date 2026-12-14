import type { components } from "./schema"
import { api } from "./client"
import { decodeAccessToken } from "@/lib/auth-session"
import { ApiRequestError, apiErrorFromBody } from "./api-error"

export type CreateHistoricalEnrollmentInput =
  components["schemas"]["CreateHistoricalEnrollmentDto"]
export type CreateHistoricalFollowUpInput =
  components["schemas"]["CreateHistoricalFollowUpDto"]
export type UpdateHistoricalFollowUpInput =
  components["schemas"]["UpdateHistoricalFollowUpDto"]
export type CreateHistoricalReminderInput =
  components["schemas"]["CreateHistoricalReminderDto"]
export type UpdateHistoricalReminderInput =
  components["schemas"]["UpdateHistoricalReminderDto"]
export type CreateHistoricalMedicalAppointmentInput =
  components["schemas"]["CreateHistoricalMedicalAppointmentDto"]
export type CreateHistoricalPsychooncologyAppointmentInput =
  components["schemas"]["CreateHistoricalPsychooncologyAppointmentDto"]
export type UpdateHistoricalPsychooncologyAppointmentInput =
  components["schemas"]["UpdateHistoricalPsychooncologyAppointmentDto"]

export type CreateHistoricalAlertInput =
  components["schemas"]["CreateHistoricalAlertDto"]
export type UpdateHistoricalAlertInput =
  components["schemas"]["UpdateHistoricalAlertDto"]
export type CreateHistoricalAlertEventInput =
  components["schemas"]["CreateHistoricalAlertEventDto"]

export type HistoricalAlert = components["schemas"]["AlertResponseDto"]
export type HistoricalEnrollment =
  components["schemas"]["EnrollmentResponseDto"]
export type HistoricalFollowUp = components["schemas"]["FollowUpResponseDto"]
export type HistoricalReminder = components["schemas"]["ReminderResponseDto"]
export type HistoricalMedicalAppointment =
  components["schemas"]["PatientMedicalAppointmentResponseDto"]
export type HistoricalPsychooncologyAppointment =
  components["schemas"]["PsychooncologyAppointmentResponseDto"]

const HISTORICAL_RECORD_ERROR = "No se pudo guardar el registro histórico"

const ROLE_LABELS: Record<string, string> = {
  AGENT: "Agente",
  FOUNDATION: "Fundación",
  VOLUNTEER: "Voluntario",
}

/**
 * La carga histórica es solo para administradores. Un 403 aquí casi siempre
 * significa que la sesión cambió de cuenta (p. ej. se inició sesión con otro
 * usuario en otra pestaña): se nombra el perfil con el que se está operando en
 * vez del genérico "No tienes permiso".
 */
function historicalError(
  error: unknown,
  status: number,
  fallback: string,
): ApiRequestError {
  if (status !== 403) return apiErrorFromBody(error, status, fallback)
  const role = decodeAccessToken()?.role
  const label = typeof role === "string" ? ROLE_LABELS[role] : undefined
  return new ApiRequestError(
    label
      ? `La sesión activa corresponde a un perfil de ${label}. La carga histórica solo la puede registrar un perfil Administrador. Si se inició sesión con otra cuenta en otra pestaña, se debe volver a ingresar con el usuario administrador.`
      : "La carga histórica solo la puede registrar un perfil Administrador. Se debe volver a ingresar con el usuario administrador.",
    status,
  )
}

async function requireData<T>(
  data: T | undefined,
  status: number,
  error: unknown,
): Promise<T> {
  if (!data) throw historicalError(error, status, HISTORICAL_RECORD_ERROR)
  return data
}

export const historicalRecordsApi = {
  async createEnrollment(
    input: CreateHistoricalEnrollmentInput,
  ): Promise<HistoricalEnrollment> {
    const { data, error, response } = await api.POST(
      "/historical-records/enrollments",
      {
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },

  async createFollowUp(
    input: CreateHistoricalFollowUpInput,
  ): Promise<HistoricalFollowUp> {
    const { data, error, response } = await api.POST(
      "/historical-records/follow-ups",
      {
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },

  async updateFollowUp(
    id: string,
    input: UpdateHistoricalFollowUpInput,
  ): Promise<HistoricalFollowUp> {
    const { data, error, response } = await api.PATCH(
      "/historical-records/follow-ups/{id}",
      {
        params: { path: { id } },
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },

  async deleteFollowUp(id: string): Promise<void> {
    const { error, response } = await api.DELETE(
      "/historical-records/follow-ups/{id}",
      {
        params: { path: { id } },
      },
    )
    if (!response.ok)
      throw historicalError(
        error,
        response.status,
        "No se pudo eliminar el seguimiento histórico",
      )
  },

  async createReminder(
    input: CreateHistoricalReminderInput,
  ): Promise<HistoricalReminder> {
    const { data, error, response } = await api.POST("/historical-records/reminders", {
      body: input,
    })
    return requireData(data, response.status, error)
  },

  async updateReminder(
    id: string,
    input: UpdateHistoricalReminderInput,
  ): Promise<HistoricalReminder> {
    const { data, error, response } = await api.PATCH(
      "/historical-records/reminders/{id}",
      {
        params: { path: { id } },
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },

  async createMedicalAppointment(
    input: CreateHistoricalMedicalAppointmentInput,
  ): Promise<HistoricalMedicalAppointment> {
    const { data, error, response } = await api.POST(
      "/historical-records/medical-appointments",
      { body: input },
    )
    return requireData(data, response.status, error)
  },

  async createPsychooncologyAppointment(
    input: CreateHistoricalPsychooncologyAppointmentInput,
  ): Promise<HistoricalPsychooncologyAppointment> {
    const { data, error, response } = await api.POST(
      "/historical-records/psychooncology-appointments",
      { body: input },
    )
    return requireData(data, response.status, error)
  },

  async updatePsychooncologyAppointment(
    id: string,
    input: UpdateHistoricalPsychooncologyAppointmentInput,
  ): Promise<HistoricalPsychooncologyAppointment> {
    const { data, error, response } = await api.PATCH(
      "/historical-records/psychooncology-appointments/{id}",
      {
        params: { path: { id } },
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },

  async createAlert(input: CreateHistoricalAlertInput): Promise<HistoricalAlert> {
    const { data, error, response } = await api.POST(
      "/historical-records/alerts",
      { body: input },
    )
    return requireData(data, response.status, error)
  },

  async updateAlert(
    id: string,
    input: UpdateHistoricalAlertInput,
  ): Promise<HistoricalAlert> {
    const { data, error, response } = await api.PATCH(
      "/historical-records/alerts/{id}",
      {
        params: { path: { id } },
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },

  async addAlertEvent(
    id: string,
    input: CreateHistoricalAlertEventInput,
  ): Promise<HistoricalAlert> {
    const { data, error, response } = await api.POST(
      "/historical-records/alerts/{id}/events",
      {
        params: { path: { id } },
        body: input,
      },
    )
    return requireData(data, response.status, error)
  },
}
