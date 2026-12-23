import { useEffect, useState } from "react"
import { isDeceased } from "@/lib/patient-deceased"
import { useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useShallow } from "zustand/react/shallow"
import { ArrowLeft } from "lucide-react"
import { toast } from "sonner"
import { agentsApi } from "@/api/agents"
import { followUpsApi, FollowUpsApiError, type FollowUp } from "@/api/follow-ups"
import { patientTimelineApi } from "@/api/patient-timeline"
import { patientsApi, type PatientDiagnosis, type PatientTreatment } from "@/api/patients"
import { Button } from "@/components/ds/button"
import { Card } from "@/components/ds/card"
import { StepSection } from "@/components/ds/step-section"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthStore } from "@/store/auth-store"
import { normalizeDuration } from "@/types/duration"
import { DiagnosisDetailModal, TreatmentDetailModal } from "../../_components/clinical-record-modals"
import { PatientChangeLog } from "../../_components/patient-change-log"
import { PatientReferralsSection } from "../../_components/patient-referrals-section"
import { usePatient } from "../../_hooks/use-patient"
import { patientTabUrl } from "../../_lib/patient-tabs"
import { groupTreatmentSeries } from "../../_lib/treatment-series"
import { buildCompletionPayload, diagnosisCorrectionInput, treatmentCreateInput } from "../_lib/commit-follow-up-drafts"
import { pendingSummary } from "../_lib/pending-summary"
import { followUpNotesKey, useFollowUpDraftStore } from "../_store/follow-up-draft-store"
import { hasAnyClinicalDraft, withoutUnchangedNonOncological, type DiagnosisDraft, type NonOncologicalFollowUpDraft, type TreatmentDraft } from "./clinical-drafts"
import { DiagnosisCorrectionModal } from "./ficha/diagnostico-tab"
import { TreatmentCorrectionModal } from "./ficha/tratamientos-tab"
import { DerivedActionModal } from "./derived-action-modals"
import { ClinicalSheet } from "./ficha/clinical-sheet"
import { DerivedActionsCard, NotesDock, type DerivedAction } from "./follow-up-actions"
import { FollowUpAttemptsPanel } from "./follow-up-attempts-panel"
import { FollowUpClosedView, type ClosedStatus } from "./follow-up-closed-view"
import { FollowUpIncidentsModal } from "./follow-up-incidents-modal"
import { FollowUpHeader } from "./follow-up-header"
import { canRescheduleFollowUp } from "../_lib/follow-up-reschedule"
import { FollowUpRescheduleModal, FollowUpReschedulePanel } from "./follow-up-reschedule-panel"
import { FollowUpStatusConfirmationDialog, type FollowUpStatusAction, type FollowUpStatusSource } from "./follow-up-status-confirmation-dialog"
import { reenrollmentMissing, toReenrollmentInput, type ReenrollmentDraft } from "../_lib/reenrollment"
import { ReenrollmentForm } from "./reenrollment-form"


const DETAIL_HINT = "Para corregirlo, usa la pestaña de la ficha clínica: queda registrado en este seguimiento."
const CLOSED_CORRECTION_HINT = "La corrección queda registrada en este seguimiento."
const CLOSED_HISTORIC_HINT = "Ya fue reemplazado: solo se corrigen los diagnósticos activos."
const CLOSED_TREATMENT_HINT = "La corrección queda como versión nueva, registrada en este seguimiento."
const CLOSED_TREATMENT_HISTORIC_HINT = "Esta línea ya no está vigente: solo se corrigen los tratamientos actuales."

const EMPTY_DRAFTS = {
  clinical: {},
  nextFollowUp: null,
  contact: null,
  interlocutorId: null,
  psico: null,
  psicoSummary: null,
  alert: null,
  patientIncident: null,
  patientIncidentComment: null,
  reminders: [],
  nonOncologicalBaseline: null,
}

const draftActions = () => useFollowUpDraftStore.getState()

const isClosed = (status: FollowUp["status"]): status is ClosedStatus => status === "COMPLETED" || status === "NO_ANSWER" || status === "CANCELLED"

