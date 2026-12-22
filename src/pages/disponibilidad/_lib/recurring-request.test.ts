import { describe, expect, it } from "vitest"
import { recurringBlockError, recurringEndDate, recurringRequest } from "./recurring-request"

describe("disponibilidad recurrente", () => {
  it("exige horas completas, fin posterior e inicio y un máximo de 12 horas", () => {
    expect(recurringBlockError("15:00", "17:00")).toBeNull()
    expect(recurringBlockError("15:00", "15:00")).toMatch(/posterior/)
    expect(recurringBlockError("15:00", "16:30")).toMatch(/horas completas/)
    expect(recurringBlockError("06:00", "19:00")).toMatch(/12 horas/)
  })

  it("cubre exactamente las semanas pedidas desde hoy", () => {
    expect(recurringEndDate(1, "2026-12-22")).toBe("2026-12-28")
    expect(recurringEndDate(4, "2026-12-22")).toBe("2027-01-18")
  })

  it("arma el pedido de la serie para el servidor", () => {
    expect(recurringRequest([3, 1], "15:00", "17:00", 2, "2026-12-22")).toEqual({
      daysOfWeek: [1, 3],
      startTime: "15:00",
      hours: 2,
      startDate: "2026-12-22",
      endDate: "2027-01-04",
    })
  })
})
