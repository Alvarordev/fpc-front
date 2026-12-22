import { describe, expect, it } from "vitest"
import {
  DEFAULT_DRAFT,
  type EnrollmentDraft,
} from "../../../_store/enrollment-store"
import { validateAtencion } from "./validate"

function draftWith(partial: Partial<EnrollmentDraft>): EnrollmentDraft {
  return { ...DEFAULT_DRAFT, ...partial }
}

describe("validateAtencion", () => {
  it("no exige nada sin categoría", () => {
    expect(validateAtencion(DEFAULT_DRAFT, null)).toBeNull()
  })

  it("pide el diagnóstico antes que lo demás en la rama de diagnóstico", () => {
    expect(validateAtencion(DEFAULT_DRAFT, "CANCER_DIAGNOSIS")).toBe(
      "Completa el diagnóstico 1",
    )
  })

  it("pide asistencia a consultas y luego el estado del tratamiento", () => {
    const base = draftWith({
      diagnoses: [
        { ...DEFAULT_DRAFT.diagnoses[0], diagnosis: "Cáncer de mama" },
      ],
    })
    expect(validateAtencion(base, "CANCER_DIAGNOSIS")).toBe(
      "Indica si asiste a sus consultas médicas",
    )
    const attending = draftWith({
      diagnoses: [
        {
          ...base.diagnoses[0],
          attendingConsultations: false,
          notAttendingConsultationsNote: "Sin transporte",
        },
      ],
    })
    expect(validateAtencion(attending, "CANCER_DIAGNOSIS")).toBe(
      "Indica si actualmente recibe tratamiento médico",
    )
  })

  it("pide el tipo de cada tratamiento", () => {
    const draft = draftWith({
      diagnoses: [
        { ...DEFAULT_DRAFT.diagnoses[0], diagnosis: "Cáncer de mama" },
      ],
      treatments: [
        {
          draftId: "t1",
          diagnosisRef: DEFAULT_DRAFT.diagnoses[0].draftId,
          treatmentType: "",
        },
      ],
    })
    expect(validateAtencion(draft, "CANCER_DIAGNOSIS")).toBe(
      "Completa el tipo del tratamiento 1",
    )
  })

  it("en signos y síntomas pide primero el malestar", () => {
    expect(validateAtencion(DEFAULT_DRAFT, "SIGNS_AND_SYMPTOMS")).toBe(
      "Indica si presenta algún malestar o dolor",
    )
  })

  it("en signos y síntomas acepta no haber consultado con motivo", () => {
    const draft = draftWith({
      symptomReport: {
        hasDiscomfort: true,
        hasMedicalConsultation: false,
        noMedicalConsultationReason: "Aún no pudo",
      },
    })
    expect(validateAtencion(draft, "SIGNS_AND_SYMPTOMS")).toBeNull()
  })
})
