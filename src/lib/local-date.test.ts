import { describe, expect, it } from "vitest"
import { compareDateValues, dateKeyOf, parseDateKey, toLocalDateKey, toLocalDateTimeInput } from "./local-date"

describe("toLocalDateKey", () => {
  it("usa la fecha local aunque sea casi medianoche", () => {
    expect(toLocalDateKey(new Date(2026, 0, 31, 23, 30))).toBe("2026-01-31")
  })

  it("rellena mes y dia con ceros", () => {
    expect(toLocalDateKey(new Date(2026, 11, 5))).toBe("2026-12-05")
  })
})

describe("parseDateKey", () => {
  it("interpreta YYYY-MM-DD como medianoche local", () => {
    expect(parseDateKey("2026-03-09")?.getDate()).toBe(9)
  })

  it("rechaza fechas que no existen", () => {
    expect(parseDateKey("2026-02-30")).toBeNull()
  })
})

describe("dateKeyOf", () => {
  it("deja igual una fecha sin hora", () => {
    expect(dateKeyOf("2026-03-09")).toBe("2026-03-09")
  })

  it("toma el dia local de un instante", () => {
    const instant = new Date(2026, 2, 9, 22, 15)
    expect(dateKeyOf(instant.toISOString())).toBe("2026-03-09")
  })
})

describe("compareDateValues", () => {
  it("ordena fechas y marcas de tiempo por instante", () => {
    const morning = new Date(2026, 2, 9, 8).toISOString()
    const values = [morning, "2026-03-10", "2026-03-09"]
    expect([...values].sort(compareDateValues)).toEqual(["2026-03-09", morning, "2026-03-10"])
  })

  it("manda al principio los valores vacios", () => {
    expect(compareDateValues(null, "2026-03-09")).toBe(-1)
  })
})

describe("toLocalDateTimeInput", () => {
  it("da el valor local para un input datetime-local", () => {
    expect(toLocalDateTimeInput(new Date(2026, 2, 9, 7, 5))).toBe("2026-03-09T07:05")
  })
})
