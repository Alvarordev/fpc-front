import { localDateTimeToIso } from "@/lib/local-date"
import type { CompleteFollowUpInput, CreateFollowUpAttemptInput, CreateReenrollmentInput, FollowUp } from "@/api/follow-ups"
import type { CreatePatientTreatmentInput, PatientDetailsInput, UpdatePatientDiagnosisInput } from "@/api/patients"
import { toDurationInput } from "@/types/duration"
import { fixedWaitTime } from "@/types/wait-time-recall"
import { draftDiagnosisIdFromOption, isDraftDiagnosisOptionId, orphanTreatmentDrafts, withoutUnchangedNonOncological, type DiagnosisDraft, type TreatmentDraft } from "../_components/clinical-drafts"
import { useFollowUpDraftStore } from "../_store/follow-up-draft-store"


function diagnosisWaitTime(draft: DiagnosisDraft) {
  const wait = draft.remembersWaitTimeForDiagnosis === false
    ? fixedWaitTime(draft.waitTimeRecall)
    : draft.waitTimeForDiagnosisManuallyEdited
      ? toDurationInput(draft.waitTimeForDiagnosis)
      : draft.firstSymptomsDate && draft.diagnosisDate
        ? undefined
        : toDurationInput(draft.waitTimeForDiagnosis)
  if (draft.remembersWaitTimeForDiagnosis !== false && draft.waitTimeForDiagnosis?.valueMin !== undefined && !wait)
    throw new Error("Completa correctamente el tiempo de espera para el diagnóstico")
  return wait
}

export function diagnosisCorrectionInput(draft: DiagnosisDraft, followUpId: string): UpdatePatientDiagnosisInput {
  if (!draft.changeReason?.trim()) throw new Error("Indica el motivo de la corrección del diagnóstico")
  return {
    followUpId,
    changeReason: draft.changeReason,
    diagnosis: draft.diagnosis,
    specificDiagnosis: draft.specificDiagnosis ?? null,
    cancerStage: draft.cancerStage ?? null,
    diagnosisDate: draft.diagnosisDate ?? null,
    firstSymptomsDate: draft.firstSymptomsDate ?? null,
    healthCenterId: draft.healthCenterId ?? null,
    referredHealthCenterId: draft.referredHealthCenterId ?? null,
    hasReferral: draft.hasReferral ?? null,
    diagnosisSpecialty: draft.diagnosisSpecialty ?? null,
    symptomLeadingToCheckup: draft.symptomLeadingToCheckup ?? null,
    diseaseEvolution: draft.diseaseEvolution ?? null,
    isSepaActiveReferral: draft.isSepaActiveReferral ?? null,
    hasMedicalReport: draft.hasMedicalReport,
    waitTimeForDiagnosis: diagnosisWaitTime(draft),
  }
}

export function treatmentCreateInput(treatmentDraft: TreatmentDraft, diagnosisId: string, followUpId: string): CreatePatientTreatmentInput {
  if (treatmentDraft.mode === "REPLACE" && !treatmentDraft.seriesId) {
    throw new Error("Selecciona el tratamiento que deseas actualizar")
  }
  const isSurgery = treatmentDraft.treatmentType === "CIRUGIA"
  const normalizedFrequency = isSurgery ? undefined : toDurationInput(treatmentDraft.treatmentFrequency)
  if (!isSurgery && treatmentDraft.treatmentFrequency && !normalizedFrequency) {
    throw new Error("Completa correctamente la frecuencia del tratamiento")
  }

  const normalizedMedications = treatmentDraft.medications?.map(
    (medication) => ({
      ...medication,
      frequency: toDurationInput(medication.frequency),
    }),
  )

  return {
    diagnosisId,
    treatmentType: treatmentDraft.treatmentType,
    followUpId: followUpId,
    seriesId:
      treatmentDraft.mode === "REPLACE"
        ? treatmentDraft.seriesId
        : undefined,
    isReferred: treatmentDraft.isReferred,
    sourceHealthCenterId: treatmentDraft.sourceHealthCenterId,
    receivingHealthCenterId: treatmentDraft.receivingHealthCenterId,
    startDate: treatmentDraft.startDate,
    endDate: treatmentDraft.endDate,
    changeReason: treatmentDraft.changeReason,
    notReceivingReason: treatmentDraft.notReceivingReason,
    ...(isSurgery
      ? { operationName: treatmentDraft.operationName }
      : {
          careProgram: treatmentDraft.careProgram,
          scheduledSessions: treatmentDraft.scheduledSessions,
          completedSessions: treatmentDraft.completedSessions,
          treatmentFrequency: normalizedFrequency,
        }),
    ...(treatmentDraft.treatmentType === "QUIMIOTERAPIA"
      ? { chemotherapyRoute: treatmentDraft.chemotherapyRoute }
      : {}),
    receivesTeleconsultation: treatmentDraft.receivesTeleconsultation,
    teleconsultationNote:
      treatmentDraft.receivesTeleconsultation === true
        ? treatmentDraft.teleconsultationNote
        : undefined,
    teleconsultationSpecialties:
      treatmentDraft.receivesTeleconsultation === true
        ? treatmentDraft.teleconsultationSpecialties
        : undefined,
    treatmentSituation: treatmentDraft.treatmentSituation,
    treatmentAbandonmentReason:
      treatmentDraft.treatmentSituation === "ABANDONADO"
        ? treatmentDraft.treatmentAbandonmentReason
        : undefined,
    interruptionReason: treatmentDraft.interruptionReason,
    interruptionReasonOther: treatmentDraft.interruptionReasonOther,
    treatmentViaSepa: treatmentDraft.treatmentViaSepa,
    hormonalTreatmentCompleted: treatmentDraft.hormonalTreatmentCompleted,
    accessBarrierCode: treatmentDraft.accessBarrierCode,
    accessBarrierOther: treatmentDraft.accessBarrierOther,
    orientedRegardingBarriers: treatmentDraft.orientedRegardingBarriers,
    hasLatestPrescription: treatmentDraft.hasLatestPrescription,
    latestPrescriptionDate: treatmentDraft.latestPrescriptionDate,
    ...(normalizedMedications?.length
      ? { medications: normalizedMedications }
      : {}),
  }
}

