import { describe, expect, it } from "vitest"
import { DEFAULT_DRAFT, type EnrollmentDraft } from "../../_store/enrollment-store"
import { buildEnrollmentPayload } from "./step-8-payload"

const CENTER = "00000000-0000-4000-8000-000000000001"

/** Paciente con dos diagnósticos oncológicos: asiste por el primero y aún no por el segundo. */
function twoDiagnosesDraft(overrides: Partial<EnrollmentDraft> = {}): EnrollmentDraft {
  return {
    ...DEFAULT_DRAFT,
    patientData: { ...DEFAULT_DRAFT.patientData, fullName: "Paciente Prueba", dni: "12345678", primaryPhone: "999888777", birthDate: "1970-01-01" },
    enrollmentMetadata: { ...DEFAULT_DRAFT.enrollmentMetadata, affiliationType: "SELF", currentlyReceivingTreatment: false, notReceivingTreatmentReason: "Aún no inicia" },
    insurance: { ...DEFAULT_DRAFT.insurance, insuranceType: "SIS" },
    diagnoses: [
      { draftId: "dx-mama", diagnosis: "MAMA", isCurrent: true, attendingConsultations: true },
      { draftId: "dx-colon", diagnosis: "COLON", isCurrent: true, attendingConsultations: false, notAttendingConsultationsNote: "Aún no tiene cita" },
    ],
    medicalAppointments: [
      { diagnosisRef: "dx-mama", healthCenterId: CENTER, specialty: "ONCOLOGIA_MEDICA", nextAppointmentDate: "2026-12-14" },
    ],
    ...overrides,
  }
}

function build(draft: EnrollmentDraft) {
  return buildEnrollmentPayload({ draft, agentId: "agent", categoriaClinica: "CANCER_DIAGNOSIS", today: "2026-12-08" })
}

describe("consultas médicas por diagnóstico", () => {
  it("envía la asistencia en cada diagnóstico y una consulta por cada uno al que asiste", () => {
    const payload = build(twoDiagnosesDraft())
    expect(payload.diagnoses?.map((item) => [item.clientRef, item.attendingConsultations, item.notAttendingConsultationsNote])).toEqual([
      ["dx-mama", true, undefined],
      ["dx-colon", false, "Aún no tiene cita"],
    ])
    expect(payload.medicalAppointments).toEqual([
      expect.objectContaining({ diagnosisRef: "dx-mama", healthCenterId: CENTER, specialty: "ONCOLOGIA_MEDICA", nextAppointmentDate: "2026-12-14" }),
    ])
  })

  it("dos diagnósticos pueden tener consulta en la misma especialidad", () => {
    const draft = twoDiagnosesDraft()
    draft.diagnoses[1] = { ...draft.diagnoses[1], attendingConsultations: true, notAttendingConsultationsNote: null }
    draft.medicalAppointments.push({ diagnosisRef: "dx-colon", healthCenterId: CENTER, specialty: "ONCOLOGIA_MEDICA" })
    expect(build(draft).medicalAppointments?.map((item) => item.diagnosisRef)).toEqual(["dx-mama", "dx-colon"])
  })

  it("pide la respuesta, la nota o el establecimiento de cada diagnóstico", () => {
    const missingAnswer = twoDiagnosesDraft()
    missingAnswer.diagnoses[1] = { ...missingAnswer.diagnoses[1], attendingConsultations: undefined }
    expect(() => build(missingAnswer)).toThrow("Indica si asiste a sus consultas médicas del diagnóstico 2")

    const missingNote = twoDiagnosesDraft()
    missingNote.diagnoses[1] = { ...missingNote.diagnoses[1], notAttendingConsultationsNote: " " }
    expect(() => build(missingNote)).toThrow("Indica por qué no asiste a consultas médicas del diagnóstico 2")

    expect(() => build(twoDiagnosesDraft({ medicalAppointments: [] }))).toThrow("Indica el establecimiento de las consultas médicas del diagnóstico 1")
  })
})
