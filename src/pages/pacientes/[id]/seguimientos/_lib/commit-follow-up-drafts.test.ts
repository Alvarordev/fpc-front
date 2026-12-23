import { describe, expect, it } from "vitest"
import type { CreateFollowUpAttemptInput, FollowUp } from "@/api/follow-ups"
import type { useFollowUpDraftStore } from "../_store/follow-up-draft-store"
import { draftDiagnosisOptionId, type DiagnosisDraft, type NonOncologicalFollowUpDraft, type TreatmentDraft } from "../_components/clinical-drafts"
import { buildCompletionPayload } from "./commit-follow-up-drafts"

const followUp = { id: "fu-1", subjectPatientId: "p-1", interlocutorId: "inter-original" } as FollowUp
const attempt = { channel: "CALL" } as CreateFollowUpAttemptInput

function drafts(overrides: Partial<ReturnType<typeof useFollowUpDraftStore.getState>>) {
  return { clinical: {}, reminders: [], ...overrides } as ReturnType<typeof useFollowUpDraftStore.getState>
}

const alert = { healthCenterId: "hc", title: "Titulo", description: "Descripcion", severity: "LOW" as const, category: "OTHER" }
const nextFollowUp = { date: "2030-01-01", time: "10:00", type: "CALL" as const, purpose: "FOLLOW_UP" as const }

describe("buildCompletionPayload", () => {
  it("combina el perfil social con los beneficios y varias actividades del seguimiento", () => {
    const benefits = {
      transportationViaSepa: true,
      receivedNutritionGuide: true,
      sepaWorkshopResponse: {
        attended: true,
        workshops: [
          { name: "Cuidado en casa", occurredOn: "2026-11-20" },
          { name: "Nutrición", occurredOn: "2026-12-10" },
        ],
      },
    }
    const social = { isWorking: false }
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { benefits, social } }), nextFollowUpAgentId: undefined, attempt, notes: "" })
    expect(payload.details).toEqual({ ...social, ...benefits })
  })

  it("rechaza una asistencia sin nombre y fecha", () => {
    const benefits = { sepaWorkshopResponse: { attended: true, workshops: [{ name: " ", occurredOn: "" }] } }
    expect(() => buildCompletionPayload({ followUp, drafts: drafts({ clinical: { benefits } }), nextFollowUpAgentId: undefined, attempt, notes: "" })).toThrow(/nombre y la fecha/)
  })

  it("omite el estado interno de selección de WhatsApp", () => {
    const benefits = { sepaWhatsAppChannels: ["SEPA_PREVENIMOS" as const], sepaWhatsAppChannelsPending: false }
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { benefits } }), nextFollowUpAgentId: undefined, attempt, notes: "" })
    expect(payload.details).toEqual({ sepaWhatsAppChannels: ["SEPA_PREVENIMOS"] })
  })

  it("conserva la respuesta afirmativa cuando no se indica la cantidad de hijos", () => {
    const social = { hasChildren: true, childrenCount: null }
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { social } }), nextFollowUpAgentId: undefined, attempt, notes: "" })
    expect(payload.details).toEqual(social)
  })

  it("pide completar la cantidad de hijos si se eligió indicarla", () => {
    const social = { hasChildren: true }
    expect(() => buildCompletionPayload({ followUp, drafts: drafts({ clinical: { social } }), nextFollowUpAgentId: undefined, attempt, notes: "" })).toThrow(/cantidad de hijos/)
  })

  it("incluye el alta y el comentario de incidencias en el cierre del seguimiento", () => {
    const patientIncident = {
      careCenter: "Hospital de prueba",
      medicalRecordNumber: "HC-123",
      patientCondition: "En espera de consulta",
      lastMedicalAction: "Evaluación médica",
      context: "Consulta pendiente",
      needs: "Ayuda para programar la cita",
    }
    const patientIncidentComment = { incidentId: "inc-1", body: "Se solicitó la cita" }
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ patientIncident, patientIncidentComment }), nextFollowUpAgentId: undefined, attempt, notes: "" })
    expect(payload.patientIncident).toEqual(patientIncident)
    expect(payload.patientIncidentComment).toEqual(patientIncidentComment)
    expect(payload.alert).toBeUndefined()
  })

  it("usa el interlocutor elegido en la alerta y el siguiente seguimiento", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ alert, nextFollowUp }), nextFollowUpAgentId: "a-1", attempt, notes: "", interlocutorId: "inter-elegido" })
    expect(payload.interlocutorId).toBe("inter-elegido")
    expect(payload.alert?.interlocutorId).toBe("inter-elegido")
    expect(payload.nextFollowUp?.interlocutorId).toBe("inter-elegido")
  })

  it("cae al interlocutor del seguimiento si no se eligió otro", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ alert, nextFollowUp }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.alert?.interlocutorId).toBe("inter-original")
    expect(payload.nextFollowUp?.interlocutorId).toBe("inter-original")
  })

  it("manda la hora del siguiente seguimiento como instante con zona", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ nextFollowUp }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.nextFollowUp?.scheduledAt).toBe(new Date(2030, 0, 1, 10, 0).toISOString())
  })

  it("falla de forma explícita si hay siguiente seguimiento y no se sabe el agente", () => {
    expect(() => buildCompletionPayload({ followUp, drafts: drafts({ nextFollowUp }), nextFollowUpAgentId: undefined, attempt, notes: "" })).toThrow(/agente responsable/)
  })

  it("no exige agente si no hay siguiente seguimiento", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({}), nextFollowUpAgentId: undefined, attempt, notes: "" })
    expect(payload.nextFollowUp).toBeUndefined()
  })
})