type PayloadInput = {
  followUp: FollowUp
  drafts: ReturnType<typeof useFollowUpDraftStore.getState>
  nextFollowUpAgentId: string | undefined
  attempt: CreateFollowUpAttemptInput
  reenrollment?: CreateReenrollmentInput
  notes: string
  interlocutorId?: string
}

function symptomReportInput(draft: NonNullable<ClinicalDraftsOf["symptomReport"]>, followUpId: string) {
  const { symptomDuration, symptomFrequency, diagnosisSearchDuration, reportedTreatmentFrequency, ...rest } = draft
  const normalizedDuration = toDurationInput(symptomDuration)
  const normalizedFrequency = toDurationInput(symptomFrequency)
  const normalizedDiagnosisSearchDuration = toDurationInput(diagnosisSearchDuration)
  const normalizedReportedTreatmentFrequency = toDurationInput(reportedTreatmentFrequency)
  if (symptomDuration?.valueMin !== undefined && !normalizedDuration)
    throw new Error("Completa correctamente la duración de los síntomas")
  if (symptomFrequency?.valueMin !== undefined && !normalizedFrequency)
    throw new Error("Completa correctamente la frecuencia de los síntomas")
  if (diagnosisSearchDuration?.valueMin !== undefined && !normalizedDiagnosisSearchDuration)
    throw new Error("Completa correctamente el tiempo de búsqueda")
  if (reportedTreatmentFrequency?.valueMin !== undefined && !normalizedReportedTreatmentFrequency)
    throw new Error("Completa correctamente la frecuencia del tratamiento")
  return {
    ...rest,
    symptomDuration: normalizedDuration,
    symptomFrequency: normalizedFrequency,
    diagnosisSearchDuration: normalizedDiagnosisSearchDuration,
    reportedTreatmentFrequency: normalizedReportedTreatmentFrequency,
    followUpId,
  }
}

type ClinicalDraftsOf = ReturnType<typeof useFollowUpDraftStore.getState>["clinical"]

function diagnosticStatusInput(draft: NonNullable<ClinicalDraftsOf["diagnosticStatus"]>, followUpId: string): CompleteFollowUpInput["diagnosticStatus"] {
  if (draft.status === "CONFIRMED" && !draft.diagnosis?.trim()) throw new Error("Indica el diagnóstico formal")
  if (draft.status === "SUSPECTED" && !draft.suspectedDiagnosis?.trim()) throw new Error("Indica el posible diagnóstico")
  return {
    status: draft.status,
    followUpId,
    ...(draft.status === "CONFIRMED"
      ? {
          diagnosis: {
            diagnosis: draft.diagnosis!.trim(),
            mode: "PARALLEL",
            ...(draft.diagnosisDate ? { diagnosisDate: draft.diagnosisDate } : {}),
          },
          healthSubcategory: draft.healthSubcategory ?? "ACTIVE_TREATMENT",
        }
      : {}),
    ...(draft.status === "SUSPECTED" ? { suspectedDiagnosis: draft.suspectedDiagnosis!.trim() } : {}),
    supportedBySepa: draft.supportedBySepa,
    notes: draft.notes?.trim() || undefined,
    ...(draft.factDate ? { factDate: draft.factDate } : {}),
  } as CompleteFollowUpInput["diagnosticStatus"]
}

