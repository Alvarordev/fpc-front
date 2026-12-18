import { describe, expect, it } from "vitest"
import { visibleQuestions } from "@/components/ds/questions"
import { DEFAULT_DRAFT, type EnrollmentDraft } from "../../_store/enrollment-store"
import { diagnosisGroups, diagnosisValues, toDiagnosis } from "./atencion/diagnosis-config"
import { buildEnrollmentPayload } from "./step-8-payload"

const CENTER = "00000000-0000-4000-8000-000000000001"

/** Paciente con dos diagnósticos oncológicos: asiste por el primero y aún no por el segundo. */
function twoDiagnosesDraft(overrides: Partial<EnrollmentDraft> = {}): EnrollmentDraft {
  return {
    ...DEFAULT_DRAFT,
    patientData: { ...DEFAULT_DRAFT.patientData, fullName: "Paciente Prueba", dni: "12345678", primaryPhone: "999888777", birthDate: "1970-01-01" },
    enrollmentMetadata: { ...DEFAULT_DRAFT.enrollmentMetadata, affiliationType: "SELF", currentlyReceivingTreatment: false, notReceivingTreatmentReason: "Aún no inicia", firstTreatmentStatus: "NO" },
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

describe("referencia del diagnóstico en enrolamiento", () => {
  const origin = "00000000-0000-4000-8000-000000000002"
  const referralDate = "2026-12-05"

  it("muestra fecha y origen con Sí, y la nota con No", () => {
    const fields = (hasReferral: string | null) =>
      visibleQuestions(diagnosisGroups(false), { hasReferral })
        .map(({ id, label, type }) => [id, label, type])

    expect(fields("yes")).toContainEqual(["referralDate", "¿Cuándo fue registrada su referencia?", "date"])
    expect(fields("yes")).toContainEqual(["referralOriginCenter", "¿Cuál es el establecimiento de origen de la referencia?", "select"])
    expect(fields("yes")).not.toContainEqual(["noReferralNote", "Nota", "textarea"])
    expect(fields("no").slice(-2)).toEqual([
      ["noReferralNote", "Nota", "textarea"],
      ["report", "¿Cuenta con informe médico de respaldo?", "yesno"],
    ])
    expect(fields(null).slice(-3).map((field) => field[1])).toEqual([
      "¿Dónde se atiende actualmente?",
      "¿Cuenta con referencia al establecimiento de salud mencionado anteriormente?",
      "¿Cuenta con informe médico de respaldo?",
    ])
  })

  it("recupera el borrador y envía solo los datos de la respuesta elegida", () => {
    const draft = twoDiagnosesDraft()
    const original = draft.diagnoses[0]
    const values = {
      ...diagnosisValues(original, false),
      currentCareCenter: CENTER,
      referralOriginCenter: origin,
      referralDate,
      noReferralNote: "Pendiente de emisión",
    }
    draft.diagnoses[0] = toDiagnosis({ ...values, hasReferral: "yes" }, original, false)
    expect(diagnosisValues(draft.diagnoses[0], false)).toMatchObject({
      currentCareCenter: CENTER, hasReferral: "yes", referralOriginCenter: origin, referralDate,
    })
    const referred = build(draft).diagnoses?.[0]
    expect(referred).toMatchObject({
      currentCareHealthCenterId: CENTER, hasReferral: true, referralOriginHealthCenterId: origin, referralDate,
    })
    expect(referred).not.toHaveProperty("noReferralNote")

    draft.diagnoses[0] = toDiagnosis({ ...values, hasReferral: "no" }, original, false)
    const withoutReferral = build(draft).diagnoses?.[0]
    expect(withoutReferral).toMatchObject({
      currentCareHealthCenterId: CENTER, hasReferral: false, noReferralNote: "Pendiente de emisión",
    })
    expect(withoutReferral).not.toHaveProperty("referralDate")
    expect(withoutReferral).not.toHaveProperty("referralOriginHealthCenterId")
  })
})

describe("primer tratamiento", () => {
  const withFirst = (firstTreatmentStatus: "YES" | "NO" | "DOES_NOT_REMEMBER" | null, firstTreatmentDate: string | null = null) => {
    const draft = twoDiagnosesDraft()
    draft.enrollmentMetadata = { ...draft.enrollmentMetadata, firstTreatmentStatus, firstTreatmentDate }
    return draft
  }

  it("envía la fecha solo con Sí", () => {
    expect(build(withFirst("YES", "2025-03-10"))).toMatchObject({ firstTreatmentStatus: "YES", firstTreatmentDate: "2025-03-10" })
    const noRecuerda = build(withFirst("DOES_NOT_REMEMBER", "2025-03-10"))
    expect(noRecuerda).toMatchObject({ firstTreatmentStatus: "DOES_NOT_REMEMBER" })
    expect(noRecuerda).not.toHaveProperty("firstTreatmentDate")
  })

  it("pide la respuesta y, con Sí, la fecha", () => {
    expect(() => build(withFirst(null))).toThrow("Indica cuándo fue su primer tratamiento")
    expect(() => build(withFirst("YES"))).toThrow("Indica la fecha del primer tratamiento")
    expect(() => build(withFirst("YES", "2999-01-01"))).toThrow("no puede ser futura")
  })
})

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

it("envía por separado el diagnóstico no oncológico y la sospecha", () => {
  const draft = twoDiagnosesDraft({
    symptomReport: {
      hasDiscomfort: true,
      hasMedicalConsultation: true,
      healthCenterId: CENTER,
      specialty: "ONCOLOGIA_MEDICA",
      appointmentGranted: true,
      grantedAppointmentDate: "2026-12-08",
      hasReferral: null,
      hasReceivedDiagnosis: true,
      nonOncologicalDiagnosis: " Melasma ",
      nonOncologicalDiagnosisDate: "2026-11-20",
      suspectedDiagnosis: " Posible melanoma ",
      suspectedDiagnosisDate: "2026-11-25",
    },
  })
  const buildSymptoms = () => buildEnrollmentPayload({
    draft,
    agentId: "agent",
    categoriaClinica: "SIGNS_AND_SYMPTOMS",
    today: "2026-12-08",
  })

  expect(buildSymptoms().symptomReport).toMatchObject({
    nonOncologicalDiagnosis: "Melasma",
    nonOncologicalDiagnosisDate: "2026-11-20",
    suspectedDiagnosis: "Posible melanoma",
    suspectedDiagnosisDate: "2026-11-25",
  })
  expect(buildSymptoms().symptomReport).not.toHaveProperty("reportedDiagnosis")
  draft.symptomReport.suspectedDiagnosisDate = undefined
  expect(buildSymptoms).toThrow("Indica la fecha del hecho del posible diagnóstico")
  draft.symptomReport.suspectedDiagnosis = ""
  expect(buildSymptoms).toThrow("Indica el posible diagnóstico oncológico")
})
