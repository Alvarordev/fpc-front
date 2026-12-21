import { describe, expect, it } from "vitest"
import { isAvailabilitySlotInFuture } from "./calendar-helpers"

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