function nonOncologicalInput(record: NonNullable<ClinicalDraftsOf["nonOncologicalFollowUp"]>, followUpId: string, diagnosticStatusEventId: string | undefined) {
  const treatmentFrequency = toDurationInput(record.treatmentFrequency)
  const controlPeriodicity = toDurationInput(record.controlPeriodicity)
  if (record.treatmentFrequency?.valueMin !== undefined && !treatmentFrequency)
    throw new Error("Completa correctamente la frecuencia del tratamiento")
  if (record.controlPeriodicity?.valueMin !== undefined && !controlPeriodicity)
    throw new Error("Completa correctamente la periodicidad de controles")
  return {
    diagnosis: record.diagnosis.trim(),
    followUpId,
    diagnosticStatusEventId,
    occurredOn: record.occurredOn || undefined,
    receivesTreatment: record.receivesTreatment,
    treatmentName: record.receivesTreatment === false ? undefined : record.treatmentName,
    medication: record.receivesTreatment === false ? undefined : record.medication,
    treatmentFrequency,
    hasControls: record.hasControls,
    controlSpecialty: record.hasControls === true ? record.controlSpecialty : undefined,
    controlPeriodicity,
    status: record.status,
    dischargedOn: record.dischargedOn,
    dischargeReason: record.dischargeReason,
  }
}