export function FollowUpContent() {
  const { id: patientId, followUpId } = useParams<{ id: string; followUpId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const [editing, setEditing] = useState<{ followUpId: string; status: ClosedStatus } | null>(null)
  const [incidents, setIncidents] = useState<{ tab?: "new"; incidentId?: string } | null>(null)
  const [derived, setDerived] = useState<DerivedAction | null>(null)
  const [isCompleting, setIsCompleting] = useState(false)
  const [rescheduling, setRescheduling] = useState(false)
  const [confirmation, setConfirmation] = useState<{ action: FollowUpStatusAction; source: FollowUpStatusSource } | null>(null)
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<PatientDiagnosis | null>(null)
  const [selectedTreatment, setSelectedTreatment] = useState<PatientTreatment | null>(null)
  const [correctingDiagnosis, setCorrectingDiagnosis] = useState<PatientDiagnosis | null>(null)
  const [correctingTreatment, setCorrectingTreatment] = useState<PatientTreatment | null>(null)
  const [reenrollment, setReenrollment] = useState<ReenrollmentDraft>({})

  const notesDrafts = useFollowUpDraftStore((state) => state.notesDrafts)
  const storeFollowUpId = useFollowUpDraftStore((state) => state.followUpId)
  const storeDrafts = useFollowUpDraftStore(
    useShallow((state) => ({
      clinical: state.clinical,
      nextFollowUp: state.nextFollowUp,
      contact: state.contact,
      interlocutorId: state.interlocutorId,
      psico: state.psico,
      psicoSummary: state.psicoSummary,
      alert: state.alert,
      patientIncident: state.patientIncident,
      patientIncidentComment: state.patientIncidentComment,
      reminders: state.reminders,
      nonOncologicalBaseline: state.nonOncologicalBaseline,
    })),
  )
  const staleDrafts = storeFollowUpId !== null && storeFollowUpId !== followUpId
  const drafts = staleDrafts ? EMPTY_DRAFTS : storeDrafts
  const { clinical: clinicalDrafts, nextFollowUp: nextFollowUpDraft, contact: contactDraft, interlocutorId: interlocutorDraft } = drafts

  useEffect(() => {
    if (followUpId) draftActions().ensureFollowUp(followUpId)
  }, [followUpId])

  const canManage = user?.role === "ADMIN" || user?.role === "FOUNDATION" || user?.role === "AGENT"
  const requiresAgentSelection = user?.role === "ADMIN" || user?.role === "FOUNDATION"

  const followUpQuery = useQuery({ queryKey: ["follow-up", followUpId], queryFn: () => followUpsApi.getById(followUpId!), enabled: Boolean(followUpId) })
  const timeline = useQuery({ queryKey: ["patient-timeline", patientId], queryFn: () => patientTimelineApi.list(patientId!), enabled: Boolean(patientId) }).data?.data
  const agentsQuery = useQuery({ queryKey: ["agents"], queryFn: agentsApi.list, enabled: canManage, staleTime: 60_000 })
  const ownAgentId = agentsQuery.data?.find((agent) => agent.userId === user?.id)?.id
  const patientQuery = usePatient(patientId ?? "")
  const patient = patientQuery.data
  const followUpStatus = followUpQuery.data?.status
  const registrable = followUpStatus === "SCHEDULED" || followUpStatus === "OVERDUE" || followUpStatus === "NO_ANSWER"

  useEffect(() => {
    if (!followUpId || !registrable) return
    const records = patient?.nonOncologicalFollowUps ?? []
    const record = records.find((item) => item.followUpId === followUpId) ?? records.find((item) => item.status === "ACTIVE")
    if (!record) return
    const preloaded: NonOncologicalFollowUpDraft = {
      id: record.id,
      diagnosticStatusEventId: record.diagnosticStatusEventId,
      diagnosis: record.diagnosis,
      occurredOn: record.occurredOn,
      receivesTreatment: record.receivesTreatment,
      treatmentName: record.treatmentName,
      medication: record.medication,
      treatmentFrequency: normalizeDuration(record.treatmentFrequency),
      hasControls: record.hasControls,
      controlSpecialty: record.controlSpecialty,
      controlPeriodicity: normalizeDuration(record.controlPeriodicity),
      status: record.status,
      dischargedOn: record.dischargedOn,
      dischargeReason: record.dischargeReason,
    }
    draftActions().preloadNonOncological(followUpId, preloaded)
  }, [followUpId, registrable, patient?.nonOncologicalFollowUps])

  const notesKey = followUpId ? followUpNotesKey(user?.id, followUpId) : null
  const hasNotesDraft = notesKey ? Object.prototype.hasOwnProperty.call(notesDrafts, notesKey) : false
  const notes = hasNotesDraft && notesKey ? notesDrafts[notesKey] : (followUpQuery.data?.notes ?? "")
  const isEditing = editing?.followUpId === followUpId
  const setNotes = (value: string) => notesKey && draftActions().setNotes(notesKey, value)

  const updateMutation = useMutation({
    mutationFn: ({ status, completedAt }: { status: ClosedStatus; completedAt?: string }) =>
      followUpsApi.update(followUpId!, { status, notes: notes.trim(), completedAt, ...(status === "COMPLETED" && interlocutorDraft ? { interlocutorId: interlocutorDraft } : {}) }),
  })
  const editMutation = useMutation({
    mutationFn: (status: ClosedStatus) =>
      followUpsApi.update(followUpId!, {
        status,
        notes: notes.trim(),
        ...(status !== followUpQuery.data?.status ? { completedAt: status === "COMPLETED" ? new Date().toISOString() : undefined } : {}),
      }),
  })
  const correctDiagnosisMutation = useMutation({
    mutationFn: (draft: DiagnosisDraft) => patientsApi.updateDiagnosis(patientId!, draft.editedDiagnosisId!, diagnosisCorrectionInput(draft, followUpId!)),
    onSuccess: async () => {
      setCorrectingDiagnosis(null)
      setSelectedDiagnosis(null)
      toast.success("Diagnóstico corregido")
      await refreshAfterFollowUpUpdate()
    },
    onError: (error) => toast.error("No se pudo corregir el diagnóstico", { description: (error as Error).message }),
  })
  const correctTreatmentMutation = useMutation({
    mutationFn: (draft: TreatmentDraft) => patientsApi.createTreatment(patientId!, treatmentCreateInput(draft, draft.diagnosisId, followUpId!)),
    onSuccess: async () => {
      setCorrectingTreatment(null)
      setSelectedTreatment(null)
      toast.success("Tratamiento corregido")
      await refreshAfterFollowUpUpdate()
    },
    onError: (error) => toast.error("No se pudo corregir el tratamiento", { description: (error as Error).message }),
  })
  const isStatusPending = isCompleting || updateMutation.isPending || editMutation.isPending

  async function refreshAfterFollowUpUpdate() {
    void queryClient.invalidateQueries({ queryKey: ["patient-summary", patientId] })
    const keys = [
      ["follow-up", followUpId],
      ["patient-incidents"],
      ["patient-timeline", patientId],
      ["patient-follow-ups", patientId],
      ["patient-profile", patientId],
      ["patient-diagnostic-status-current", patientId],
      ["patient-addresses", patientId],
      ["patient-social-notes", patientId],
      ["patient-social-referrals", patientId],
      ["psychooncology-appointments"],
      ["agent-follow-ups"],
      ["patients"],
      ["patient-change-log", patientId],
    ]
    await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  }

  const back = () => navigate(patientTabUrl(patientId!, "seguimiento"))

  if (followUpQuery.isLoading || staleDrafts || (user?.role === "AGENT" && agentsQuery.isLoading)) return <FollowUpSkeleton />
  const followUp = followUpQuery.data
  if (!followUpId || followUpQuery.isError || !followUp || followUp.subjectPatientId !== patientId) return <MissingFollowUp onBack={back} />

  const isOpen = followUp.status === "SCHEDULED" || followUp.status === "OVERDUE" || followUp.status === "NO_ANSWER"
  const canAct = canManage && (user?.role !== "AGENT" || (Boolean(ownAgentId) && followUp.agentId === ownAgentId))
  const canEditClosed = canAct && !isOpen && isClosed(followUp.status)
  const canCorrectClosed = canAct && !isOpen
  const pending = pendingSummary({ ...drafts, clinical: withoutUnchangedNonOncological(clinicalDrafts, drafts.nonOncologicalBaseline) }, notes)
  const clinicalDone = hasAnyClinicalDraft(withoutUnchangedNonOncological(clinicalDrafts, drafts.nonOncologicalBaseline))
  const waitingForAgent = Boolean(nextFollowUpDraft) && !requiresAgentSelection && agentsQuery.isLoading
  const isProspect = patient?.status === "UNENROLLED"
  const registersReenrollment = followUp.purpose === "REENROLLMENT" && patient?.activityStatus === "INACTIVE" && !isDeceased(patient)
  const reenrollmentBlocker = registersReenrollment ? reenrollmentMissing(reenrollment) : null
  const selectedSeries = selectedTreatment && patient ? groupTreatmentSeries(patient.treatments).find((s) => s.seriesId === selectedTreatment.seriesId) : undefined
  const viewDiagnosis = (diagnosis: PatientDiagnosis) => {
    setSelectedTreatment(null)
    setSelectedDiagnosis(diagnosis)
  }
  const viewTreatment = (treatment: PatientTreatment) => {
    setSelectedDiagnosis(null)
    setSelectedTreatment(treatment)
  }

  function nextFollowUpAgentId() {
    if (!nextFollowUpDraft) return undefined
    return requiresAgentSelection ? nextFollowUpDraft.agentId : ownAgentId
  }

  async function complete() {
    setIsCompleting(true)
    try {
      if (!contactDraft) throw new Error("Registra el intento en que lograste el contacto")
      if (reenrollmentBlocker) throw new Error(reenrollmentBlocker)
      const payload = buildCompletionPayload({
        followUp: followUp!,
        drafts: useFollowUpDraftStore.getState(),
        nextFollowUpAgentId: nextFollowUpAgentId(),
        attempt: { channel: contactDraft.channel, outcome: "CONTACTED", notes: contactDraft.notes },
        reenrollment: registersReenrollment ? toReenrollmentInput(reenrollment) : undefined,
        notes: notes.trim(),
        interlocutorId: interlocutorDraft || undefined,
      })
      const { warnings } = await followUpsApi.complete(followUpId!, payload)
      for (const warning of warnings)
        toast.error(warning.step === "REMINDER" ? "No se pudo crear un recordatorio" : "No se pudo agendar la cita de psicooncología", { description: warning.message })
      draftActions().reset(notesKey ?? undefined)
      await refreshAfterFollowUpUpdate()
      if (registersReenrollment) setReenrollment({})
      toast.success(registersReenrollment ? "Paciente reenrolado" : "Seguimiento completado")
    } catch (error) {
      toast.error("No se pudo completar el seguimiento", { description: (error as Error).message })
      if (error instanceof FollowUpsApiError && error.status === 409)
        await refreshAfterFollowUpUpdate()
    } finally {
      setIsCompleting(false)
      setConfirmation(null)
    }
  }

  async function saveAndExit() {
    setIsCompleting(true)
    try {
      if (notes.trim() !== (followUp!.notes ?? "").trim()) {
        await followUpsApi.update(followUpId!, { notes: notes.trim() })
        toast.success("Nota guardada")
      }
      if (notesKey) draftActions().clearNotes(notesKey)
      void refreshAfterFollowUpUpdate()
      back()
    } catch (error) {
      toast.error("No se pudo guardar la nota", { description: (error as Error).message })
    } finally {
      setIsCompleting(false)
    }
  }

  async function discard() {
    setIsCompleting(true)
    try {
      await updateMutation.mutateAsync({ status: "CANCELLED" })
      draftActions().reset(notesKey ?? undefined)
      await refreshAfterFollowUpUpdate()
      toast.success("Seguimiento actualizado")
    } catch (error) {
      toast.error("No se pudo actualizar el seguimiento", { description: (error as Error).message })
    } finally {
      setIsCompleting(false)
      setConfirmation(null)
    }
  }

  async function saveEdit() {
    if (!editing) return
    try {
      await editMutation.mutateAsync(editing.status)
      if (notesKey) draftActions().clearNotes(notesKey)
      await refreshAfterFollowUpUpdate()
      setEditing(null)
      toast.success("Seguimiento actualizado")
    } catch (error) {
      toast.error("No se pudo guardar el seguimiento", { description: (error as Error).message })
    } finally {
      setConfirmation(null)
    }
  }

  async function confirm() {
    if (!confirmation) return
    if (confirmation.source === "edit") await saveEdit()
    else if (confirmation.action === "COMPLETED") await complete()
    else if (confirmation.action === "CANCELLED") await discard()
  }

  function cancelEdit() {
    if (notesKey) draftActions().clearNotes(notesKey)
    setEditing(null)
  }

  function requestEditSave() {
    if (!editing || editMutation.isPending) return
    if (editing.status !== followUp!.status) setConfirmation({ action: editing.status, source: "edit" })
    else void saveEdit()
  }

  return (
    <div className="font-ds mx-auto min-w-0 max-w-[1120px] space-y-4 text-zinc-900">
      <FollowUpHeader
        followUp={followUp}
        patient={patient}
        timeline={timeline}
        agentName={agentsQuery.data?.find((agent) => agent.id === followUp.agentId)?.fullName}
        isOpen={isOpen}
        readOnlyNote={user?.role === "AGENT" && !canAct}
        onBack={back}
        onReschedule={canAct && canRescheduleFollowUp(followUp) ? () => setRescheduling(true) : undefined}
        onEdit={canEditClosed && !isEditing ? () => setEditing({ followUpId: followUp.id, status: followUp.status as ClosedStatus }) : undefined}
      />
      <FollowUpReschedulePanel followUp={followUp} patientId={patientId!} />
      {canAct && <FollowUpRescheduleModal followUp={followUp} patientId={patientId!} open={rescheduling} onClose={() => setRescheduling(false)} />}

      {canAct && isOpen ? (
        <>
          <StepSection n={1} title="Contacta al paciente" done={Boolean(contactDraft)}>
            <FollowUpAttemptsPanel followUp={followUp} canRegister={canAct} registering />
          </StepSection>
          {registersReenrollment && (
            <StepSection n={2} title="Registra el reenrolamiento" done={!reenrollmentBlocker}>
              <ReenrollmentForm draft={reenrollment} onChange={setReenrollment} />
            </StepSection>
          )}
          {isProspect ? (
            <StepSection n={2} title="Enrólalo para registrar su ficha" done={false}>
              <Card
                title="Todavía es prospecto"
                description="La ficha clínica, los acompañantes y las derivaciones se registran al enrolarlo. Aquí registra el contacto y la nota; luego enrólalo desde su ficha."
                action={<Button onClick={back}>Ir a la ficha para enrolar</Button>}
              >
                {null}
              </Card>
            </StepSection>
          ) : (
            <>
              <StepSection n={registersReenrollment ? 3 : 2} title="Actualiza la ficha clínica" done={clinicalDone}>
                <Card title="Ficha clínica" description="Las preguntas son las que le haces. Lo que respondas se conserva al cambiar de pestaña y se guarda al completar.">
                  <ClinicalSheet
                    patientId={patientId!}
                    followUpId={followUpId}
                    drafts={clinicalDrafts}
                    onDraftsChange={(updater) => draftActions().updateClinical(updater)}
                    onViewDiagnosis={viewDiagnosis}
                    onViewTreatment={viewTreatment}
                  />
                </Card>
                <PatientReferralsSection patientId={patientId!} followUpId={followUp.id} />
              </StepSection>
              <StepSection n={registersReenrollment ? 4 : 3} title="Decide los siguientes pasos" done={Boolean(drafts.psico || drafts.alert || drafts.patientIncident || drafts.patientIncidentComment || nextFollowUpDraft || drafts.reminders.length)}>
                <DerivedActionsCard onOpen={setDerived} canReportIncident={user?.role === "AGENT"} onOpenPatientIncidents={(section = {}) => setIncidents(section)} />
              </StepSection>
            </>
          )}
          <NotesDock
            notes={notes}
            onNotesChange={setNotes}
            onResetNotes={hasNotesDraft && notesKey ? () => draftActions().clearNotes(notesKey) : undefined}
            pendingCount={pending.length}
            disabled={isStatusPending}
            canComplete={Boolean(contactDraft) && !reenrollmentBlocker && !waitingForAgent}
            completeHint={contactDraft ? (reenrollmentBlocker ?? (waitingForAgent ? "Cargando el agente responsable del siguiente seguimiento…" : undefined)) : undefined}
            onClose={(action) => !isStatusPending && setConfirmation({ action, source: "open" })}
            onSaveAndExit={() => !isStatusPending && void saveAndExit()}
            interlocutor={{
              value: interlocutorDraft ?? followUp.interlocutorId ?? followUp.subjectPatientId,
              onChange: (value: string) => draftActions().setInterlocutor(value),
              options: [
                { value: followUp.subjectPatientId, label: `${patient?.fullName.split(" ")[0] ?? "Paciente"}, paciente` },
                ...(patient?.companions ?? []).map((link) => ({ value: link.companionId, label: link.companion?.fullName ?? link.companionDisplayName ?? "Acompañante" })),
              ],
            }}
          />
        </>
      ) : (
        <FollowUpClosedView
          followUp={followUp}
          patient={patient}
          timeline={timeline}
          notes={notes}
          onNotesChange={setNotes}
          editing={isEditing && editing ? { status: editing.status, onStatus: (status) => setEditing({ ...editing, status }), onCancel: cancelEdit, onSave: requestEditSave, saving: editMutation.isPending } : null}
          canAct={canAct}
          onViewDiagnosis={viewDiagnosis}
          onViewTreatment={viewTreatment}
        />
      )}

      {!(canAct && isOpen) && <PatientReferralsSection patientId={patientId!} followUpId={followUp.id} />}
      <PatientChangeLog patientId={patientId!} followUpId={followUp.id} title="Qué cambió en este contacto" description="Cambios registrados durante este seguimiento." />

      {incidents && patient && (
        <FollowUpIncidentsModal patient={patient} initialSection={incidents.tab} initialIncidentId={incidents.incidentId} onClose={() => setIncidents(null)} />
      )}
      {derived && (
        <DerivedActionModal action={derived} patientId={followUp.subjectPatientId} followUpId={followUp.id} agents={agentsQuery.data} requiresAgentSelection={requiresAgentSelection} onClose={() => setDerived(null)} />
      )}
      {selectedDiagnosis && !correctingDiagnosis && (
        <DiagnosisDetailModal
          diagnosis={selectedDiagnosis}
          hint={canCorrectClosed ? (selectedDiagnosis.isCurrent ? CLOSED_CORRECTION_HINT : CLOSED_HISTORIC_HINT) : DETAIL_HINT}
          onCorrect={canCorrectClosed && selectedDiagnosis.isCurrent ? () => setCorrectingDiagnosis(selectedDiagnosis) : undefined}
          onClose={() => setSelectedDiagnosis(null)}
        />
      )}
      {correctingDiagnosis && (
        <DiagnosisCorrectionModal
          diagnosis={correctingDiagnosis}
          pending={correctDiagnosisMutation.isPending}
          onClose={() => setCorrectingDiagnosis(null)}
          onSubmit={(draft) => correctDiagnosisMutation.mutate(draft)}
        />
      )}
      {selectedSeries && !correctingTreatment && (
        <TreatmentDetailModal
          patientId={patientId!}
          series={selectedSeries}
          hint={canCorrectClosed ? (selectedSeries.current.isCurrent ? CLOSED_TREATMENT_HINT : CLOSED_TREATMENT_HISTORIC_HINT) : DETAIL_HINT}
          onCorrect={canCorrectClosed && selectedSeries.current.isCurrent ? () => setCorrectingTreatment(selectedSeries.current) : undefined}
          onClose={() => setSelectedTreatment(null)}
        />
      )}
      {correctingTreatment && (
        <TreatmentCorrectionModal
          treatment={correctingTreatment}
          diagnoses={patient?.diagnoses ?? []}
          pending={correctTreatmentMutation.isPending}
          onClose={() => setCorrectingTreatment(null)}
          onSubmit={(draft) => correctTreatmentMutation.mutate(draft)}
        />
      )}
      <FollowUpStatusConfirmationDialog action={confirmation?.action ?? null} source={confirmation?.source ?? "open"} pending={pending} isPending={isStatusPending} onClose={() => setConfirmation(null)} onConfirm={() => void confirm()} />
    </div>
  )
}

function FollowUpSkeleton() {
  return (
    <div className="font-ds mx-auto max-w-[1120px] space-y-4">
      <Skeleton className="h-4 w-48 bg-zinc-200" />
      <Skeleton className="h-28 rounded-[20px] bg-white" />
      <Skeleton className="h-32 rounded-[20px] bg-white" />
      <Skeleton className="h-56 rounded-[20px] bg-white" />
    </div>
  )
}

function MissingFollowUp({ onBack }: { onBack: () => void }) {
  return (
    <div className="font-ds space-y-4">
      <Button icon={ArrowLeft} onClick={onBack}>
        Volver al paciente
      </Button>
      <p className="text-sm text-zinc-500">No encontramos este seguimiento. Puede que el enlace esté incompleto o que se haya eliminado.</p>
    </div>
  )
}
