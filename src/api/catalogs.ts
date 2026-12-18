import { readApiErrorMessage } from "./api-error"
import type { components } from "./schema"
import { api } from "./client"

export type CatalogItem = components["schemas"]["CatalogItemResponseDto"]
export type CatalogMerge = components["schemas"]["CatalogMergeResponseDto"]
export type CatalogKind = components["schemas"]["CreateCatalogItemDto"]["kind"]
export type CreateCatalogItemInput =
  components["schemas"]["CreateCatalogItemDto"]
export type UpdateCatalogItemInput =
  components["schemas"]["UpdateCatalogItemDto"]

export const OPEN_CATALOG_KINDS = [
  "cancer_diagnosis",
  "cancer_specific_diagnosis",
  "medical_specialty",
  "treatment_type",
  "native_language",
  "entry_source",
  "entry_sub_source",
  "country",
  "chemotherapy_route",
  "surgical_procedure",
  "complaint_outcome",
  "social_worker_outcome",
  "fissal_outcome",
  "conadis_outcome",
  "non_oncological_diagnosis",
  "access_barrier",
] as const satisfies readonly CatalogKind[]

export type OpenCatalogKind = (typeof OPEN_CATALOG_KINDS)[number]

export const CATALOG_KIND_LABELS: Record<CatalogKind, string> = {
  cancer_stage: "Estadio del cáncer",
  education_level: "Nivel educativo",
  insurance_type: "Tipo de seguro",
  eps_provider: "Proveedor EPS",
  native_language: "Lengua nativa",
  medical_specialty: "Especialidad médica",
  cancer_diagnosis: "Diagnóstico general",
  cancer_specific_diagnosis: "Diagnóstico específico",
  entry_source: "Fuente de ingreso",
  entry_sub_source: "Subfuente de ingreso",
  zone_type: "Tipo de zona",
  health_center_category: "Categoría de establecimiento",
  care_program: "Programa de atención",
  access_barrier: "Barrera de acceso",
  treatment_situation: "Situación del tratamiento",
  sepa_shelter: "Albergue SEPA",
  sepa_transport: "Transporte SEPA",
  program_dropout_reason: "Motivo de baja",
  patient_health_phase: "Fase clínica",
  patient_health_subcategory: "Subcategoría clínica",
  treatment_type: "Tipo de tratamiento",
  country: "País",
  chemotherapy_route: "Vía de quimioterapia",
  surgical_procedure: "Procedimiento quirúrgico",
  location_share_status: "Ubicación web de la vivienda",
  temporary_housing_type: "Tipo de vivienda provisional",
  alert_category: "Categoría de alerta",
  alert_derivation_entity: "Entidad de derivación de alerta",
  reenrollment_reason: "Motivo de reenrolamiento",
  companion_relationship: "Parentesco del acompañante",
  educational_talk: "Charla educativa",
  complaint_channel: "Canal de reclamo",
  complaint_outcome: "Resultado del reclamo",
  social_worker_outcome: "Resultado de asistencia social",
  fissal_outcome: "Resultado de FISSAL",
  conadis_outcome: "Resultado del trámite CONADIS",
  non_oncological_diagnosis: "Diagnóstico no oncológico",
}

/** Labels as they appear on enrollment / clinical forms, for error copy. */
export const CATALOG_FORM_FIELD_LABELS: Record<CatalogKind, string> = {
  ...CATALOG_KIND_LABELS,
  entry_source: "Punto de ingreso",
  entry_sub_source: "Cómo se enteró concretamente",
  patient_health_phase: "Categorización",
}

export const PRIORITY_CATALOG_KINDS: CatalogKind[] = [
  "cancer_diagnosis",
  "cancer_specific_diagnosis",
  "medical_specialty",
  "treatment_type",
]

export const ALL_CATALOG_KINDS: CatalogKind[] = [
  ...PRIORITY_CATALOG_KINDS,
  ...(Object.keys(CATALOG_KIND_LABELS) as CatalogKind[]).filter(
    (kind) => !PRIORITY_CATALOG_KINDS.includes(kind),
  ),
]

function catalogError(status: number, fallback: string, body?: unknown): Error {
  if (status === 403) {
    return new Error(
      "No tienes permiso para crear o modificar este catálogo. Pide al administrador que agregue la opción.",
    )
  }
  const message = readApiErrorMessage(body)
  if (message) return new Error(message)
  if (status === 409) {
    return new Error("Ya existe un ítem con ese código en este catálogo.")
  }
  return new Error(fallback)
}

export const catalogsApi = {
  async list(
    filters: { kind?: CatalogKind; includeInactive?: boolean } = {},
  ): Promise<CatalogItem[]> {
    const { data, error, response } = await api.GET("/catalogs", {
      params: { query: filters },
    })
    if (!data) {
      throw catalogError(
        response.status,
        "No se pudieron obtener los catálogos",
        error,
      )
    }
    return data
  },

  async create(input: CreateCatalogItemInput): Promise<CatalogItem> {
    const { data, error, response } = await api.POST("/catalogs", { body: input })
    if (!data) {
      throw catalogError(response.status, "No se pudo crear el ítem", error)
    }
    return data
  },

  async update(
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItem> {
    const { data, error, response } = await api.PATCH("/catalogs/{id}", {
      params: { path: { id } },
      body: input,
    })
    if (!data) {
      throw catalogError(response.status, "No se pudo actualizar el ítem", error)
    }
    return data
  },

  async archive(id: string): Promise<CatalogItem> {
    const { data, error, response } = await api.POST("/catalogs/{id}/archive", {
      params: { path: { id } },
    })
    if (!data) {
      throw catalogError(response.status, "No se pudo archivar el ítem", error)
    }
    return data
  },

  async mergeInto(id: string, targetId: string): Promise<CatalogMerge> {
    const { data, error, response } = await api.POST(
      "/catalogs/{id}/merge-into/{targetId}",
      { params: { path: { id, targetId } } },
    )
    if (!data) {
      if (response.status === 403) {
        throw new Error("Solo un administrador puede fusionar ítems.")
      }
      if (response.status === 409) {
        throw new Error("Ese ítem ya fue fusionado.")
      }
      throw catalogError(response.status, "No se pudo fusionar el ítem", error)
    }
    return data
  },

  async listMerges(): Promise<CatalogMerge[]> {
    const { data, error, response } = await api.GET("/catalogs/merges")
    if (!data) {
      throw catalogError(response.status, "No se pudo obtener el historial de fusiones", error)
    }
    return data
  },
}
