import { describe, expect, it } from "vitest"
import { appointmentScheduleIssue, clearableValue } from "./appointment-rules"

const now = new Date(2026, 11, 22, 10, 15)

describe("appointmentScheduleIssue", () => {
  const issue = (date: string, time: string) => appointmentScheduleIssue({ date, time, now })

  it("exige fecha y hora porque el recordatorio se calcula con ellas", () => {
    expect(issue("", "")).toMatchObject({ field: "date" })
    expect(issue("", "09:00")).toMatchObject({ field: "date" })
    expect(issue("2026-12-23", "")).toMatchObject({ field: "time" })
    expect(issue("2026-12-23", "09:00")).toBeNull()
  })

  it("rechaza fechas pasadas aunque falte la hora", () => {
    expect(issue("2026-12-21", "")?.message).toMatch(/pasada/)
    expect(issue("2026-12-21", "09:00")).toMatchObject({ field: "date" })
  })

  it("rechaza hoy con hora ya pasada y acepta hoy con hora futura", () => {
    expect(issue("2026-12-22", "10:00")).toMatchObject({ field: "time" })
    expect(issue("2026-12-22", "10:30")).toBeNull()
  })
})

describe("clearableValue", () => {
  it("no manda nada si no cambió", () => {
    expect(clearableValue("INEN", "INEN")).toBeUndefined()
    expect(clearableValue(null, "")).toBeUndefined()
    expect(clearableValue(undefined, "  ")).toBeUndefined()
  })

  it("manda null si se vació un campo que tenía valor", () => {
    expect(clearableValue("INEN", "")).toBeNull()
    expect(clearableValue("2026-12-30", "")).toBeNull()
  })

  it("manda el valor nuevo si cambió", () => {
    expect(clearableValue("INEN", " Rebagliati ")).toBe("Rebagliati")
    expect(clearableValue(null, "Algo")).toBe("Algo")
  })
})
