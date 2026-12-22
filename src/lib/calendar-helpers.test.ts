import { describe, expect, it } from "vitest"
import { formatAppointmentTimeRange, isAvailabilitySlotInFuture } from "./calendar-helpers"

describe("isAvailabilitySlotInFuture", () => {
  const slot = { date: "2026-12-21", startTime: "21:00:00" }

  it("trata el horario del voluntario como hora de Lima, igual que el backend", () => {
    const at1600Lima = new Date("2026-12-21T21:05:00Z")
    expect(isAvailabilitySlotInFuture(slot, at1600Lima)).toBe(true)
  })

  it("lo da por vencido cuando ya empezó en Lima", () => {
    const at2101Lima = new Date("2026-12-22T02:01:00Z")
    expect(isAvailabilitySlotInFuture(slot, at2101Lima)).toBe(false)
  })
})

describe("formatAppointmentTimeRange", () => {
  it("suma 30 minutos al inicio", () => {
    expect(formatAppointmentTimeRange("09:00:00")).toBe("09:00 - 09:30")
    expect(formatAppointmentTimeRange("9:45")).toBe("09:45 - 10:15")
  })

  it("da la vuelta a medianoche", () => {
    expect(formatAppointmentTimeRange("23:45")).toBe("23:45 - 00:15")
  })

  it("devuelve null sin hora y el texto original si no se entiende", () => {
    expect(formatAppointmentTimeRange(null)).toBeNull()
    expect(formatAppointmentTimeRange("tarde")).toBe("tarde")
  })
})
