import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { validateScheduleFollowUp } from "./schedule-follow-up-schema"

const valid = { type: "CALL", purpose: "FOLLOW_UP", date: "2026-06-15", time: "10:00" }

describe("validateScheduleFollowUp", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 15, 9, 0, 0))
  })
  afterEach(() => vi.useRealTimers())

  it("acepta un seguimiento futuro", () => {
    expect(validateScheduleFollowUp(valid)).toBeUndefined()
  })

  it("pide la fecha y la hora", () => {
    expect(validateScheduleFollowUp({ ...valid, date: null })).toBe("Elige la fecha")
    expect(validateScheduleFollowUp({ ...valid, time: null })).toBe("Elige la hora")
  })

  it("pide canal y motivo", () => {
    expect(validateScheduleFollowUp({ ...valid, type: null })).toBe("Elige el canal y el motivo")
    expect(validateScheduleFollowUp({ ...valid, purpose: "" })).toBe("Elige el canal y el motivo")
  })

  it("rechaza fecha y hora pasadas o iguales a ahora", () => {
    expect(validateScheduleFollowUp({ ...valid, time: "08:00" })).toBe("La fecha y hora deben ser futuras")
    expect(validateScheduleFollowUp({ ...valid, time: "09:00" })).toBe("La fecha y hora deben ser futuras")
    expect(validateScheduleFollowUp({ ...valid, date: "2026-06-14" })).toBe("La fecha y hora deben ser futuras")
  })

  it("calcula hoy al validar", () => {
    vi.setSystemTime(new Date(2026, 5, 16, 9, 0, 0))
    expect(validateScheduleFollowUp(valid)).toBe("La fecha y hora deben ser futuras")
  })
})
