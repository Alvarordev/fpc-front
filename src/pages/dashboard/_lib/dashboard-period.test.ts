import { describe, expect, it } from "vitest"
import { hasCustomRange } from "./dashboard-filters"
import { yearOptions } from "./dashboard-period"

const today = new Date(2026, 9, 29)

describe("yearOptions", () => {
  it("mantiene los años posteriores al elegido", () => {
    expect(yearOptions(2023, today).slice(0, 4)).toEqual([2026, 2025, 2024, 2023])
  })

  it("llega hasta los años de la carga histórica", () => {
    expect(yearOptions(2026, today)).toContain(2019)
    expect(yearOptions(2026, today).at(-1)).toBe(2015)
  })

  it("agrega un año fuera de la ventana para que tenga etiqueta", () => {
    expect(yearOptions(2010, today)).toContain(2010)
    expect(yearOptions(2010, today)[0]).toBe(2026)
  })
})

describe("hasCustomRange", () => {
  it("solo aplica rangos completos y en orden", () => {
    expect(hasCustomRange({ from: "2026-01-01", to: "" })).toBe(false)
    expect(hasCustomRange({ from: "2026-05-01", to: "2026-01-01" })).toBe(false)
    expect(hasCustomRange({ from: "2026-01-01", to: "2026-01-01" })).toBe(true)
  })
})

describe("summaryQuery", () => {
  it("manda el rango propio con `to` exclusivo", async () => {
    const { defaultDashboardFilters, summaryQuery } = await import("./dashboard-filters")
    const filters = { ...defaultDashboardFilters(today), from: "2026-03-01", to: "2026-03-31" }
    expect(summaryQuery(filters)).toMatchObject({ from: "2026-03-01", to: "2026-04-01" })
  })

  it("sin rango completo usa solo el periodo", async () => {
    const { defaultDashboardFilters, summaryQuery } = await import("./dashboard-filters")
    const query = summaryQuery({ ...defaultDashboardFilters(today), from: "2026-03-01" })
    expect(query).not.toHaveProperty("from")
  })
})

describe("summaryQuery con filtros", () => {
  it("manda los mismos filtros de pacientes que los indicadores", async () => {
    const { defaultDashboardFilters, summaryQuery } = await import("./dashboard-filters")
    const query = summaryQuery({
      ...defaultDashboardFilters(today),
      department: "LIMA",
      agentId: "a1",
    })
    expect(query).toMatchObject({ department: "LIMA", agentId: "a1", period: "year" })
    expect(query).not.toHaveProperty("healthCenterId")
  })
})
