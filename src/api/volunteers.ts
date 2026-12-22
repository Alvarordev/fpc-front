import { readApiErrorMessage } from "./api-error"
import type { components } from "./schema"
import { api } from "./client"

export type Volunteer = components["schemas"]["VolunteerResponseDto"]
export type VolunteerAvailability =
  components["schemas"]["VolunteerAvailabilityResponseDto"]
export type OperationalVolunteerAvailability = Omit<
  VolunteerAvailability,
  "startTime" | "endTime"
> & {
  startTime: string
  endTime: string
}
export type CreateVolunteerInput = components["schemas"]["CreateVolunteerDto"]
export type UpdateVolunteerInput = components["schemas"]["UpdateVolunteerDto"]
export type CreateAvailabilityInput =
  components["schemas"]["CreateVolunteerAvailabilityDto"]
export type CreateRecurringAvailabilityInput =
  components["schemas"]["CreateRecurringAvailabilityDto"]
export type RecurringAvailability =
  components["schemas"]["RecurringAvailabilityResponseDto"]
export type RemoveRecurrence =
  components["schemas"]["RemoveRecurrenceResponseDto"]

class VolunteersApiError extends Error {
  readonly status: number

  constructor(status: number, body: unknown, fallback: string) {
    super(readApiErrorMessage(body) ?? fallback)
    this.name = "VolunteersApiError"
    this.status = status
  }
}

export const volunteersApi = {
  async list(): Promise<Volunteer[]> {
    const { data, error, response } = await api.GET("/volunteers")

    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo obtener la lista de voluntarios",
    )
    return data
  },

  async me(): Promise<Volunteer> {
    const { data, error, response } = await api.GET("/volunteers/me")

    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo obtener tu perfil de voluntario",
    )
    return data
  },

  async listAvailability(
    volunteerId: string,
  ): Promise<OperationalVolunteerAvailability[]> {
    const { data, error, response } = await api.GET(
      "/volunteers/{volunteerId}/availability",
      {
        params: { path: { volunteerId } },
      },
    )

    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo obtener la disponibilidad de psicooncología",
    )
    return data.filter(
      (slot): slot is OperationalVolunteerAvailability =>
        slot.startTime !== null && slot.endTime !== null,
    )
  },

  async create(input: CreateVolunteerInput): Promise<Volunteer> {
    const { data, error, response } = await api.POST("/volunteers", { body: input })
    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo crear el voluntario",
    )
    return data
  },

  async update(id: string, input: UpdateVolunteerInput): Promise<Volunteer> {
    const { data, error, response } = await api.PATCH("/volunteers/{id}", {
      params: { path: { id } },
      body: input,
    })
    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo actualizar el voluntario",
    )
    return data
  },

  async createAvailability(
    volunteerId: string,
    input: CreateAvailabilityInput,
  ): Promise<VolunteerAvailability> {
    const { data, error, response } = await api.POST(
      "/volunteers/{volunteerId}/availability",
      { params: { path: { volunteerId } }, body: input },
    )
    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo crear la disponibilidad",
    )
    return data
  },

  async createAvailabilityBatch(
    volunteerId: string,
    slots: CreateAvailabilityInput[],
  ): Promise<VolunteerAvailability[]> {
    const { data, error, response } = await api.POST(
      "/volunteers/{volunteerId}/availability/batch",
      { params: { path: { volunteerId } }, body: { slots } },
    )
    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo crear la disponibilidad",
    )
    return data
  },

  async deleteAvailability(volunteerId: string, id: string): Promise<void> {
    const { error, response } = await api.DELETE(
      "/volunteers/{volunteerId}/availability/{id}",
      { params: { path: { volunteerId, id } } },
    )
    if (!response.ok) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo eliminar la disponibilidad",
    )
  },

  async createRecurringAvailability(
    volunteerId: string,
    input: CreateRecurringAvailabilityInput,
  ): Promise<RecurringAvailability> {
    const { data, error, response } = await api.POST(
      "/volunteers/{volunteerId}/availability/recurring",
      { params: { path: { volunteerId } }, body: input },
    )
    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo crear la disponibilidad recurrente",
    )
    return data
  },

  async deleteRecurrence(
    volunteerId: string,
    recurrenceId: string,
  ): Promise<RemoveRecurrence> {
    const { data, error, response } = await api.DELETE(
      "/volunteers/{volunteerId}/availability/recurrences/{recurrenceId}",
      { params: { path: { volunteerId, recurrenceId } } },
    )
    if (!data) throw new VolunteersApiError(
      response.status,
      error,
      "No se pudo eliminar la serie de disponibilidad",
    )
    return data
  },
}