describe("seguimiento no oncológico precargado", () => {
  const saved: NonOncologicalFollowUpDraft = { id: "no-1", diagnosticStatusEventId: "ev-1", diagnosis: "Gastritis", status: "ACTIVE", hasControls: false, treatmentFrequency: { valueMin: 1, unit: "WEEK" } as NonOncologicalFollowUpDraft["treatmentFrequency"] }

  it("no manda la actualización si el precargado no cambió", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { nonOncologicalFollowUp: { ...saved } }, nonOncologicalBaseline: saved }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.nonOncologicalFollowUpUpdate).toBeUndefined()
  })

  it("manda la actualización si el usuario cambió algo", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { nonOncologicalFollowUp: { ...saved, status: "DISCHARGED", dischargedOn: "2030-01-01" } }, nonOncologicalBaseline: saved }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.nonOncologicalFollowUpUpdate?.id).toBe("no-1")
    expect(payload.nonOncologicalFollowUpUpdate?.data.status).toBe("DISCHARGED")
  })

  it("trata null y ausente como lo mismo", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { nonOncologicalFollowUp: { ...saved, medication: null, occurredOn: undefined } }, nonOncologicalBaseline: saved }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.nonOncologicalFollowUpUpdate).toBeUndefined()
  })
})

describe("tratamientos asociados a un diagnóstico nuevo", () => {
  const diagnosis = { draftId: "dx-1", mode: "PARALLEL", diagnosis: "BREAST" } as DiagnosisDraft
  const treatment = (diagnosisId: string) => ({ mode: "PARALLEL", diagnosisId, treatmentType: "QUIMIOTERAPIA" }) as TreatmentDraft

  it("manda la referencia al borrador si el diagnóstico sigue existiendo", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { diagnoses: [diagnosis], treatments: [treatment(draftDiagnosisOptionId("dx-1"))] } }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.treatments?.[0].diagnosisDraftId).toBe("dx-1")
  })

  it("falla con un error claro si el diagnóstico nuevo fue eliminado", () => {
    expect(() => buildCompletionPayload({ followUp, drafts: drafts({ clinical: { treatments: [treatment(draftDiagnosisOptionId("dx-1"))] } }), nextFollowUpAgentId: "a-1", attempt, notes: "" })).toThrow(/ya no existe/)
  })

  it("manda el id de un diagnóstico guardado", () => {
    const payload = buildCompletionPayload({ followUp, drafts: drafts({ clinical: { treatments: [treatment("dx-real")] } }), nextFollowUpAgentId: "a-1", attempt, notes: "" })
    expect(payload.treatments?.[0].diagnosisId).toBe("dx-real")
  })
})
