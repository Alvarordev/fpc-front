import { apiErrorFromBody } from "./api-error"
import type { components, paths } from "./schema"
import { api } from "./client"

export type MedicalAppointment = components["schemas"]["MedicalAppointmentResponseDto"]
export type CreateMedicalAppointmentInput = components["schemas"]["CreateMedicalAppointmentDto"]
export type UpdateMedicalAppointmentInput = components["schemas"]["UpdateMedicalAppointmentDto"]
export type MedicalAppointmentListFilters = NonNullable<
  paths["/medical-appointments"]["get"]["parameters"]["query"]
>

export const medicalAppointmentsApi = {
  async list(filters: Omit<MedicalAppointmentListFilters, "limit" | "offset"> = {}): Promise<MedicalAppointment[]> {
    const limit = 20
    const appointments: MedicalAppointment[] = []
    for (let offset = 0; ; offset += limit) {
      const { data, error, response } = await api.GET("/medical-appointments", { params: { query: { ...filters, limit, offset } } })
      if (!data) throw apiErrorFromBody(error, response.status, "No se pudieron obtener las citas médicas")
      appointments.push(...data.data)
      if (data.data.length < limit || appointments.length >= data.total) return appointments
    }
  },

  async create(input: CreateMedicalAppointmentInput): Promise<MedicalAppointment> {
    const { data, error, response } = await api.POST("/medical-appointments", { body: input })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudo agendar la cita médica")
    return data
  },

  async update(id: string, input: UpdateMedicalAppointmentInput): Promise<MedicalAppointment> {
    const { data, error, response } = await api.PATCH("/medical-appointments/{id}", { params: { path: { id } }, body: input })
    if (!data) throw apiErrorFromBody(error, response.status, "No se pudo actualizar la cita médica")
    return data
  },
}
