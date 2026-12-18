import { expect, it } from "vitest"
import type { PatientMedicalAppointment, PatientSymptomReport } from "@/api/patients"
import { enrollmentSymptomDraft } from "./clinical-symptom-draft"

// Así llega el reporte del enrolamiento: el backend movió la consulta a una cita.
const report = {
  followUpId: "fu-enrolamiento",
  hasMedicalConsultation: true,
  healthCenterId: null,
  specialty: null,
  firstConsultationDate: null,
  nextConsultationDate: null,
  hasReferral: null,
  referralNotProvidedReason: null,
} as unknown as PatientSymptomReport

const appointment = (overrides: Partial<PatientMedicalAppointment>) =>
  ({
    followUpId: "fu-enrolamiento",
    isFirstConsultation: true,
    healthCenterId: "hc-1",
    specialty: "Ginecología",
    appointmentDate: "2026-12-10",
    nextAppointmentDate: "2027-06-10",
    nextAppointmentSpecialty: "Oncología",
    hasReferralSheet: false,
    referralNotProvidedReason: "No requiere",
    ...overrides,
  }) as PatientMedicalAppointment

it("recupera la consulta médica del enrolamiento desde su cita", () => {
  expect(enrollmentSymptomDraft(report, [appointment({})])).toMatchObject({
    hasMedicalConsultation: true,
    healthCenterId: "hc-1",
    specialty: "Ginecología",
    firstConsultationDate: "2026-12-10",
    hasReferral: false,
    referralNotProvidedReason: "No requiere",
  })
})

it("no arrastra la siguiente consulta: ya está agendada desde el enrolamiento", () => {
  const draft = enrollmentSymptomDraft(report, [appointment({})])
  expect(draft.nextConsultationDate).toBeUndefined()
  expect(draft.nextConsultationSpecialty).toBeUndefined()
})

it("ignora citas de otros seguimientos y las que no son la primera consulta", () => {
  const draft = enrollmentSymptomDraft(report, [
    appointment({ followUpId: "otro" }),
    appointment({ isFirstConsultation: false }),
  ])
  expect(draft.healthCenterId).toBeUndefined()
  expect(draft.specialty).toBeUndefined()
})

it("no rellena la consulta si en el enrolamiento no la tuvo", () => {
  const draft = enrollmentSymptomDraft({ ...report, hasMedicalConsultation: false }, [appointment({})])
  expect(draft.healthCenterId).toBeUndefined()
})
