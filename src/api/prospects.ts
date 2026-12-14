import { api } from "./client"
import { apiErrorFromBody } from "./api-error"
import type { components, paths } from "./schema"
type Schema = components["schemas"]
export type Prospect = Schema["ProspectDetail"]
export type Action = Schema["ProspectAction"]
export type NewProspect = Schema["NewProspect"]
export type Referral = Schema["ReferralRow"]
export type Filters = NonNullable<
  paths["/prospects"]["get"]["parameters"]["query"]
>
function unwrap<T>({
  data,
  error,
  response,
}: {
  data?: T
  error?: unknown
  response: Response
}): T {
  if (!data)
    throw apiErrorFromBody(
      error,
      response.status,
      "No se pudo completar la operación.",
    )
  return data
}
export const prospectsApi = {
  list: async (query: Filters) =>
    unwrap(await api.GET("/prospects", { params: { query } })),
  detail: async (id: string) =>
    unwrap(await api.GET("/prospects/{id}", { params: { path: { id } } })),
  create: async (body: NewProspect) =>
    unwrap(await api.POST("/prospects", { body })),
  act: async (id: string, body: Action) =>
    unwrap(
      await api.POST("/prospects/{id}/actions", {
        body,
        params: { path: { id } },
      }),
    ),
  add: async (id: string, body: Schema["AddReferral"]) =>
    unwrap(
      await api.POST("/prospects/{id}/referrals", {
        body,
        params: { path: { id } },
      }),
    ),
}
