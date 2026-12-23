import type { UserRole } from "@/types"

const STAFF = ["ADMIN", "FOUNDATION", "AGENT"] as const satisfies readonly UserRole[]
const MANAGEMENT = ["ADMIN", "FOUNDATION"] as const satisfies readonly UserRole[]
const FIELD = ["ADMIN", "AGENT"] as const satisfies readonly UserRole[]

export const ACCESS = {
  dashboard: MANAGEMENT,
  agentAgenda: ["AGENT"],
  pacientes: ["ADMIN", "FOUNDATION", "AGENT", "VOLUNTEER"],
  seguimientos: ["ADMIN", "FOUNDATION", "AGENT", "VOLUNTEER"],
  prospectos: STAFF,
  voluntarios: STAFF,
  usuarios: ["ADMIN"],
  callcenter: MANAGEMENT,
  hospitales: STAFF,
  tickets: STAFF,
  catalogos: STAFF,
  alertas: STAFF,
  incidenciasPacientes: STAFF,
  citas: FIELD,
  charlas: STAFF,
  enrolamiento: FIELD,
  cargaHistorica: ["ADMIN"],
  biblioteca: MANAGEMENT,
  agenda: ["VOLUNTEER"],
  disponibilidad: ["VOLUNTEER"],
  equipoSepa: ["VOLUNTEER"],
  asistente: STAFF,
  soporte: STAFF,
} as const satisfies Record<string, readonly UserRole[]>

export type AccessArea = keyof typeof ACCESS

export function canAccess(role: UserRole | null | undefined, area: AccessArea): boolean {
  return role != null && (ACCESS[area] as readonly UserRole[]).includes(role)
}

export function homePathFor(role: UserRole): string {
  return role === "VOLUNTEER" ? "/agenda" : "/"
}
