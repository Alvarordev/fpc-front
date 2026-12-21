import { describe, expect, it } from "vitest"
import { DEFAULT_DRAFT } from "../../../_store/enrollment-store"
import { validatePaciente } from "./validate"

describe("validatePaciente", () => {
  it("bloquea un documento de paciente fallecido", () => {
    const message = validatePaciente(DEFAULT_DRAFT, { state: "deceased", matchId: "p1" }, false, false)
    expect(message).toBe("Este documento es de un paciente fallecido. No se puede enrolar ni reenrolar.")
  })

  it("bloquea al fallecido aunque el borrador ya apunte a su ficha", () => {
    const draft = { ...DEFAULT_DRAFT, patientId: "p1" }
    expect(validatePaciente(draft, { state: "deceased", matchId: "p1" }, false, false)).not.toBeNull()
  })

  it("no tiene seguro asumido en un borrador nuevo", () => {
    expect(DEFAULT_DRAFT.insurance.insuranceType).toBeUndefined()
  })

  it("exige el tipo cuando se respondió que sí tiene seguro", () => {
    const draft = {
      ...DEFAULT_DRAFT,
      patientData: { ...DEFAULT_DRAFT.patientData, fullName: "Ana", birthDate: "1980-01-01", dni: "12345678", primaryPhone: "999888777" },
      primaryContactSource: "PATIENT" as const,
      insurance: { insuranceType: "" },
    }
    expect(validatePaciente(draft, { state: "none" }, false, false)).toBe("Selecciona el tipo de seguro de salud.")
  })
})
