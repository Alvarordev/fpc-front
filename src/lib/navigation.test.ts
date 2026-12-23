import { describe, expect, it } from "vitest"
import type { UserRole } from "@/types"
import { ACCESS, canAccess, type AccessArea } from "./permissions"
import { navConfig, pageTitle } from "./navigation"

const ROLES: UserRole[] = ["ADMIN", "FOUNDATION", "AGENT", "VOLUNTEER"]

const AREA_BY_PATH: Record<string, AccessArea> = {
  "/pacientes": "pacientes",
  "/prospectos": "prospectos",
  "/voluntarios": "voluntarios",
  "/usuarios": "usuarios",
  "/callcenter": "callcenter",
  "/hospitales": "hospitales",
  "/tickets": "tickets",
  "/catalogos": "catalogos",
  "/alertas": "alertas",
  "/incidencias-pacientes": "incidenciasPacientes",
  "/citas": "citas",
  "/charlas": "charlas",
  "/enrolamiento": "enrolamiento",
  "/carga-historica": "cargaHistorica",
  "/biblioteca": "biblioteca",
  "/agenda": "agenda",
  "/disponibilidad": "disponibilidad",
  "/equipo-sepa": "equipoSepa",
}

describe("menú y permisos", () => {
  it.each(ROLES)("el menú de %s sólo enlaza pantallas a las que tiene acceso", (role) => {
    for (const item of navConfig[role].flatMap((group) => group.items)) {
      if (item.url === "/") {
        expect(canAccess(role, "dashboard") || canAccess(role, "agentAgenda")).toBe(true)
        continue
      }
      expect(AREA_BY_PATH[item.url], item.url).toBeDefined()
      expect(canAccess(role, AREA_BY_PATH[item.url]), `${role} → ${item.url}`).toBe(true)
    }
  })

  it("FOUNDATION ve Hospitales en su menú", () => {
    expect(navConfig.FOUNDATION.flatMap((group) => group.items).some((item) => item.url === "/hospitales")).toBe(true)
  })

  it("todas las áreas declaran al menos un rol", () => {
    for (const roles of Object.values(ACCESS)) expect(roles.length).toBeGreaterThan(0)
  })
})

describe("pageTitle", () => {
  it("usa el nombre del menú de cada rol para el inicio", () => {
    expect(pageTitle("/", "AGENT")).toBe("Mi agenda")
    expect(pageTitle("/", "ADMIN")).toBe("Dashboard")
  })

  it("usa el nombre del menú del rol cuando existe", () => {
    expect(pageTitle("/pacientes", "VOLUNTEER")).toBe("Mis Pacientes")
    expect(pageTitle("/pacientes", "ADMIN")).toBe("Pacientes")
  })

  it("no inventa un título para rutas desconocidas", () => {
    expect(pageTitle("/no-existe", "ADMIN")).toBe("")
  })
})