export function buildCompletionPayload({ followUp, drafts, nextFollowUpAgentId, attempt, reenrollment, notes, interlocutorId }: PayloadInput): CompleteFollowUpInput {
  const followUpId = followUp.id
  const { alert: alertDraft, psico: psicoDraft, nextFollowUp: nextFollowUpDraft, reminders: reminderDrafts } = drafts
  const clinicalDrafts = withoutUnchangedNonOncological(drafts.clinical, drafts.nonOncologicalBaseline)
  const payload: CompleteFollowUpInput = { attempt, completedAt: new Date().toISOString(), notes, ...(interlocutorId ? { interlocutorId } : {}) }

  const details: PatientDetailsInput = { ...clinicalDrafts.details, ...clinicalDrafts.social }
  if (Object.keys(details).length > 0) payload.details = details

  const diagnosisCorrections: NonNullable<CompleteFollowUpInput["diagnosisCorrections"]> = []
  const newDiagnoses: NonNullable<CompleteFollowUpInput["diagnoses"]> = []
  for (const diagnosisDecision of clinicalDrafts.diagnoses ?? []) {
    if (diagnosisDecision.mode === "EDIT") {
      if (!diagnosisDecision.editedDiagnosisId) throw new Error("Indica el diagnóstico a corregir")
      diagnosisCorrections.push({ diagnosisId: diagnosisDecision.editedDiagnosisId, data: diagnosisCorrectionInput(diagnosisDecision, followUpId) })
      continue
    }
    const waitTimeForDiagnosis = diagnosisWaitTime(diagnosisDecision)
    const {
      draftId,
      mode,
      replacementDiagnosisId,
      editedDiagnosisId: _editedDiagnosisId,
      waitTimeForDiagnosisManuallyEdited: _manuallyEdited,
      remembersWaitTimeForDiagnosis: _remembers,
      waitTimeRecall: _recall,
      changeReason,
      ...diagnosisDraft
    } = diagnosisDecision
    void [_editedDiagnosisId, _manuallyEdited, _remembers, _recall]
    newDiagnoses.push({
      draftId,
      data: {
        ...diagnosisDraft,
        mode,
        ...(mode === "REPLACE" ? { replacementDiagnosisId } : {}),
        changeReason,
        waitTimeForDiagnosis,
        followUpId,
      },
    })
  }
  if (diagnosisCorrections.length) payload.diagnosisCorrections = diagnosisCorrections
  if (newDiagnoses.length) payload.diagnoses = newDiagnoses

  if (orphanTreatmentDrafts(clinicalDrafts).length)
    throw new Error("Hay un tratamiento asociado a un diagnóstico nuevo que ya no existe. Abre la pestaña Tratamientos y elige otro diagnóstico.")
  const treatments: NonNullable<CompleteFollowUpInput["treatments"]> = []
  for (const treatmentDraft of clinicalDrafts.treatments ?? []) {
    const pointsToDraft = isDraftDiagnosisOptionId(treatmentDraft.diagnosisId)
    const reference = pointsToDraft
      ? { diagnosisDraftId: draftDiagnosisIdFromOption(treatmentDraft.diagnosisId) }
      : { diagnosisId: treatmentDraft.diagnosisId }
    if (!reference.diagnosisDraftId && !reference.diagnosisId) throw new Error("Hay un tratamiento sin diagnóstico asociado. Abre la pestaña Tratamientos y elige uno.")
    const { diagnosisId: _diagnosisId, ...data } = treatmentCreateInput(treatmentDraft, treatmentDraft.diagnosisId ?? "", followUpId)
    void _diagnosisId
    treatments.push({ ...reference, data })
  }
  if (treatments.length) payload.treatments = treatments

  if (clinicalDrafts.socialReferrals?.length)
    payload.socialReferrals = clinicalDrafts.socialReferrals.map((draft) => ({
      type: draft.type,
      complaintChannel: draft.complaintChannel,
      healthCenterId: draft.healthCenterId,
      issue: draft.issue,
      note: draft.note,
      followUpId,
    }))
  if (clinicalDrafts.socialReferralUpdates?.length)
    payload.socialReferralUpdates = clinicalDrafts.socialReferralUpdates.map(({ referralId, ...update }) => ({
      referralId,
      data: { ...update, followUpId },
    }))
  if (clinicalDrafts.socialNotes?.length)
    payload.socialNotes = clinicalDrafts.socialNotes.map((note) => ({ followUpId, type: note.type, note: note.note }))

  if (clinicalDrafts.symptomReport) payload.symptomReport = symptomReportInput(clinicalDrafts.symptomReport, followUpId)

  let diagnosticStatusEventId = clinicalDrafts.nonOncologicalFollowUp?.diagnosticStatusEventId
  const diagnosticStatusDraft = clinicalDrafts.diagnosticStatus
  if (diagnosticStatusDraft) {
    if (diagnosticStatusDraft.eventId) diagnosticStatusEventId = diagnosticStatusDraft.eventId
    else payload.diagnosticStatus = diagnosticStatusInput(diagnosticStatusDraft, followUpId)
  }

  if (clinicalDrafts.nonOncologicalFollowUp && (!diagnosticStatusDraft || diagnosticStatusDraft.status !== "CONFIRMED")) {
    const record = clinicalDrafts.nonOncologicalFollowUp
    const input = nonOncologicalInput(record, followUpId, diagnosticStatusEventId ?? undefined)
    if (record.id) {
      const { followUpId: _omit, ...changes } = input
      void _omit
      payload.nonOncologicalFollowUpUpdate = { id: record.id, data: changes }
    } else payload.nonOncologicalFollowUp = input
  }

  if (clinicalDrafts.insurance) payload.insurance = { ...clinicalDrafts.insurance, followUpId }
  if (clinicalDrafts.sisAffiliation) payload.sisAffiliation = { ...clinicalDrafts.sisAffiliation, followUpId }
  if (clinicalDrafts.healthBackground) payload.healthBackground = { ...clinicalDrafts.healthBackground, followUpId }
  const addresses = [clinicalDrafts.address, clinicalDrafts.temporaryAddress].filter((address) => address !== undefined && address !== null)
  if (addresses.length) payload.addresses = addresses.map((address) => ({ ...address, followUpId }))

  if (alertDraft)
    payload.alert = {
      healthCenterId: alertDraft.healthCenterId,
      followUpId,
      subjectPatientId: followUp.subjectPatientId,
      interlocutorId: interlocutorId ?? followUp.interlocutorId,
      title: alertDraft.title,
      description: alertDraft.description,
      severity: alertDraft.severity,
      category: alertDraft.category,
      patientContext: alertDraft.patientContext,
    }

  if (drafts.patientIncident) payload.patientIncident = drafts.patientIncident
  if (drafts.patientIncidentComment) payload.patientIncidentComment = drafts.patientIncidentComment

  if (psicoDraft) payload.psychooncologyAppointment = psicoDraft

  if (nextFollowUpDraft) {
    if (!nextFollowUpAgentId) throw new Error("No se pudo determinar el agente responsable del siguiente seguimiento. Recarga la página o elige un agente.")
    payload.nextFollowUp = {
      subjectPatientId: followUp.subjectPatientId,
      interlocutorId: interlocutorId ?? followUp.interlocutorId,
      agentId: nextFollowUpAgentId,
      type: nextFollowUpDraft.type,
      purpose: nextFollowUpDraft.purpose,
      scheduledAt: localDateTimeToIso(`${nextFollowUpDraft.date}T${nextFollowUpDraft.time}`),
      notes: nextFollowUpDraft.notes || undefined,
    }
  }

  if (reminderDrafts.length)
    payload.reminders = reminderDrafts.map((reminder) => ({
      dueAt: new Date(reminder.dueAt).toISOString(),
      description: reminder.description,
      assignedAgentId: followUp.agentId,
      kind: reminder.kind,
      medicalAppointment: reminder.kind === "MEDICAL_APPOINTMENT" ? reminder.medicalAppointment : undefined,
    }))

  if (reenrollment) payload.reenrollment = reenrollment

  return payload
}
