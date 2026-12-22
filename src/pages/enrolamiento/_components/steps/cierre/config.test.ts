import { describe, expect, it } from "vitest"
import { endsBeforeStart, validateCierre } from "./config"
import { validateInicio } from "../inicio/config"

describe("horas del enrolamiento", () => {
  it("detecta una hora de fin anterior a la de inicio", () => {
    expect(endsBeforeStart("10:30", "10:00")).toBe(true)
    expect(endsBeforeStart("10:30", "10:30")).toBe(false)
    expect(endsBeforeStart("10:30", "11:00")).toBe(false)
    expect(endsBeforeStart(null, "11:00")).toBe(false)
    expect(endsBeforeStart("10:30", undefined)).toBe(false)
  })

  it("el cierre avisa que la hora de fin debe ser posterior", () => {
    expect(validateCierre({ startTime: "10:30", endTime: "10:00", agent: "a" }, false)).toBe(
      "La hora de fin debe ser posterior a la hora de inicio",
    )
    expect(validateCierre({ startTime: "10:00", endTime: "10:30", agent: "a" }, false)).toBeNull()
  })

  it("la fecha histórica no puede ser futura", () => {
    expect(validateInicio({ historicalDate: "2999-01-01" }, true)).toBe(
      "La fecha real de enrolamiento no puede ser futura",
    )
    expect(validateInicio({ historicalDate: "2020-01-01" }, true)).toBeNull()
    expect(validateInicio({ historicalDate: "2999-01-01" }, false)).toBeNull()
  })
})
