import { apiErrorFromBody } from "./api-error"
import type { components, operations } from "./schema"
import { api } from "./client"

export type Dashboard = components["schemas"]["DashboardResponseDto"]
export type DashboardQuery = NonNullable<
  operations["DashboardController_getDashboard"]["parameters"]["query"]
>
export type DashboardPopulation =
  | "all_active"
  | "active_in_period"
  | "enrolled_in_period"

export type DashboardIndicatorQuery = NonNullable<
  operations["DashboardController_getDemographics"]["parameters"]["query"]
> & {
  population?: DashboardPopulation
  department?: string
}
export type DashboardDemographics =
  components["schemas"]["DashboardDemographicsResponseDto"]
export type DashboardEpidemiology =
  components["schemas"]["DashboardEpidemiologyResponseDto"]
export type DashboardManagement =
  components["schemas"]["DashboardManagementResponseDto"]
export type DashboardProductivity =
  components["schemas"]["DashboardProductivityResponseDto"]
export type DashboardAdherence =
  components["schemas"]["DashboardAdherenceResponseDto"]
export type DashboardAbandonment =
  components["schemas"]["DashboardAbandonmentResponseDto"]
export type DashboardSatisfaction =
  components["schemas"]["DashboardSatisfactionResponseDto"]
export type DashboardProgramStatus =
  components["schemas"]["DashboardProgramStatusResponseDto"]
export type DashboardMonitoring =
  components["schemas"]["DashboardMonitoringResponseDto"]

export const dashboardApi = {
  async get(query: DashboardQuery): Promise<Dashboard> {
    const { data, error, response } = await api.GET("/dashboard", {
      params: { query },
    })
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener el dashboard")
    return data
  },
}

export const dashboardIndicatorsApi = {
  async getDemographics(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardDemographics> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/demographics",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener los indicadores demográficos")
    return data
  },

  async getEpidemiology(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardEpidemiology> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/epidemiology",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener los indicadores epidemiológicos")
    return data
  },

  async getManagement(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardManagement> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/management",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener los indicadores de gestión")
    return data
  },

  async getProductivity(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardProductivity> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/productivity",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener los indicadores de productividad")
    return data
  },

  async getAdherence(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardAdherence> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/adherence",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener los indicadores de adherencia")
    return data
  },

  async getAbandonment(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardAbandonment> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/abandonment",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener los indicadores de abandono")
    return data
  },

  async getProgramStatus(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardProgramStatus> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/program-status",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener el estado del programa")
    return data
  },

  async getMonitoring(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardMonitoring> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/monitoring",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener el monitoreo")
    return data
  },

  async getSatisfaction(
    query: DashboardIndicatorQuery,
  ): Promise<DashboardSatisfaction> {
    const { data, error, response } = await api.GET(
      "/dashboard/indicators/satisfaction",
      { params: { query } },
    )
    if (!data)
      throw apiErrorFromBody(error, response.status, "No se pudo obtener la satisfacción")
    return data
  },
}
