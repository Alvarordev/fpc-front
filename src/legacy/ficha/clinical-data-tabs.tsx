import { useEffect, useRef, useState, type ReactNode } from "react"
import { useFieldArray, useForm, useWatch } from "react-hook-form"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DurationInput } from "@/components/duration-input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { healthCentersApi } from "@/api/health-centers"
import {
  CatalogMultiSelect,
  CatalogSelect,
  CatalogValue,
  NON_ONCOLOGICAL_DIAGNOSIS,
} from "@/components/catalog-select"
import { catalogLabel, catalogSelectItems, useCatalog } from "@/hooks/use-catalog"
import type {
  CreatePatientAddressInput,
  CreatePatientTreatmentInput,
  CreateTreatmentMedicationInput,
  CreatePatientSymptomReportInput,
  PatientAddress,
  PatientDiagnosis,
  PatientDetailsInput,
  PatientDetailsResponse,
  PatientHealthBackgroundAssessment,
  PatientInsurance,
  PatientSymptomReport,
  PatientSisAffiliation,
  PatientTreatment,
  PatientDiagnosticStatusEvent,
} from "@/api/patients"
import { patientsApi } from "@/api/patients"
import { enrollmentsApi } from "@/api/enrollments"
import { followUpsApi } from "@/api/follow-ups"
import {
  calculateDurationBetweenDates,
  normalizeDuration,
  toDurationInput,
  type DurationDraft,
} from "@/types/duration"
import { DEPARTMENTS } from "@/pages/hospitales/_utils/departments"
import {
  usePatientAddresses,
  useTreatmentMedications,
} from "@/pages/pacientes/[id]/_hooks/use-patient-records"
import {
  Activity,
  Building2,
  FileUp,
  HeartPulse,
  History,
  MapPin,
  Minus,
  Pencil,
  Pill,
  Plus,
  Phone,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  Send,
  ChevronRight,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  patientHealthPhaseLabels,
  patientHealthSubcategoryLabels,
  patientHealthSubcategoriesByPhase,
} from "@/lib/patient-health-subcategory"
import { patientDocumentsApi } from "@/api/patient-documents"
import { CreateHealthCenterDialog } from "@/legacy/create-health-center-dialog"
import { PatientDocumentUploadDialog } from "@/pages/pacientes/[id]/_components/patient-document-upload-dialog"
import { usePatient } from "@/pages/pacientes/[id]/_hooks/use-patient"
import {
  diagnosticStatusLabels,
  interruptionReasonLabels,
  labelMapToSelectItems,
  type CancerStage,
  type EducationLevel,
  type EpsProvider,
  type InsuranceType,
} from "@/pages/pacientes/[id]/_lib/clinical-labels"
import {
  draftDiagnosisOptionId,
  type ClinicalDrafts,
  type ProgramDropoutDraft,
  type DiagnosticStatusDraft,
  type DiagnosisDecisionMode,
  type DiagnosisDraft,
  type HealthBackgroundAssessmentDraft,
  type InsuranceDraft,
  type SisAffiliationDraft,
  type SymptomReportDraft,
  type NonOncologicalFollowUpDraft,
  type TreatmentDraft,
  type TreatmentDecisionMode,
} from "@/pages/pacientes/[id]/seguimientos/_components/clinical-drafts"
import { SocialReferralsTab } from "./social-referrals-tab"
import {
  FollowUpContactForm,
  type FollowUpContactValues,
} from "./follow-up-contact-form"
import { enrollmentSymptomDraft } from "@/pages/pacientes/[id]/seguimientos/_components/clinical-symptom-draft"
import { WaitTimeRecallSelect } from "@/components/wait-time-recall-select"
import {
  fixedWaitTime,
  fixedWaitTimeRecallFrom,
  resolveWaitTimeRecall,
  type FixedWaitTimeRecall,
} from "@/types/wait-time-recall"
import {
  HousingTypeQuestion,
  LocationShareQuestion,
  LodgingFields,
  ShelterNameField,
} from "@/components/address-housing-fields"
import {
  asksLocationUrl,
  HOUSING_LODGING_CODE,
  HOUSING_SHELTER_CODE,
  housingAsksAddress,
  housingPayloadFields,
} from "@/legacy/enrolamiento/_utils/address-housing"
import type { EnrollmentAddressRequest } from "@/types"

// ── Tri-state Sí/No/sin dato select ──

const TRI_UNSET = "SIN_DATO"

const TRI_OPTIONS = [
  { value: TRI_UNSET, label: "Sin dato" },
  { value: "SI", label: "Sí" },
  { value: "NO", label: "No" },
] as const

const CLINICAL_TRI_OPTIONS = [
  { value: TRI_UNSET, label: "Sin dato" },
  { value: "SI", label: "Sí" },
  { value: "NO", label: "No" },
  { value: "NO_MENCIONA", label: "No menciona" },
] as const

type TreatmentSituation = NonNullable<
  CreatePatientTreatmentInput["treatmentSituation"]
>
type CareProgram = NonNullable<CreatePatientTreatmentInput["careProgram"]>
type InterruptionReason = NonNullable<
  CreatePatientTreatmentInput["interruptionReason"]
>
type AccessBarrierCode = NonNullable<
  CreatePatientTreatmentInput["accessBarrierCode"]
>
type TransportationSepaProvider = NonNullable<
  PatientDetailsInput["transportationSepaProvider"]
>
type ShelterSepaProvider = NonNullable<
  PatientDetailsInput["shelterSepaProvider"]
>
type ProgramDropoutReason = ProgramDropoutDraft["reason"]
/** Motivos de baja vigentes: el abandono se registra como baja del paciente. */
const DROPOUT_REASON_ITEMS: { value: ProgramDropoutReason; label: string }[] = [
  { value: "VOLUNTARY", label: "Voluntaria" },
  { value: "UNLOCATABLE", label: "Ilocalizable" },
  { value: "DECEASED", label: "Fallecimiento" },
  { value: "TRANSFERRED_OUT", label: "Transferido a otro programa" },
]
const INTERRUPTION_REASON_ITEMS = labelMapToSelectItems(
  interruptionReasonLabels,
)
const DIAGNOSTIC_STATUS_ITEMS = labelMapToSelectItems(diagnosticStatusLabels)

const NON_ONCOLOGICAL_STATUS_ITEMS = [
  { value: "ACTIVE", label: "Activo" },
  { value: "DISCHARGED", label: "Dado de alta" },
] as const

function formatDiagnosticSearchDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? "día" : "días"}`
}

const HEALTH_BACKGROUND_CAUSES = [
  { value: "DIAGNOSIS", label: "Diagnóstico" },
  { value: "TREATMENT", label: "Tratamiento" },
  { value: "NATURAL_CONDITION", label: "Condición natural" },
] as const

const DOSE_UNITS = [
  { value: "MG", label: "mg" },
  { value: "G", label: "g" },
  { value: "ML", label: "ml" },
  { value: "UI", label: "UI" },
  { value: "TABLET", label: "Tableta" },
  { value: "DROP", label: "Gota" },
  { value: "OTHER", label: "Otro" },
] as const

const MEDICATION_ROUTES = [
  { value: "ORAL", label: "Oral" },
  { value: "IV", label: "Intravenosa" },
  { value: "IM", label: "Intramuscular" },
  { value: "SUBCUTANEOUS", label: "Subcutánea" },
  { value: "TOPICAL", label: "Tópica" },
  { value: "OTHER", label: "Otra" },
] as const

function TriSelect({
  value,
  onChange,
  label,
}: {
  value: boolean | undefined
  onChange: (value: boolean | undefined) => void
  label: string
}) {
  const raw = value === undefined ? TRI_UNSET : value ? "SI" : "NO"
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select
        items={TRI_OPTIONS}
        value={raw}
        onValueChange={(v) =>
          onChange(v === TRI_UNSET ? undefined : v === "SI")
        }
      >
        <SelectTrigger className="h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={TRI_UNSET}>—</SelectItem>
          <SelectItem value="SI">Sí</SelectItem>
          <SelectItem value="NO">No</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}

function ClinicalTriSelect({
  value,
  onChange,
  label,
}: {
  value: boolean | null | undefined
  onChange: (value: boolean | null | undefined) => void
  label: string
}) {
  const raw =
    value === undefined
      ? TRI_UNSET
      : value === null
        ? "NO_MENCIONA"
        : value
          ? "SI"
          : "NO"
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select
        items={CLINICAL_TRI_OPTIONS}
        value={raw}
        onValueChange={(v) =>
          onChange(
            v === TRI_UNSET
              ? undefined
              : v === "NO_MENCIONA"
                ? null
                : v === "SI",
          )
        }
      >
        <SelectTrigger className="h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CLINICAL_TRI_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function DraftBadge({ saved }: { saved: boolean }) {
  if (!saved) return null
  return (
    <p className="text-xs text-emerald-600">
      ✓ Guardado en el borrador. Se registrará al completar el seguimiento.
    </p>
  )
}

interface ClinicalDataTabsProps {
  patientId: string
  /** Required in operational mode; optional placeholder in historical create before save. */
  followUpId?: string
  drafts: ClinicalDrafts
  onDraftsChange: (updater: (prev: ClinicalDrafts) => ClinicalDrafts) => void
  onViewDiagnosis?: (diagnosis: PatientDiagnosis) => void
  onViewTreatment?: (treatment: PatientTreatment) => void
  viewingDiagnosisId?: string | null
  viewingTreatmentId?: string | null
  /**
   * Historical mode keeps contact as a draft (interlocutorId) instead of
   * PATCHing the follow-up immediately.
   */
  variant?: "operational" | "historical"
}

export function ClinicalDataTabs({
  patientId,
  followUpId = "",
  drafts,
  onDraftsChange,
  onViewDiagnosis,
  onViewTreatment,
  viewingDiagnosisId,
  viewingTreatmentId,
  variant = "operational",
}: ClinicalDataTabsProps) {
  const isHistorical = variant === "historical"
  const [activeTab, setActiveTab] = useState("datos")
  const [newHospitalOpen, setNewHospitalOpen] = useState(false)
  const applyCreatedHospital = useRef<((id: string) => void) | null>(null)

  function openNewHospital(apply: (id: string) => void) {
    applyCreatedHospital.current = apply
    setNewHospitalOpen(true)
  }
  const { data: patient } = usePatient(patientId)
  const { data: enrollments } = useQuery({
    queryKey: ["patient-enrollments", patientId],
    queryFn: () => enrollmentsApi.listByPatient(patientId),
    enabled: Boolean(patientId),
    staleTime: 30_000,
  })
  const latestEnrollment = enrollments?.[0]
  const showPrimaryCareViaSepaQuestions =
    enrollments !== undefined &&
    (latestEnrollment == null ||
      (latestEnrollment.currentlyAttendingConsultations === false &&
        latestEnrollment.currentlyReceivingTreatment === false))
  const { data: diagnosticStatus, isLoading: isDiagnosticStatusLoading } =
    useQuery({
      queryKey: ["patient-diagnostic-status-current", patientId],
      queryFn: () => patientsApi.getCurrentDiagnosticStatus(patientId),
    })
  const { data: hospitals = [] } = useQuery({
    queryKey: ["healthCenters"],
    queryFn: () => healthCentersApi.list(),
    staleTime: 5 * 60 * 1000,
  })
  const { data: addresses = [] } = usePatientAddresses(patientId)
  const { data: companions = [] } = useQuery({
    queryKey: ["patient-companions", patientId],
    queryFn: () => patientsApi.companions(patientId),
    enabled: Boolean(patientId),
    staleTime: 30_000,
  })
  // Mismo query que el diálogo de edición: ya está en caché al montar.
  const { data: currentFollowUp } = useQuery({
    queryKey: ["follow-up", followUpId],
    queryFn: () => followUpsApi.getById(followUpId),
    enabled: Boolean(followUpId),
  })
  const queryClient = useQueryClient()
  const contactMutation = useMutation({
    mutationFn: async (values: FollowUpContactValues) => {
      if (isHistorical) {
        if (values.kind === "NEW_CAREGIVER") {
          const created = await patientsApi.createCompanion(patientId, {
            fullName: values.fullName.trim(),
            primaryPhone: values.primaryPhone.trim(),
            secondaryPhone: values.secondaryPhone.trim() || undefined,
            gender: values.gender || undefined,
            relationship: values.relationship || undefined,
            isCaregiver: true,
            // Carga histórica: no se notifica a n8n.
            historical: true,
          })
          onDraftsChange((prev) => ({
            ...prev,
            contact: {
              interlocutorId: created.id,
              kind: "COMPANION",
              note: "Nuevo cuidador creado en carga histórica",
            },
          }))
          return
        }
        if (values.kind === "PATIENT") {
          await patientsApi.update(patientId, {
            primaryPhone: values.primaryPhone.trim(),
            secondaryPhone: values.secondaryPhone.trim() || undefined,
          })
          onDraftsChange((prev) => ({
            ...prev,
            contact: { interlocutorId: patientId, kind: "PATIENT" },
          }))
          return
        }
        await patientsApi.updateCompanionPerson(patientId, values.companionId, {
          fullName: values.fullName.trim(),
          primaryPhone: values.primaryPhone.trim(),
          secondaryPhone: values.secondaryPhone.trim() || undefined,
          gender: values.gender || undefined,
        })
        await patientsApi.updateCompanionLink(patientId, values.linkId, {
          relationship: values.relationship || undefined,
          isPrimaryContact: values.isPrimaryContact,
          isCaregiver: values.isCaregiver,
        })
        onDraftsChange((prev) => ({
          ...prev,
          contact: {
            interlocutorId: values.companionId,
            kind: "COMPANION",
          },
        }))
        return
      }

      if (values.kind === "NEW_CAREGIVER") {
        await patientsApi.createCompanion(patientId, {
          fullName: values.fullName.trim(),
          primaryPhone: values.primaryPhone.trim(),
          secondaryPhone: values.secondaryPhone.trim() || undefined,
          gender: values.gender || undefined,
          relationship: values.relationship || undefined,
          isCaregiver: true,
        })
        await followUpsApi.update(followUpId, { interlocutorId: patientId })
        return
      }
      if (values.kind === "PATIENT") {
        await patientsApi.update(patientId, {
          primaryPhone: values.primaryPhone.trim(),
          secondaryPhone: values.secondaryPhone.trim() || undefined,
        })
        await Promise.all(
          companions
            .filter((link) => link.isPrimaryContact)
            .map((link) =>
              patientsApi.updateCompanionLink(patientId, link.id, {
                isPrimaryContact: false,
              }),
            ),
        )
        await followUpsApi.update(followUpId, { interlocutorId: patientId })
        return
      }

      await patientsApi.updateCompanionPerson(patientId, values.companionId, {
        fullName: values.fullName.trim(),
        primaryPhone: values.primaryPhone.trim(),
        secondaryPhone: values.secondaryPhone.trim() || undefined,
        gender: values.gender || undefined,
      })
      await patientsApi.updateCompanionLink(patientId, values.linkId, {
        relationship: values.relationship || undefined,
        isPrimaryContact: values.isPrimaryContact,
        isCaregiver: values.isCaregiver,
      })
      await followUpsApi.update(followUpId, {
        interlocutorId: values.companionId,
      })
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["patient-profile", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-companions", patientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["patient-follow-ups", patientId],
        }),
      ])
      toast.success(
        isHistorical
          ? "Contacto guardado en el borrador del seguimiento"
          : "Información de contacto actualizada",
      )
    },
    onError: (error: Error) =>
      toast.error("No se pudo actualizar la información de contacto", {
        description: error.message,
      }),
  })

  const diagnoses = patient?.diagnoses ?? []
  const enrollmentSymptomReport = (patient?.symptomReports ?? [])
    .filter((report) => report.enrollmentId !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const currentDiagnoses = diagnoses.filter((diagnosis) => diagnosis.isCurrent)
  const patientHealthPhase = patient?.details?.healthPhase
  const searchWasStarted = Boolean(
    diagnosticStatus || drafts.diagnosticStatus,
  )
  const lockDiagnosticSearch =
    !isDiagnosticStatusLoading &&
    patientHealthPhase === "CANCER_DIAGNOSIS" &&
    !searchWasStarted
  const effectiveDiagnosticStatus =
    drafts.diagnosticStatus?.status ?? diagnosticStatus?.status
  const showInlineNonOncologicalFollowUp =
    effectiveDiagnosticStatus === "RULED_OUT" && !lockDiagnosticSearch
  const nonOncologicalDiagnosticStatusEventId = drafts.diagnosticStatus
    ? null
    : diagnosticStatus?.status === "RULED_OUT"
      ? diagnosticStatus.id
      : null

  return (
    <>
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(String(value))}
        className="min-w-0 gap-4"
      >
        <TabsList
          variant="line"
          className="h-auto w-full max-w-full justify-start gap-0 overflow-x-auto overflow-y-hidden rounded-none border-b bg-transparent p-0"
        >
          <TabsTrigger
            value="datos"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <UserRound className="size-3.5 text-sky-600" />
            Datos clínicos
            {drafts.details && <DraftDot />}
          </TabsTrigger>
          <TabsTrigger
            value="sintomas"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <Activity className="size-3.5 text-rose-600" />
            Síntomas
            {drafts.symptomReport && <DraftDot />}
          </TabsTrigger>
          <TabsTrigger
            value="direcciones"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <MapPin className="size-3.5 text-emerald-600" />
            Direcciones
            {drafts.address && <DraftDot />}
          </TabsTrigger>
          <TabsTrigger
            value="contacto"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <Phone className="size-3.5 text-cyan-600" />
            Contacto
          </TabsTrigger>
          <TabsTrigger
            value="diagnostico"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <Stethoscope className="size-3.5 text-violet-600" />
            Diagnóstico
            {drafts.diagnoses?.length ? <DraftDot /> : null}
          </TabsTrigger>
          <TabsTrigger
            value="antecedentes"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <HeartPulse className="size-3.5 text-pink-600" />
            Antecedentes
            {drafts.healthBackground && <DraftDot />}
          </TabsTrigger>
          <TabsTrigger
            value="tratamiento"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <Pill className="size-3.5 text-amber-600" />
            Tratamientos
            {drafts.treatments?.length ? <DraftDot /> : null}
          </TabsTrigger>
          <TabsTrigger
            value="seguro"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <ShieldCheck className="size-3.5 text-teal-600" />
            Seguro
            {drafts.insurance && <DraftDot />}
          </TabsTrigger>
          <TabsTrigger
            value="social"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <Users className="size-3.5 text-orange-600" />
            Perfil socioeconómico
            {drafts.social && <DraftDot />}
          </TabsTrigger>
          <TabsTrigger
            value="derivaciones"
            className="h-9 flex-none justify-center gap-1 px-2.5 text-[13px] after:bottom-0"
          >
            <Send className="size-3.5 text-indigo-600" />
            Derivaciones
            {drafts.socialReferrals?.length ||
            drafts.socialReferralUpdates?.length ? (
              <DraftDot />
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="datos" keepMounted className="min-w-0 flex-1 pr-1">
          <DatosGeneralesForm
            draft={drafts.details}
            currentDetails={patient?.details ?? null}
            onSave={(details) =>
              onDraftsChange((prev) => ({ ...prev, details }))
            }
          />
        </TabsContent>
        <TabsContent
          value="sintomas"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          <SintomasForm
            draft={drafts.symptomReport}
            enrollmentSymptomReport={enrollmentSymptomReport}
            hospitals={hospitals}
            historical={isHistorical}
            showPrimaryCareViaSepaQuestions={showPrimaryCareViaSepaQuestions}
            onOpenNewHospital={openNewHospital}
            diagnosticStatusSection={
              <DiagnosticStatusSection
                key={`${diagnosticStatus?.id ?? "none"}:${drafts.diagnosticStatus?.status ?? "none"}:${drafts.diagnosticStatus?.eventId ?? "none"}`}
                current={diagnosticStatus}
                isLoading={isDiagnosticStatusLoading}
                locked={lockDiagnosticSearch}
                draft={drafts.diagnosticStatus}
                onDraftChange={(diagnosticStatus) =>
                  onDraftsChange((prev) => ({
                    ...prev,
                    diagnosticStatus,
                  }))
                }
              />
            }
            nonOncologicalFollowUpSection={
              showInlineNonOncologicalFollowUp ? (
                <div className="border-border/60 space-y-3 border-t pt-4 md:col-span-2">
                  <div>
                    <h3 className="text-base font-semibold">
                      Diagnóstico no oncológico
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      El cáncer quedó descartado. Registra el diagnóstico no
                      oncológico y el seguimiento asociado.
                    </p>
                  </div>
                  <NonOncologicalFollowUpForm
                    key={drafts.nonOncologicalFollowUp?.id ?? "inline-new"}
                    draft={drafts.nonOncologicalFollowUp}
                    diagnosticStatusEventId={
                      nonOncologicalDiagnosticStatusEventId
                    }
                    onSave={(nonOncologicalFollowUp) =>
                      onDraftsChange((prev) => ({
                        ...prev,
                        nonOncologicalFollowUp,
                      }))
                    }
                  />
                </div>
              ) : null
            }
            onSave={(symptomReport) =>
              onDraftsChange((prev) => ({ ...prev, symptomReport }))
            }
          />
        </TabsContent>
        <TabsContent
          value="antecedentes"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          <AntecedentesForm
            draft={drafts.healthBackground}
            assessments={patient?.healthBackgroundAssessments ?? []}
            onSave={(healthBackground) =>
              onDraftsChange((prev) => ({ ...prev, healthBackground }))
            }
          />
        </TabsContent>
        <TabsContent
          value="direcciones"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          <AddressForm
            draft={drafts.address}
            addresses={addresses}
            onSave={(address) =>
              onDraftsChange((prev) => ({ ...prev, address }))
            }
          />
        </TabsContent>
        <TabsContent
          value="contacto"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          {patient ? (
            <div className="space-y-3">
              {isHistorical && drafts.contact ? (
                <p className="text-muted-foreground rounded-md border border-dashed px-3 py-2 text-xs">
                  Interlocutor en borrador:{" "}
                  <span className="text-foreground font-medium">
                    {drafts.contact.kind === "PATIENT"
                      ? "Paciente"
                      : "Acompañante"}
                  </span>
                </p>
              ) : null}
              <FollowUpContactForm
                key={companions.map((link) => link.id).join(",")}
                patient={patient}
                companions={companions}
                initialContactId={
                  drafts.contact?.interlocutorId ??
                  currentFollowUp?.interlocutorId
                }
                isPending={contactMutation.isPending}
                onSubmit={async (values) => contactMutation.mutateAsync(values)}
              />
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Cargando contacto...
            </p>
          )}
        </TabsContent>
        <TabsContent
          value="diagnostico"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          <DiagnosticoForm
            draft={drafts.diagnoses}
            hospitals={hospitals}
            currentDiagnoses={currentDiagnoses}
            onOpenNewHospital={openNewHospital}
            onViewDiagnosis={onViewDiagnosis}
            viewingDiagnosisId={viewingDiagnosisId}
            allowCorrections={!isHistorical}
            onSave={(diagnoses) =>
              onDraftsChange((prev) => ({ ...prev, diagnoses }))
            }
          />
        </TabsContent>
        <TabsContent
          value="tratamiento"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          <TratamientosForm
            patientId={patientId}
            draft={drafts.treatments}
            hospitals={hospitals}
            diagnoses={diagnoses}
            treatments={patient?.treatments ?? []}
            diagnosisDrafts={drafts.diagnoses}
            onOpenNewHospital={openNewHospital}
            onViewTreatment={onViewTreatment}
            viewingTreatmentId={viewingTreatmentId}
            onSave={(treatments) =>
              onDraftsChange((prev) => ({ ...prev, treatments }))
            }
          />
        </TabsContent>
        <TabsContent value="seguro" keepMounted className="min-w-0 flex-1 pr-1">
          <SeguroForm
            insuranceDraft={drafts.insurance}
            sisDraft={drafts.sisAffiliation}
            currentInsurance={patient?.insurance.find((item) => item.isCurrent)}
            currentSisAffiliation={patient?.sisAffiliations[0]}
            onSave={(insurance, sisAffiliation) =>
              onDraftsChange((prev) => ({ ...prev, insurance, sisAffiliation }))
            }
          />
        </TabsContent>
        <TabsContent value="social" keepMounted className="min-w-0 flex-1 pr-1">
          <SeguimientoSocialForm
            draft={drafts.social}
            dropout={drafts.programDropout}
            allowDropout={
              isHistorical && patient?.activityStatus !== "INACTIVE"
            }
            currentDetails={patient?.details ?? null}
            onSave={(social, programDropout) =>
              onDraftsChange((prev) => ({ ...prev, social, programDropout }))
            }
          />
        </TabsContent>
        <TabsContent
          value="derivaciones"
          keepMounted
          className="min-w-0 flex-1 pr-1"
        >
          <SocialReferralsTab
            patientId={patientId}
            hospitals={hospitals}
            insuranceType={
              drafts.insurance?.insuranceType ??
              patient?.insurance.find((item) => item.isCurrent)
                ?.insuranceType ??
              null
            }
            hasConadisCard={
              drafts.social?.hasConadisCard ??
              patient?.details?.hasConadisCard ??
              null
            }
            drafts={drafts}
            onDraftsChange={onDraftsChange}
          />
        </TabsContent>
      </Tabs>
      <CreateHealthCenterDialog
        open={newHospitalOpen}
        onOpenChange={(open) => {
          setNewHospitalOpen(open)
          if (!open) applyCreatedHospital.current = null
        }}
        onCreated={(center) => applyCreatedHospital.current?.(center.id)}
      />
    </>
  )
}

function DraftDot() {
  return (
    <span
      className="bg-primary size-1.5 shrink-0 rounded-full"
      aria-label="Cambios pendientes"
    />
  )
}

type HealthBackgroundFormValues = {
  hasPsychiatry: boolean | undefined
  activeComorbidities: Array<{
    conditionName: string
    treatmentDescription: string
    followUpSpecialty: string
  }>
  limitations: Array<{
    description: string
    cause: NonNullable<
      NonNullable<
        HealthBackgroundAssessmentDraft["limitations"]
      >[number]["cause"]
    >
  }>
  familyCancerHistory: Array<{
    relationship: string
    cancerType: string
  }>
}

function AntecedentesForm({
  draft,
  assessments,
  onSave,
}: {
  draft: HealthBackgroundAssessmentDraft | undefined
  assessments: PatientHealthBackgroundAssessment[]
  onSave: (healthBackground: HealthBackgroundAssessmentDraft) => void
}) {
  const [historyOpen, setHistoryOpen] = useState(false)
  const { control, handleSubmit, register, reset, setValue } =
    useForm<HealthBackgroundFormValues>({
      defaultValues: {
        hasPsychiatry: draft?.hasPsychiatry,
        activeComorbidities: (draft?.activeComorbidities ?? []).map((item) => ({
          conditionName: item.conditionName,
          treatmentDescription: item.treatmentDescription ?? "",
          followUpSpecialty: item.followUpSpecialty ?? "",
        })),
        limitations: (draft?.limitations ?? []).map((item) => ({
          description: item.description,
          cause: item.cause,
        })),
        familyCancerHistory: (draft?.familyCancerHistory ?? []).map((item) => ({
          relationship: item.relationship,
          cancerType: item.cancerType ?? "",
        })),
      },
    })
  const {
    fields: comorbidityFields,
    append: appendComorbidity,
    remove: removeComorbidity,
  } = useFieldArray({ control, name: "activeComorbidities" })
  const {
    fields: limitationFields,
    append: appendLimitation,
    remove: removeLimitation,
  } = useFieldArray({ control, name: "limitations" })
  const {
    fields: familyHistoryFields,
    append: appendFamilyHistory,
    remove: removeFamilyHistory,
  } = useFieldArray({ control, name: "familyCancerHistory" })
  const psychiatry = useWatch({ control, name: "hasPsychiatry" })
  const limitations = useWatch({ control, name: "limitations" }) ?? []

  useEffect(() => {
    reset({
      hasPsychiatry: draft?.hasPsychiatry,
      activeComorbidities: (draft?.activeComorbidities ?? []).map((item) => ({
        conditionName: item.conditionName,
        treatmentDescription: item.treatmentDescription ?? "",
        followUpSpecialty: item.followUpSpecialty ?? "",
      })),
      limitations: (draft?.limitations ?? []).map((item) => ({
        description: item.description,
        cause: item.cause,
      })),
      familyCancerHistory: (draft?.familyCancerHistory ?? []).map((item) => ({
        relationship: item.relationship,
        cancerType: item.cancerType ?? "",
      })),
    })
  }, [draft, reset])

  function onSubmit(values: HealthBackgroundFormValues) {
    const activeComorbidities = values.activeComorbidities.map(
      (item, index) => {
        const conditionName = item.conditionName.trim()
        if (!conditionName) {
          throw new Error(
            `Completa la condición de la comorbilidad ${index + 1}`,
          )
        }
        return {
          conditionName,
          treatmentDescription: item.treatmentDescription.trim() || undefined,
          followUpSpecialty: item.followUpSpecialty.trim() || undefined,
        }
      },
    )
    const limitations = values.limitations.map((item, index) => {
      const description = item.description.trim()
      if (!description) {
        throw new Error(`Completa la descripción de la limitación ${index + 1}`)
      }
      return { description, cause: item.cause }
    })
    const familyCancerHistory = values.familyCancerHistory.map(
      (item, index) => {
        const relationship = item.relationship.trim()
        if (!relationship) {
          throw new Error(
            `Completa el parentesco del antecedente familiar ${index + 1}`,
          )
        }
        return {
          relationship,
          cancerType: item.cancerType.trim() || undefined,
        }
      },
    )

    onSave({
      hasPsychiatry: values.hasPsychiatry,
      ...(activeComorbidities.length ? { activeComorbidities } : {}),
      ...(limitations.length ? { limitations } : {}),
      ...(familyCancerHistory.length ? { familyCancerHistory } : {}),
    })
    toast.success("Antecedentes guardados en el borrador")
  }

  return (
    <form
      onSubmit={handleSubmit((values) => {
        try {
          onSubmit(values)
        } catch (error) {
          toast.error((error as Error).message)
        }
      })}
      className="space-y-5"
    >
      {assessments.length > 0 ? (
        <Button
          type="button"
          variant="outline"
          className="h-auto w-full justify-between gap-4 rounded-lg p-3 text-left whitespace-normal"
          onClick={() => setHistoryOpen(true)}
        >
          <span className="flex min-w-0 items-start gap-3">
            <span className="bg-primary/10 text-primary mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full">
              <History className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-medium">
                Antecedentes ya registrados
              </span>
              <span className="text-muted-foreground mt-0.5 block text-xs">
                {assessments.length === 1
                  ? "Hay 1 evaluación guardada para consultar."
                  : `Hay ${assessments.length} evaluaciones guardadas para consultar.`}
              </span>
            </span>
          </span>
          <span className="text-primary flex shrink-0 items-center gap-1 text-xs font-medium">
            Ver historial
            <ChevronRight className="size-4" />
          </span>
        </Button>
      ) : (
        <div className="rounded-lg border border-dashed p-3">
          <p className="text-sm font-medium">No hay antecedentes registrados</p>
          <p className="text-muted-foreground mt-1 text-xs">
            La información que guardes aquí aparecerá en el historial del
            paciente.
          </p>
        </div>
      )}

      <AntecedentesHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        assessments={assessments}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TriSelect
          label="¿Tiene antecedentes de psiquiatría?"
          value={psychiatry}
          onChange={(value) => setValue("hasPsychiatry", value)}
        />
      </div>

      <RepeatableSection
        title="Comorbilidades activas"
        description="Condición requerida; tratamiento y especialidad son opcionales."
        addLabel="Agregar comorbilidad"
        onAdd={() =>
          appendComorbidity({
            conditionName: "",
            treatmentDescription: "",
            followUpSpecialty: "",
          })
        }
      >
        {comorbidityFields.map((field, index) => (
          <div key={field.id} className="space-y-3 rounded-lg border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Comorbilidad {index + 1}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Quitar comorbilidad ${index + 1}`}
                onClick={() => removeComorbidity(index)}
              >
                <Minus className="size-3.5" />
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor={`follow-up-comorbidity-${field.id}`}>
                  Condición <span className="text-destructive">*</span>
                </Label>
                <Input
                  id={`follow-up-comorbidity-${field.id}`}
                  {...register(`activeComorbidities.${index}.conditionName`)}
                  placeholder="Ej: Hipertensión"
                />
              </div>
              <div className="space-y-2">
                <Label>Tratamiento</Label>
                <Input
                  {...register(
                    `activeComorbidities.${index}.treatmentDescription`,
                  )}
                  placeholder="Tratamiento actual"
                />
              </div>
              <div className="space-y-2">
                <Label>Especialidad de seguimiento</Label>
                <Input
                  {...register(
                    `activeComorbidities.${index}.followUpSpecialty`,
                  )}
                  placeholder="Ej: Cardiología"
                />
              </div>
            </div>
          </div>
        ))}
      </RepeatableSection>

      <RepeatableSection
        title="Limitaciones"
        description="La descripción es requerida y la causa se registra con una etiqueta en español."
        addLabel="Agregar limitación"
        onAdd={() => appendLimitation({ description: "", cause: "DIAGNOSIS" })}
      >
        {limitationFields.map((field, index) => (
          <div
            key={field.id}
            className="grid grid-cols-1 gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,1fr)_14rem_auto]"
          >
            <div className="space-y-2">
              <Label htmlFor={`follow-up-limitation-${field.id}`}>
                Descripción <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id={`follow-up-limitation-${field.id}`}
                {...register(`limitations.${index}.description`)}
                placeholder="Describe la limitación"
                className="min-h-16"
              />
            </div>
            <div className="space-y-2">
              <Label>Causa</Label>
              <Select
                items={HEALTH_BACKGROUND_CAUSES}
                value={limitations[index]?.cause ?? "DIAGNOSIS"}
                onValueChange={(value) =>
                  setValue(
                    `limitations.${index}.cause`,
                    value as HealthBackgroundFormValues["limitations"][number]["cause"],
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HEALTH_BACKGROUND_CAUSES.map((cause) => (
                    <SelectItem key={cause.value} value={cause.value}>
                      {cause.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="self-end"
              aria-label={`Quitar limitación ${index + 1}`}
              onClick={() => removeLimitation(index)}
            >
              <Minus className="size-3.5" />
            </Button>
          </div>
        ))}
      </RepeatableSection>

      <RepeatableSection
        title="Antecedentes familiares de cáncer"
        description="El parentesco es requerido; el tipo de cáncer es opcional."
        addLabel="Agregar antecedente familiar"
        onAdd={() => appendFamilyHistory({ relationship: "", cancerType: "" })}
      >
        {familyHistoryFields.map((field, index) => (
          <div
            key={field.id}
            className="grid grid-cols-1 gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          >
            <div className="space-y-2">
              <Label htmlFor={`follow-up-family-history-${field.id}`}>
                Parentesco <span className="text-destructive">*</span>
              </Label>
              <Input
                id={`follow-up-family-history-${field.id}`}
                {...register(`familyCancerHistory.${index}.relationship`)}
                placeholder="Ej: Madre"
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo de cáncer</Label>
              <Input
                {...register(`familyCancerHistory.${index}.cancerType`)}
                placeholder="Ej: Cáncer de mama"
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="self-end"
              aria-label={`Quitar antecedente familiar ${index + 1}`}
              onClick={() => removeFamilyHistory(index)}
            >
              <Minus className="size-3.5" />
            </Button>
          </div>
        ))}
      </RepeatableSection>

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm">
          Guardar antecedentes
        </Button>
        <DraftBadge saved={Boolean(draft)} />
      </div>
    </form>
  )
}

function AntecedentesHistoryDialog({
  open,
  onOpenChange,
  assessments,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  assessments: PatientHealthBackgroundAssessment[]
}) {
  const orderedAssessments = [...assessments].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100vh-2rem)] flex-col gap-5 overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-8">
            <History className="text-primary size-4" />
            Historial de antecedentes y comorbilidades
          </DialogTitle>
          <DialogDescription>
            Revisa lo registrado en cada seguimiento antes de agregar nueva
            información.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
          {orderedAssessments.length > 0 ? (
            orderedAssessments.map((assessment, index) => (
              <article
                key={assessment.id}
                className="bg-muted/20 rounded-xl border p-4"
              >
                <header className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <p className="text-sm font-medium">Registro {index + 1}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatHealthBackgroundDate(assessment.createdAt)}
                  </p>
                </header>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <HistoryCategory title="Antecedente de psiquiatría">
                    <p className="text-sm font-medium">
                      {assessment.hasPsychiatry === null
                        ? "Sin dato"
                        : assessment.hasPsychiatry
                          ? "Sí"
                          : "No"}
                    </p>
                  </HistoryCategory>

                  <HistoryCategory title="Antecedentes familiares de cáncer">
                    {assessment.familyCancerHistory.length > 0 ? (
                      <div className="space-y-2">
                        {assessment.familyCancerHistory.map((history) => (
                          <div
                            key={history.id}
                            className="bg-background rounded-lg border p-3 text-sm"
                          >
                            <p className="font-medium">
                              {history.relationship}
                            </p>
                            <p className="text-muted-foreground mt-1 text-xs">
                              {history.cancerType ??
                                "Tipo de cáncer no especificado"}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <HistoryEmpty message="No se registraron antecedentes familiares." />
                    )}
                  </HistoryCategory>

                  <HistoryCategory
                    title="Comorbilidades"
                    className="sm:col-span-2"
                  >
                    {assessment.activeComorbidities.length > 0 ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {assessment.activeComorbidities.map((comorbidity) => (
                          <div
                            key={comorbidity.id}
                            className="bg-background rounded-lg border p-3 text-sm"
                          >
                            <p className="font-medium">
                              {comorbidity.conditionName}
                            </p>
                            {comorbidity.treatmentDescription && (
                              <p className="text-muted-foreground mt-2 text-xs">
                                <span className="font-medium">
                                  Tratamiento:
                                </span>{" "}
                                {comorbidity.treatmentDescription}
                              </p>
                            )}
                            {comorbidity.followUpSpecialty && (
                              <p className="text-muted-foreground mt-1 text-xs">
                                <span className="font-medium">
                                  Especialidad:
                                </span>{" "}
                                {comorbidity.followUpSpecialty}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <HistoryEmpty message="No se registraron comorbilidades." />
                    )}
                  </HistoryCategory>

                  <HistoryCategory
                    title="Limitaciones"
                    className="sm:col-span-2"
                  >
                    {assessment.limitations.length > 0 ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {assessment.limitations.map((limitation) => (
                          <div
                            key={limitation.id}
                            className="bg-background flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
                          >
                            <p>{limitation.description}</p>
                            <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs">
                              {limitationCauseLabel(limitation.cause)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <HistoryEmpty message="No se registraron limitaciones." />
                    )}
                  </HistoryCategory>
                </div>
              </article>
            ))
          ) : (
            <HistoryEmpty message="No hay antecedentes guardados todavía." />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function HistoryCategory({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`space-y-2 ${className ?? ""}`}>
      <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}

function HistoryEmpty({ message }: { message: string }) {
  return <p className="text-muted-foreground text-xs">{message}</p>
}

function formatHealthBackgroundDate(value: string) {
  return new Date(value).toLocaleString("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function limitationCauseLabel(
  cause: PatientHealthBackgroundAssessment["limitations"][number]["cause"],
) {
  return (
    HEALTH_BACKGROUND_CAUSES.find((option) => option.value === cause)?.label ??
    "Causa no especificada"
  )
}

function RepeatableSection({
  title,
  description,
  addLabel,
  onAdd,
  children,
}: {
  title: string
  description: string
  addLabel: string
  onAdd: () => void
  children: ReactNode
}) {
  return (
    <section className="space-y-3 border-t pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-muted-foreground text-xs">{description}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 gap-1.5"
          onClick={onAdd}
        >
          <Plus className="size-3.5" />
          {addLabel}
        </Button>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function asDurationDraft(
  value:
    | {
        valueMin?: number | null
        valueMax?: number | null
        unit: NonNullable<DurationDraft["unit"]>
      }
    | null
    | undefined,
): DurationDraft | undefined {
  if (!value) return undefined
  return {
    valueMin: value.valueMin ?? undefined,
    ...(value.valueMax !== undefined && value.valueMax !== null
      ? { valueMax: value.valueMax }
      : {}),
    unit: value.unit,
  }
}

// ── Direcciones ──

const ADDRESS_TYPES = [
  { value: "PERMANENT", label: "Permanente" },
  { value: "TEMPORARY", label: "Temporal" },
] as const

const DEPARTMENT_OPTIONS = DEPARTMENTS

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

type AddressFormValues = Omit<
  CreatePatientAddressInput,
  "followUpId" | "travelTimeToHospital"
> & { travelTimeToHospital?: DurationDraft }

function AddressForm({
  draft,
  addresses,
  onSave,
}: {
  draft: Omit<CreatePatientAddressInput, "followUpId"> | undefined
  addresses: PatientAddress[]
  onSave: (address: Omit<CreatePatientAddressInput, "followUpId">) => void
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<AddressFormValues>({
    defaultValues: {
      type: draft?.type ?? "PERMANENT",
      isPrimary:
        draft?.type === "TEMPORARY" ? false : (draft?.isPrimary ?? true),
      address: draft?.address ?? "",
      district: draft?.district ?? "",
      province: draft?.province ?? "",
      department: draft?.department,
      reference: draft?.reference ?? "",
      locationUrl: draft?.locationUrl ?? "",
      locationShareStatus: draft?.locationShareStatus,
      locationShareStatusOther: draft?.locationShareStatusOther,
      housingType: draft?.housingType,
      housingTypeOther: draft?.housingTypeOther,
      shelterName: draft?.shelterName,
      travelTimeToHospital: normalizeDuration(draft?.travelTimeToHospital),
      averageLodgingCost: draft?.averageLodgingCost,
      averageLodgingCostPeriod: draft?.averageLodgingCostPeriod,
      dniMatchesAddress: draft?.dniMatchesAddress,
      validFrom: draft?.validFrom ?? "",
      validTo: draft?.validTo ?? "",
    },
  })

  const addressType = watch("type")
  const isPrimary = watch("isPrimary")
  const dniMatchesAddress = watch("dniMatchesAddress")
  const department = watch("department")
  const housing = watch()
  const housingType =
    addressType === "TEMPORARY" ? housing.housingType : undefined
  const asksAddress =
    addressType !== "TEMPORARY" || housingAsksAddress(housingType)

  function updateHousing(partial: Partial<EnrollmentAddressRequest>) {
    for (const [key, value] of Object.entries(partial))
      setValue(key as keyof AddressFormValues, value as never)
  }

  function submit(values: AddressFormValues) {
    let housingAnswers: ReturnType<typeof housingPayloadFields>
    try {
      housingAnswers = housingPayloadFields(values)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Revisa la vivienda")
      return
    }
    if (
      housingAnswers.asksAddress &&
      !values.address?.trim() &&
      !values.district?.trim()
    ) {
      toast.error("Indica al menos la dirección o el distrito")
      return
    }
    if (values.type === "TEMPORARY" && !housingAnswers.fields.housingType) {
      toast.error("Indica qué tipo de vivienda provisional es")
      return
    }
    const { asksAddress: withAddress, fields } = housingAnswers
    onSave({
      type: values.type,
      isPrimary: values.type === "TEMPORARY" ? false : values.isPrimary,
      address: withAddress ? values.address?.trim() || undefined : undefined,
      district: withAddress ? values.district?.trim() || undefined : undefined,
      province: withAddress ? values.province?.trim() || undefined : undefined,
      department: withAddress ? values.department : undefined,
      reference: withAddress
        ? values.reference?.trim() || undefined
        : undefined,
      ...fields,
      dniMatchesAddress: values.dniMatchesAddress,
      validFrom: values.validFrom || undefined,
      validTo: values.validTo || undefined,
    })
    toast.success("Dirección guardada en el borrador")
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium">Historial de direcciones</p>
        {addresses.length ? (
          <div className="mt-3 space-y-2">
            {addresses.map((address) => (
              <div
                key={address.id}
                className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm"
              >
                <span className="font-medium">
                  {address.address ?? address.district ?? "Sin detalle"}
                </span>
                <span className="text-muted-foreground">
                  {[address.district, address.province, address.department]
                    .filter(Boolean)
                    .join(", ")}
                </span>
                {address.locationUrl && isHttpUrl(address.locationUrl) && (
                  <a
                    href={address.locationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary text-xs underline underline-offset-4"
                  >
                    Abrir ubicación
                  </a>
                )}
                <span className="ml-auto flex gap-1.5">
                  {address.isPrimary && (
                    <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs">
                      Principal
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${address.isActive ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}
                  >
                    {address.isActive ? "Activa" : "Histórica"}
                  </span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground mt-2 text-sm">
            No hay direcciones registradas.
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit(submit)} className="space-y-4 border-t pt-4">
        <p className="text-sm font-medium">Nueva dirección</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select
              items={ADDRESS_TYPES}
              value={addressType}
              onValueChange={(value) => {
                const nextType = value as AddressFormValues["type"]
                setValue("type", nextType)
                if (nextType === "TEMPORARY") setValue("isPrimary", false)
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ADDRESS_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {addressType === "TEMPORARY" && (
            <div className="md:col-span-2">
              <HousingTypeQuestion address={housing} onChange={updateHousing} />
            </div>
          )}
          {housingType === HOUSING_SHELTER_CODE && (
            <div className="md:col-span-2">
              <ShelterNameField address={housing} onChange={updateHousing} />
            </div>
          )}
          {housingType === HOUSING_LODGING_CODE && (
            <div className="md:col-span-2">
              <LodgingFields address={housing} onChange={updateHousing} />
            </div>
          )}
          {asksAddress && (
            <>
              <div className="space-y-2">
                <Label>Departamento</Label>
                <Select
                  items={DEPARTMENT_OPTIONS.map((value) => ({
                    value: value.value,
                    label: value.label,
                  }))}
                  value={department ?? ""}
                  onValueChange={(value) =>
                    setValue(
                      "department",
                      value as AddressFormValues["department"],
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {DEPARTMENT_OPTIONS.map((department) => (
                      <SelectItem
                        key={department.value}
                        value={department.value}
                      >
                        {department.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Dirección</Label>
                <Input
                  {...register("address")}
                  placeholder="Av. Principal 123"
                />
              </div>
              <div className="space-y-2">
                <Label>Distrito</Label>
                <Input {...register("district")} placeholder="Miraflores" />
              </div>
              <div className="space-y-2">
                <Label>Provincia</Label>
                <Input {...register("province")} placeholder="Lima" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Referencia</Label>
                <Input
                  {...register("reference")}
                  placeholder="Frente al parque"
                />
              </div>
              <div className="md:col-span-2">
                <LocationShareQuestion
                  address={housing}
                  onChange={updateHousing}
                />
              </div>
              {asksLocationUrl(housing) && (
                <div className="space-y-2 md:col-span-2">
                  <Label>Ubicación web de la residencia</Label>
                  <Input
                    type="url"
                    {...register("locationUrl", {
                      validate: (value) =>
                        !value ||
                        isHttpUrl(value.trim()) ||
                        "Usa una URL http o https",
                    })}
                    placeholder="https://maps.google.com/..."
                  />
                  {errors.locationUrl?.message && (
                    <p className="text-destructive text-xs">
                      {errors.locationUrl.message}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          <div className="space-y-2">
            <Label>Vigente desde</Label>
            <Input type="date" {...register("validFrom")} />
          </div>
          <div className="space-y-2">
            <Label>Vigente hasta</Label>
            <Input type="date" {...register("validTo")} />
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={addressType === "PERMANENT" && isPrimary}
              disabled={addressType === "TEMPORARY"}
              onCheckedChange={(value) => setValue("isPrimary", !!value)}
            />
            Dirección principal
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={dniMatchesAddress === true}
              onCheckedChange={(value) =>
                setValue("dniMatchesAddress", value ? true : undefined)
              }
            />
            Coincide con el DNI
          </label>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm">
            Guardar dirección
          </Button>
          <DraftBadge saved={Boolean(draft)} />
        </div>
      </form>
    </div>
  )
}

// ── Datos generales ──

interface DatosGeneralesValues {
  requiresTranslation: boolean
  travelTimeToHospital: DurationDraft | undefined
}

function DatosGeneralesForm({
  draft,
  currentDetails,
  onSave,
}: {
  draft: PatientDetailsInput | undefined
  currentDetails: PatientDetailsResponse["details"] | null
  onSave: (details: PatientDetailsInput) => void
}) {
  const { handleSubmit, watch, setValue, reset } =
    useForm<DatosGeneralesValues>({
      defaultValues: {
        requiresTranslation:
          draft?.requiresTranslation ??
          currentDetails?.requiresTranslation ??
          false,
        travelTimeToHospital: asDurationDraft(
          draft?.travelTimeToHospital ?? currentDetails?.travelTimeToHospital,
        ),
      },
    })

  const travelTimeToHospital = watch("travelTimeToHospital")

  useEffect(() => {
    if (!currentDetails && !draft) return
    reset({
      requiresTranslation:
        draft?.requiresTranslation ??
        currentDetails?.requiresTranslation ??
        false,
      travelTimeToHospital: asDurationDraft(
        draft?.travelTimeToHospital ?? currentDetails?.travelTimeToHospital,
      ),
    })
  }, [currentDetails, draft, reset])

  function onSubmit(values: DatosGeneralesValues) {
    onSave({
      requiresTranslation: values.requiresTranslation,
      travelTimeToHospital: toDurationInput(values.travelTimeToHospital),
    })
    toast.success("Datos generales guardados en el borrador")
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex items-center gap-3 space-y-2 pt-2">
          <Checkbox
            checked={watch("requiresTranslation")}
            onCheckedChange={(v) => setValue("requiresTranslation", !!v)}
            id="requiresTranslation"
          />
          <Label htmlFor="requiresTranslation" className="cursor-pointer">
            Requiere traducción
          </Label>
        </div>
        <DurationInput
          label="Tiempo de viaje al hospital"
          units={["MINUTE", "HOUR", "DAY"]}
          defaultUnit="HOUR"
          singleValue
          value={travelTimeToHospital}
          onChange={(value) => setValue("travelTimeToHospital", value)}
        />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm">
          Guardar datos generales
        </Button>
        <DraftBadge saved={Boolean(draft)} />
      </div>
    </form>
  )
}

function NonOncologicalFollowUpForm({
  draft,
  diagnosticStatusEventId,
  onSave,
}: {
  draft: NonOncologicalFollowUpDraft | undefined
  diagnosticStatusEventId?: string | null
  onSave: (draft: NonOncologicalFollowUpDraft) => void
}) {
  const [diagnosis, setDiagnosis] = useState(draft?.diagnosis ?? "")
  const [occurredOn, setOccurredOn] = useState(draft?.occurredOn ?? "")
  const [receivesTreatment, setReceivesTreatment] = useState<
    boolean | null | undefined
  >(draft?.receivesTreatment)
  const [treatmentName, setTreatmentName] = useState(draft?.treatmentName ?? "")
  const [medication, setMedication] = useState(draft?.medication ?? "")
  const [treatmentFrequency, setTreatmentFrequency] = useState(
    draft?.treatmentFrequency,
  )
  const [hasControls, setHasControls] = useState<boolean | null | undefined>(
    draft?.hasControls,
  )
  const [controlSpecialty, setControlSpecialty] = useState(
    draft?.controlSpecialty ?? "",
  )
  const [controlPeriodicity, setControlPeriodicity] = useState(
    draft?.controlPeriodicity,
  )
  const [status, setStatus] = useState<"ACTIVE" | "DISCHARGED">(
    draft?.status ?? "ACTIVE",
  )
  const [dischargedOn, setDischargedOn] = useState(draft?.dischargedOn ?? "")
  const [dischargeReason, setDischargeReason] = useState(
    draft?.dischargeReason ?? "",
  )

  function save() {
    if (!diagnosis.trim()) {
      toast.error("Indica el diagnóstico no oncológico")
      return
    }
    if (hasControls === true && !controlSpecialty.trim()) {
      toast.error("Indica la especialidad de los controles")
      return
    }
    // El backend exige la frecuencia junto con la especialidad.
    if (hasControls === true && controlPeriodicity?.valueMin == null) {
      toast.error("Indica la periodicidad de los controles")
      return
    }
    if (status === "DISCHARGED" && !dischargeReason.trim()) {
      toast.error("Indica el motivo del alta")
      return
    }
    onSave({
      id: draft?.id,
      diagnosticStatusEventId:
        diagnosticStatusEventId ?? draft?.diagnosticStatusEventId ?? null,
      diagnosis: diagnosis.trim(),
      occurredOn: occurredOn || null,
      receivesTreatment,
      treatmentName:
        receivesTreatment === false ? null : treatmentName.trim() || null,
      medication:
        receivesTreatment === false ? null : medication.trim() || null,
      treatmentFrequency,
      hasControls,
      controlSpecialty: hasControls === true ? controlSpecialty.trim() : null,
      controlPeriodicity,
      status,
      dischargedOn: status === "DISCHARGED" ? dischargedOn || null : null,
      dischargeReason: status === "DISCHARGED" ? dischargeReason.trim() : null,
    })
    toast.success("Seguimiento no oncológico guardado en el borrador")
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Label>Diagnóstico no oncológico *</Label>
          <Input
            value={diagnosis}
            onChange={(event) => setDiagnosis(event.target.value)}
            placeholder="Ej. gastritis, anemia, hipertensión"
          />
        </div>
        <div className="space-y-2">
          <Label>Fecha del hecho</Label>
          <Input
            type="date"
            value={occurredOn}
            onChange={(event) => setOccurredOn(event.target.value)}
          />
        </div>
        <ClinicalTriSelect
          label="¿Recibe tratamiento?"
          value={receivesTreatment}
          onChange={setReceivesTreatment}
        />
        {receivesTreatment === true && (
          <>
            <div className="space-y-2">
              <Label>Nombre del tratamiento</Label>
              <Input
                value={treatmentName}
                onChange={(event) => setTreatmentName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Medicación</Label>
              <Input
                value={medication}
                onChange={(event) => setMedication(event.target.value)}
              />
            </div>
            <DurationInput
              label="Frecuencia del tratamiento"
              units={["DAY", "WEEK", "MONTH", "YEAR"]}
              defaultUnit="WEEK"
              singleValue
              value={treatmentFrequency}
              onChange={setTreatmentFrequency}
            />
          </>
        )}
        <ClinicalTriSelect
          label="¿Mantiene controles?"
          value={hasControls}
          onChange={setHasControls}
        />
        {hasControls === true && (
          <>
            <div className="space-y-2">
              <Label>Especialidad de control *</Label>
              <CatalogSelect
                kind="medical_specialty"
                value={controlSpecialty || null}
                onValueChange={(code) => setControlSpecialty(code ?? "")}
                placeholder="Seleccionar especialidad"
              />
            </div>
            <DurationInput
              label="Periodicidad de controles *"
              units={["WEEK", "MONTH", "YEAR"]}
              defaultUnit="MONTH"
              singleValue
              value={controlPeriodicity}
              onChange={setControlPeriodicity}
            />
          </>
        )}
        <div className="space-y-2">
          <Label>Estado</Label>
          <Select
            items={NON_ONCOLOGICAL_STATUS_ITEMS}
            value={status}
            onValueChange={(value) =>
              setStatus(value as "ACTIVE" | "DISCHARGED")
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NON_ONCOLOGICAL_STATUS_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {status === "DISCHARGED" && (
          <>
            <div className="space-y-2">
              <Label>Fecha del alta</Label>
              <Input
                type="date"
                value={dischargedOn}
                onChange={(event) => setDischargedOn(event.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Motivo del alta *</Label>
              <Textarea
                value={dischargeReason}
                onChange={(event) => setDischargeReason(event.target.value)}
                className="min-h-20"
              />
            </div>
          </>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" size="sm" onClick={save}>
          Guardar seguimiento no oncológico
        </Button>
        <DraftBadge saved={Boolean(draft)} />
      </div>
    </div>
  )
}

// ── Síntomas ──

function ReportedDiagnosisFields({
  value,
  onChange,
}: {
  value: string
  onChange: (next: string) => void
}) {
  const { data: items = [], isFetched } = useCatalog("cancer_diagnosis")
  const codes = new Set(catalogSelectItems(items).map((item) => item.value))
  const [nonOncological, setNonOncological] = useState(
    () => Boolean(value) && !codes.has(value),
  )

  useEffect(() => {
    if (!isFetched) return
    if (value && !codes.has(value)) setNonOncological(true)
  }, [isFetched, value, items])

  return (
    <div className="space-y-2 md:col-span-2">
      <Label>¿Cuál? *</Label>
      <CatalogSelect
        kind="cancer_diagnosis"
        value={nonOncological ? NON_ONCOLOGICAL_DIAGNOSIS : value || null}
        extraItems={[
          {
            value: NON_ONCOLOGICAL_DIAGNOSIS,
            label: "Otro (no oncológico)",
          },
        ]}
        onValueChange={(code) => {
          if (code === NON_ONCOLOGICAL_DIAGNOSIS) {
            setNonOncological(true)
            if (value && codes.has(value)) onChange("")
            return
          }
          setNonOncological(false)
          onChange(code ?? "")
        }}
      />
      {nonOncological && (
        <Input
          value={value && !codes.has(value) ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Escriba el diagnóstico no oncológico"
        />
      )}
    </div>
  )
}

type SymptomFormValues = Omit<
  CreatePatientSymptomReportInput,
  | "followUpId"
  | "symptomDuration"
  | "symptomFrequency"
  | "diagnosisSearchDuration"
  | "reportedTreatmentFrequency"
> & {
  diagnosisSearchDuration?: DurationDraft
  reportedTreatmentFrequency?: DurationDraft
}

function SintomasForm({
  draft,
  enrollmentSymptomReport,
  hospitals,
  historical,
  showPrimaryCareViaSepaQuestions,
  onOpenNewHospital,
  diagnosticStatusSection,
  nonOncologicalFollowUpSection,
  onSave,
}: {
  draft: SymptomReportDraft | undefined
  enrollmentSymptomReport: PatientSymptomReport | undefined
  hospitals: Array<{ id: string; name: string }>
  historical: boolean
  showPrimaryCareViaSepaQuestions: boolean
  onOpenNewHospital: (apply: (id: string) => void) => void
  diagnosticStatusSection?: ReactNode
  nonOncologicalFollowUpSection?: ReactNode
  onSave: (symptomReport: SymptomReportDraft) => void
}) {
  const initialDraft = {
    ...(enrollmentSymptomReport
      ? enrollmentSymptomDraft(enrollmentSymptomReport)
      : {}),
    ...draft,
  }
  const { register, handleSubmit, watch, setValue, reset, formState } =
    useForm<SymptomFormValues>({
      defaultValues: {
        hasDiscomfort: initialDraft.hasDiscomfort,
        checkupMotivation: initialDraft.checkupMotivation ?? "",
        signsAndSymptoms: initialDraft.signsAndSymptoms ?? "",
        indicationsReceived: initialDraft.indicationsReceived ?? "",
        hasMedicalConsultation: initialDraft.hasMedicalConsultation,
        noMedicalConsultationReason:
          initialDraft.noMedicalConsultationReason ?? "",
        firstConsultationDate: initialDraft.firstConsultationDate ?? "",
        isAwaitingDiagnosis: initialDraft.isAwaitingDiagnosis,
        diagnosisSearchDuration: initialDraft.diagnosisSearchDuration,
        hasReferral: initialDraft.hasReferral,
        referredHealthCenterId: initialDraft.referredHealthCenterId,
        referralNotProvidedReason: initialDraft.referralNotProvidedReason ?? "",
        hasReceivedDiagnosis: initialDraft.hasReceivedDiagnosis,
        reportedDiagnosis: initialDraft.reportedDiagnosis ?? "",
        nextConsultationDate: initialDraft.nextConsultationDate ?? "",
        nextConsultationSpecialty: initialDraft.nextConsultationSpecialty ?? "",
        hasSoughtMedicalConsultation: initialDraft.hasSoughtMedicalConsultation,
        specialty: initialDraft.specialty ?? "",
        healthCenterId: initialDraft.healthCenterId,
        isReceivingReportedTreatment: initialDraft.isReceivingReportedTreatment,
        reportedTreatment: initialDraft.reportedTreatment ?? "",
        reportedTreatmentFrequency: initialDraft.reportedTreatmentFrequency,
        notReceivingTreatmentReason:
          initialDraft.notReceivingTreatmentReason ?? "",
        isPainPresent: initialDraft.isPainPresent,
        painIntensity: initialDraft.painIntensity,
        painLocation: initialDraft.painLocation ?? "",
        painDescription: initialDraft.painDescription ?? "",
        referredViaSepa: initialDraft.referredViaSepa ?? undefined,
        attendedPrimaryCareViaSepa:
          initialDraft.attendedPrimaryCareViaSepa ?? undefined,
        firstPrimaryCareViaSepaAt:
          initialDraft.firstPrimaryCareViaSepaAt ?? "",
      },
    })

  useEffect(() => {
    if (!enrollmentSymptomReport || draft || formState.isDirty) return
    const nextDraft = enrollmentSymptomDraft(enrollmentSymptomReport)
    reset({
      hasDiscomfort: nextDraft.hasDiscomfort,
      checkupMotivation: nextDraft.checkupMotivation ?? "",
      signsAndSymptoms: nextDraft.signsAndSymptoms ?? "",
      indicationsReceived: "",
      hasMedicalConsultation: nextDraft.hasMedicalConsultation,
      noMedicalConsultationReason: nextDraft.noMedicalConsultationReason ?? "",
      firstConsultationDate: nextDraft.firstConsultationDate ?? "",
      isAwaitingDiagnosis: nextDraft.isAwaitingDiagnosis,
      diagnosisSearchDuration: nextDraft.diagnosisSearchDuration,
      hasReferral: nextDraft.hasReferral,
      referredHealthCenterId: nextDraft.referredHealthCenterId,
      referralNotProvidedReason: nextDraft.referralNotProvidedReason ?? "",
      hasReceivedDiagnosis: nextDraft.hasReceivedDiagnosis,
      reportedDiagnosis: nextDraft.reportedDiagnosis ?? "",
      nextConsultationDate: nextDraft.nextConsultationDate ?? "",
      nextConsultationSpecialty: nextDraft.nextConsultationSpecialty ?? "",
      hasSoughtMedicalConsultation: undefined,
      specialty: nextDraft.specialty ?? "",
      healthCenterId: nextDraft.healthCenterId,
      isReceivingReportedTreatment: nextDraft.isReceivingReportedTreatment,
      reportedTreatment: nextDraft.reportedTreatment ?? "",
      reportedTreatmentFrequency: nextDraft.reportedTreatmentFrequency,
      notReceivingTreatmentReason: nextDraft.notReceivingTreatmentReason ?? "",
      isPainPresent: undefined,
      painIntensity: undefined,
      painLocation: "",
      painDescription: "",
      referredViaSepa: nextDraft.referredViaSepa ?? undefined,
      attendedPrimaryCareViaSepa:
        nextDraft.attendedPrimaryCareViaSepa ?? undefined,
      firstPrimaryCareViaSepaAt: nextDraft.firstPrimaryCareViaSepaAt ?? "",
    })
  }, [draft, enrollmentSymptomReport, formState.isDirty, reset])

  const hasDiscomfort = watch("hasDiscomfort")
  const hasMedicalConsultation = watch("hasMedicalConsultation")
  const isAwaitingDiagnosis = watch("isAwaitingDiagnosis")
  const diagnosisSearchDuration = watch("diagnosisSearchDuration")
  const hasReferral = watch("hasReferral")
  const hasReceivedDiagnosis = watch("hasReceivedDiagnosis")
  const isReceivingReportedTreatment = watch("isReceivingReportedTreatment")
  const reportedTreatmentFrequency = watch("reportedTreatmentFrequency")
  const isPainPresent = watch("isPainPresent")
  const healthCenterId = watch("healthCenterId")
  const attendedPrimaryCareViaSepa = watch("attendedPrimaryCareViaSepa")

  function onSubmit(values: SymptomFormValues) {
    if (values.hasDiscomfort === false && !values.checkupMotivation?.trim()) {
      toast.error("Indica qué motivó el examen médico")
      return
    }
    if (
      values.hasMedicalConsultation === false &&
      !values.noMedicalConsultationReason?.trim()
    ) {
      toast.error(
        "Indica por qué no ha solicitado ni asistido a una consulta médica",
      )
      return
    }
    if (values.hasMedicalConsultation === true) {
      if (
        !values.healthCenterId ||
        !values.specialty?.trim() ||
        !values.firstConsultationDate
      ) {
        toast.error("Completa los datos de la primera consulta")
        return
      }
      if (typeof values.isAwaitingDiagnosis !== "boolean") {
        toast.error("Indica si está a la espera de un diagnóstico")
        return
      }
      if (
        values.isAwaitingDiagnosis === true &&
        values.diagnosisSearchDuration?.valueMin !== undefined &&
        !toDurationInput(values.diagnosisSearchDuration)
      ) {
        toast.error(
          "Completa correctamente el tiempo de espera o búsqueda del diagnóstico",
        )
        return
      }
      if (values.hasReferral === undefined) {
        toast.error("Indica si le han brindado una hoja de referencia")
        return
      }
      if (values.hasReferral === true && !values.referredHealthCenterId) {
        toast.error("Indica a dónde lo han referido")
        return
      }
      if (
        values.hasReferral === false &&
        !values.referralNotProvidedReason?.trim()
      ) {
        toast.error(
          "Indica por qué o el motivo de no haberle brindado la hoja de referencia",
        )
        return
      }
      if (typeof values.hasReceivedDiagnosis !== "boolean") {
        toast.error("Indica si le han brindado algún diagnóstico")
        return
      }
      if (
        values.hasReceivedDiagnosis === true &&
        !values.reportedDiagnosis?.trim()
      ) {
        toast.error("Indica cuál diagnóstico le han brindado")
        return
      }
    }
    if (values.isReceivingReportedTreatment === true) {
      if (
        !values.reportedTreatment?.trim() ||
        !toDurationInput(values.reportedTreatmentFrequency)
      ) {
        toast.error(
          "Completa el tratamiento y su frecuencia cuando actualmente lo recibe",
        )
        return
      }
    }
    if (
      values.isReceivingReportedTreatment === false &&
      !values.notReceivingTreatmentReason?.trim()
    ) {
      toast.error("Indica por qué no recibe el tratamiento informado")
      return
    }
    // El backend exige la especialidad cuando hay próxima consulta.
    if (
      values.nextConsultationDate &&
      !values.nextConsultationSpecialty?.trim()
    ) {
      toast.error("Indica la especialidad de la próxima consulta")
      return
    }

    onSave({
      ...values,
      firstConsultationDate: values.firstConsultationDate || undefined,
      nextConsultationDate: values.nextConsultationDate || undefined,
      nextConsultationSpecialty: values.nextConsultationDate
        ? values.nextConsultationSpecialty?.trim() || undefined
        : undefined,
      checkupMotivation: values.checkupMotivation?.trim() || undefined,
      signsAndSymptoms: values.signsAndSymptoms?.trim() || undefined,
      indicationsReceived: values.indicationsReceived?.trim() || undefined,
      specialty: values.specialty?.trim() || undefined,
      diagnosisSearchDuration: values.diagnosisSearchDuration,
      noMedicalConsultationReason:
        values.noMedicalConsultationReason?.trim() || undefined,
      referralNotProvidedReason:
        values.referralNotProvidedReason?.trim() || undefined,
      reportedDiagnosis: values.reportedDiagnosis?.trim() || undefined,
      reportedTreatment:
        values.isReceivingReportedTreatment === true
          ? values.reportedTreatment?.trim() || undefined
          : undefined,
      reportedTreatmentFrequency:
        values.isReceivingReportedTreatment === true
          ? values.reportedTreatmentFrequency
          : undefined,
      notReceivingTreatmentReason:
        values.isReceivingReportedTreatment === false
          ? values.notReceivingTreatmentReason?.trim() || undefined
          : undefined,
      painLocation: values.painLocation?.trim() || undefined,
      painDescription: values.painDescription?.trim() || undefined,
      painIntensity: Number.isFinite(values.painIntensity)
        ? values.painIntensity
        : undefined,
      referredViaSepa: values.referredViaSepa,
      attendedPrimaryCareViaSepa: values.attendedPrimaryCareViaSepa,
      firstPrimaryCareViaSepaAt:
        values.attendedPrimaryCareViaSepa === true
          ? values.firstPrimaryCareViaSepaAt || undefined
          : undefined,
      symptomDuration: draft?.symptomDuration,
      symptomFrequency: draft?.symptomFrequency,
    })
    toast.success(
      historical
        ? "Síntomas guardados en el borrador histórico"
        : "Síntomas guardados en el borrador",
    )
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ClinicalTriSelect
            label="¿Presenta malestar o dolor?"
            value={hasDiscomfort}
            onChange={(value) => {
              setValue("hasDiscomfort", value)
              if (value === true) setValue("checkupMotivation", "")
              else if (value === false) setValue("signsAndSymptoms", "")
              else {
                setValue("checkupMotivation", "")
                setValue("signsAndSymptoms", "")
              }
            }}
          />
          <ClinicalTriSelect
            label="¿Actualmente ha solicitado o asistió a una consulta médica?"
            value={hasMedicalConsultation}
            onChange={(value) => {
              setValue("hasMedicalConsultation", value)
              if (value !== true) {
                setValue("healthCenterId", undefined)
                setValue("specialty", "")
                setValue("firstConsultationDate", "")
                setValue("isAwaitingDiagnosis", undefined)
                setValue("hasReferral", undefined)
                setValue("referredHealthCenterId", undefined)
                setValue("referralNotProvidedReason", "")
                setValue("hasReceivedDiagnosis", undefined)
                setValue("reportedDiagnosis", "")
                setValue("nextConsultationDate", "")
                setValue("nextConsultationSpecialty", "")
                setValue("diagnosisSearchDuration", undefined)
                if (value !== false) setValue("noMedicalConsultationReason", "")
              } else {
                setValue("noMedicalConsultationReason", "")
              }
            }}
          />
          {hasDiscomfort === true && (
            <div className="space-y-2 md:col-span-2">
              <Label>Signos y síntomas</Label>
              <Textarea
                {...register("signsAndSymptoms")}
                placeholder="Describe los signos o síntomas..."
                className="min-h-20"
              />
            </div>
          )}
          {hasDiscomfort === false && (
            <div className="space-y-2 md:col-span-2">
              <Label>¿Qué lo motivó a realizarse su examen médico? *</Label>
              <Textarea
                {...register("checkupMotivation")}
                placeholder="Motivo del examen médico"
                className="min-h-20"
              />
            </div>
          )}
          <div className="space-y-2 md:col-span-2">
            <Label>Indicaciones recibidas</Label>
            <Textarea
              {...register("indicationsReceived")}
              placeholder="Indicaciones de la consulta..."
              className="min-h-16"
            />
          </div>
          {hasMedicalConsultation === false && (
            <div className="space-y-2 md:col-span-2">
              <Label>
                ¿Sabe por qué no ha solicitado ni asistido a una consulta
                médica? *
              </Label>
              <Textarea
                {...register("noMedicalConsultationReason")}
                placeholder="Explique el motivo"
                className="min-h-20"
              />
            </div>
          )}
          {hasMedicalConsultation === true && (
            <>
              <div className="space-y-2 md:col-span-2">
                <Label>¿En qué establecimiento de salud? *</Label>
                <div className="flex gap-2">
                  <Select
                    items={hospitals.map((hospital) => ({
                      value: hospital.id,
                      label: hospital.name,
                    }))}
                    value={healthCenterId ?? ""}
                    onValueChange={(value) =>
                      setValue("healthCenterId", value || undefined)
                    }
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Seleccionar establecimiento" />
                    </SelectTrigger>
                    <SelectContent>
                      {hospitals.map((hospital) => (
                        <SelectItem key={hospital.id} value={hospital.id}>
                          {hospital.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 gap-1"
                    onClick={() =>
                      onOpenNewHospital((id) =>
                        setValue("healthCenterId", id),
                      )
                    }
                  >
                    <Building2 className="size-3.5" />
                    <Plus className="size-3" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>¿Con qué especialidad? *</Label>
                <CatalogSelect
                  kind="medical_specialty"
                  value={watch("specialty") || null}
                  onValueChange={(code) => setValue("specialty", code ?? "")}
                />
              </div>
              <div className="space-y-2">
                <Label>¿Cuándo fue la 1ra consulta que tuvo? *</Label>
                <Input type="date" {...register("firstConsultationDate")} />
              </div>
              <TriSelect
                label="¿Está a la espera de un diagnóstico?"
                value={isAwaitingDiagnosis ?? undefined}
                onChange={(value) => {
                  setValue("isAwaitingDiagnosis", value)
                  if (value !== true)
                    setValue("diagnosisSearchDuration", undefined)
                }}
              />
              {isAwaitingDiagnosis === true && (
                <div className="space-y-2 md:col-span-2">
                  <DurationInput
                    label="¿Hace cuánto tiempo está esperando o está en búsqueda de un diagnóstico?"
                    units={["DAY", "WEEK", "MONTH", "YEAR"]}
                    defaultUnit="MONTH"
                    singleValue
                    value={diagnosisSearchDuration}
                    onChange={(value) =>
                      setValue("diagnosisSearchDuration", value)
                    }
                  />
                </div>
              )}
              <ClinicalTriSelect
                label="¿Le han brindado una hoja de referencia?"
                value={hasReferral}
                onChange={(value) => {
                  setValue("hasReferral", value)
                  if (value !== true)
                    setValue("referredHealthCenterId", undefined)
                  if (value !== false) setValue("referralNotProvidedReason", "")
                }}
              />
              {hasReferral === true && (
                <div className="space-y-2 md:col-span-2">
                  <Label>¿A dónde lo han referido? *</Label>
                  <Select
                    items={hospitals.map((hospital) => ({
                      value: hospital.id,
                      label: hospital.name,
                    }))}
                    value={watch("referredHealthCenterId") ?? ""}
                    onValueChange={(value) =>
                      setValue("referredHealthCenterId", value || undefined)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar establecimiento" />
                    </SelectTrigger>
                    <SelectContent>
                      {hospitals.map((hospital) => (
                        <SelectItem key={hospital.id} value={hospital.id}>
                          {hospital.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {hasReferral === false && (
                <div className="space-y-2 md:col-span-2">
                  <Label>
                    ¿Sabe por qué o el motivo de no haberle brindado la hoja de
                    referencia? *
                  </Label>
                  <Textarea
                    {...register("referralNotProvidedReason")}
                    className="min-h-20"
                  />
                </div>
              )}
              <TriSelect
                label="¿Le han brindado algún diagnóstico?"
                value={hasReceivedDiagnosis ?? undefined}
                onChange={(value) => {
                  setValue("hasReceivedDiagnosis", value)
                  if (value !== true) setValue("reportedDiagnosis", "")
                }}
              />
              {hasReceivedDiagnosis === true && (
                <ReportedDiagnosisFields
                  value={watch("reportedDiagnosis") ?? ""}
                  onChange={(next) => setValue("reportedDiagnosis", next)}
                />
              )}
              <div className="space-y-2">
                <Label>¿Cuándo es su siguiente consulta médica?</Label>
                <Input
                  type="date"
                  min={watch("firstConsultationDate") || undefined}
                  {...register("nextConsultationDate")}
                />
              </div>
              {watch("nextConsultationDate") && (
                <div className="space-y-2">
                  <Label>Especialidad de la siguiente consulta *</Label>
                  <CatalogSelect
                    kind="medical_specialty"
                    value={watch("nextConsultationSpecialty") || null}
                    onValueChange={(code) =>
                      setValue("nextConsultationSpecialty", code ?? "")
                    }
                    placeholder="Seleccionar especialidad..."
                  />
                </div>
              )}
            </>
          )}
          {diagnosticStatusSection}
          {nonOncologicalFollowUpSection}
          <TriSelect
            label="¿Logró ser referido a un establecimiento de salud de mayor complejidad a partir del soporte del programa?"
            value={watch("referredViaSepa") ?? undefined}
            onChange={(value) => setValue("referredViaSepa", value)}
          />
          {showPrimaryCareViaSepaQuestions && (
            <>
              <TriSelect
                label="¿Asistió a su primera consulta médica en atención primaria a partir del soporte del programa?"
                value={attendedPrimaryCareViaSepa ?? undefined}
                onChange={(value) => {
                  setValue("attendedPrimaryCareViaSepa", value)
                  if (value !== true) setValue("firstPrimaryCareViaSepaAt", "")
                }}
              />
              {attendedPrimaryCareViaSepa === true && (
                <div className="space-y-2">
                  <Label>
                    ¿Cuándo fue su primera consulta médica en atención primaria
                    a partir del soporte del programa?
                  </Label>
                  <Input
                    type="date"
                    {...register("firstPrimaryCareViaSepaAt")}
                  />
                </div>
              )}
            </>
          )}
          <ClinicalTriSelect
            label="¿Actualmente le han brindado algún tratamiento?"
            value={isReceivingReportedTreatment}
            onChange={(value) => {
              setValue("isReceivingReportedTreatment", value)
              if (value !== true) {
                setValue("reportedTreatment", "")
                setValue("reportedTreatmentFrequency", undefined)
              }
              if (value !== false) setValue("notReceivingTreatmentReason", "")
            }}
          />
          {isReceivingReportedTreatment === true && (
            <>
              <div className="space-y-2">
                <Label>Tratamiento informado *</Label>
                <CatalogSelect
                  kind="treatment_type"
                  value={watch("reportedTreatment") || null}
                  onValueChange={(code) =>
                    setValue("reportedTreatment", code ?? "")
                  }
                />
              </div>
              <DurationInput
                label="Frecuencia del tratamiento informado"
                units={["DAY", "WEEK", "MONTH", "YEAR"]}
                defaultUnit="WEEK"
                singleValue
                value={reportedTreatmentFrequency}
                onChange={(value) =>
                  setValue("reportedTreatmentFrequency", value)
                }
              />
            </>
          )}
          {isReceivingReportedTreatment === false && (
            <div className="space-y-2 md:col-span-2">
              <Label>Motivo por el que no recibe tratamiento *</Label>
              <Textarea
                {...register("notReceivingTreatmentReason")}
                placeholder="Explique el motivo"
                className="min-h-20"
              />
            </div>
          )}
          <TriSelect
            label="¿El dolor está presente actualmente?"
            value={isPainPresent}
            onChange={(value) => setValue("isPainPresent", value)}
          />
          {isPainPresent && (
            <>
              <div className="space-y-2">
                <Label>Intensidad del dolor (0 a 10)</Label>
                <Input
                  type="number"
                  min={0}
                  max={10}
                  step={1}
                  {...register("painIntensity", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-2">
                <Label>Ubicación del dolor</Label>
                <Input
                  {...register("painLocation")}
                  placeholder="Ej: Abdomen"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Descripción del dolor</Label>
                <Textarea
                  {...register("painDescription")}
                  placeholder="Describe el dolor..."
                />
              </div>
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm">
            Guardar síntomas
          </Button>
          <DraftBadge saved={Boolean(draft)} />
        </div>
      </form>
    </div>
  )
}

// ── Diagnóstico ──

interface DiagnosisFormValues {
  diagnosis: string
  specificDiagnosis: string
  diagnosisSpecialty: string
  isSepaActiveReferral: boolean | undefined
  cancerStage: CancerStage
  diagnosisDate: string
  firstSymptomsDate: string
  healthCenterId: string | undefined
  symptomLeadingToCheckup: string
  diseaseEvolution: string
  waitTimeForDiagnosis: DurationDraft | undefined
  waitTimeForDiagnosisManuallyEdited: boolean
  remembersWaitTimeForDiagnosis: boolean
  waitTimeRecall: FixedWaitTimeRecall | undefined
  hasMedicalReport: boolean
}

function DiagnosticoForm({
  draft,
  hospitals,
  currentDiagnoses,
  onOpenNewHospital,
  onViewDiagnosis,
  viewingDiagnosisId,
  allowCorrections = true,
  onSave,
}: {
  draft: DiagnosisDraft[] | undefined
  hospitals: Array<{ id: string; name: string }>
  currentDiagnoses: PatientDiagnosis[]
  onOpenNewHospital: (apply: (id: string) => void) => void
  onViewDiagnosis?: (diagnosis: PatientDiagnosis) => void
  viewingDiagnosisId?: string | null
  /** In-place corrections of active diagnoses (not offered in historical capture). */
  allowCorrections?: boolean
  onSave: (diagnoses: DiagnosisDraft[]) => void
}) {
  const initial = draft?.[0]
  const { register, handleSubmit, watch, setValue } =
    useForm<DiagnosisFormValues>({
      defaultValues: {
        diagnosis: initial?.diagnosis ?? "",
        specificDiagnosis: initial?.specificDiagnosis ?? "",
        diagnosisSpecialty: initial?.diagnosisSpecialty ?? "",
        isSepaActiveReferral: initial?.isSepaActiveReferral,
        cancerStage: initial?.cancerStage ?? "UNKNOWN",
        diagnosisDate: initial?.diagnosisDate ?? "",
        firstSymptomsDate: initial?.firstSymptomsDate ?? "",
        healthCenterId: initial?.healthCenterId,
        symptomLeadingToCheckup: initial?.symptomLeadingToCheckup ?? "",
        diseaseEvolution: initial?.diseaseEvolution ?? "",
        waitTimeForDiagnosis: initial?.waitTimeForDiagnosis,
        waitTimeForDiagnosisManuallyEdited:
          initial?.waitTimeForDiagnosisManuallyEdited ?? false,
        remembersWaitTimeForDiagnosis:
          initial?.remembersWaitTimeForDiagnosis ?? true,
        waitTimeRecall: initial?.waitTimeRecall,
        hasMedicalReport: initial?.hasMedicalReport ?? false,
      },
    })

  const cancerStage = watch("cancerStage")
  const healthCenterId = watch("healthCenterId")
  const diagnosisDate = watch("diagnosisDate")
  const firstSymptomsDate = watch("firstSymptomsDate")
  const waitTimeForDiagnosis = watch("waitTimeForDiagnosis")
  const waitTimeForDiagnosisManuallyEdited = watch(
    "waitTimeForDiagnosisManuallyEdited",
  )
  const remembersWaitTimeForDiagnosis = watch("remembersWaitTimeForDiagnosis")
  const waitTimeRecall = watch("waitTimeRecall")
  const calculatedWaitTime = calculateDurationBetweenDates(
    firstSymptomsDate,
    diagnosisDate,
  )
  const visibleWaitTime = !remembersWaitTimeForDiagnosis
    ? undefined
    : waitTimeForDiagnosisManuallyEdited
      ? waitTimeForDiagnosis
      : (calculatedWaitTime ?? waitTimeForDiagnosis)
  // No default: whoever adds a diagnosis must say whether it replaces one.
  const [mode, setMode] = useState<DiagnosisDecisionMode | "">("")
  const [replacementDiagnosisId, setReplacementDiagnosisId] = useState("")
  /** Set while correcting an active diagnosis in place. */
  const [correctedDiagnosisId, setCorrectedDiagnosisId] = useState("")
  const [changeReason, setChangeReason] = useState("")
  const [decisions, setDecisions] = useState<DiagnosisDraft[]>(draft ?? [])
  const [editingDecisionIndex, setEditingDecisionIndex] = useState<
    number | null
  >(null)
  const [formOpen, setFormOpen] = useState(false)
  const selectedId = viewingDiagnosisId ?? null
  const showForm = formOpen || editingDecisionIndex !== null
  const isCorrection = correctedDiagnosisId !== ""
  const correctedDiagnosis = currentDiagnoses.find(
    (item) => item.id === correctedDiagnosisId,
  )
  // Ignore the decision being edited so it can keep its own target.
  const otherDecisions = decisions.filter(
    (_, index) => index !== editingDecisionIndex,
  )
  const replaceableDiagnoses = currentDiagnoses.filter(
    (item) =>
      !otherDecisions.some(
        (decision) =>
          decision.replacementDiagnosisId === item.id ||
          decision.editedDiagnosisId === item.id,
      ),
  )
  const canReplace = replaceableDiagnoses.length > 0
  const decisionModeItems = [
    {
      value: "PARALLEL",
      label: "No, es un diagnóstico adicional (se mantienen los actuales)",
    },
    { value: "REPLACE", label: "Sí, reemplaza a un diagnóstico actual" },
  ] as const
  const { data: cancerDiagnoses = [] } = useCatalog("cancer_diagnosis")
  const { data: cancerStages = [] } = useCatalog("cancer_stage")

  function diagnosisStageLabel(
    code: string,
    cancerStage: PatientDiagnosis["cancerStage"],
  ) {
    const stage = cancerStage
      ? catalogLabel(cancerStages, cancerStage)
      : "Etapa sin dato"
    return `${catalogLabel(cancerDiagnoses, code)} · ${stage}`
  }

  function updateDiagnosisDate(
    field: "diagnosisDate" | "firstSymptomsDate",
    value: string,
  ) {
    const nextDiagnosisDate = field === "diagnosisDate" ? value : diagnosisDate
    const nextFirstSymptomsDate =
      field === "firstSymptomsDate" ? value : firstSymptomsDate
    setValue(field, value)
    if (remembersWaitTimeForDiagnosis) {
      setValue(
        "waitTimeForDiagnosis",
        calculateDurationBetweenDates(nextFirstSymptomsDate, nextDiagnosisDate),
      )
      setValue("waitTimeForDiagnosisManuallyEdited", false)
    }
  }

  function onSubmit(values: DiagnosisFormValues) {
    if (!values.diagnosis.trim()) {
      toast.error("Ingresa el diagnóstico")
      return
    }
    // With no active diagnosis to replace, the new one can only be additional.
    const decisionMode: DiagnosisDecisionMode | "" = canReplace
      ? mode
      : "PARALLEL"
    if (isCorrection && !changeReason.trim()) {
      toast.error("Indica el motivo de la corrección")
      return
    }
    if (!isCorrection && !decisionMode) {
      toast.error("Indica si el diagnóstico reemplaza a uno actual")
      return
    }
    if (decisionMode === "REPLACE" && !replacementDiagnosisId) {
      toast.error("Selecciona el diagnóstico que deseas reemplazar")
      return
    }

    const normalizedWaitTime = values.remembersWaitTimeForDiagnosis === false
      ? fixedWaitTime(values.waitTimeRecall)
      : values.waitTimeForDiagnosisManuallyEdited
        ? toDurationInput(values.waitTimeForDiagnosis)
        : values.firstSymptomsDate && values.diagnosisDate
          ? undefined
          : toDurationInput(values.waitTimeForDiagnosis)
    if (
      values.remembersWaitTimeForDiagnosis !== false &&
      values.waitTimeForDiagnosis?.valueMin !== undefined &&
      !normalizedWaitTime
    ) {
      toast.error("Completa correctamente el tiempo de espera")
      return
    }

    const nextDecision: DiagnosisDraft = {
      draftId:
        editingDecisionIndex !== null
          ? (decisions[editingDecisionIndex]?.draftId ?? createDraftId())
          : createDraftId(),
      mode: isCorrection ? "EDIT" : (decisionMode as DiagnosisDecisionMode),
      diagnosis: values.diagnosis.trim(),
      specificDiagnosis: values.specificDiagnosis.trim() || null,
      diagnosisSpecialty: values.diagnosisSpecialty.trim() || undefined,
      isSepaActiveReferral: values.isSepaActiveReferral,
      // The form shows an empty stage as UNKNOWN; don't log that as a correction.
      cancerStage:
        isCorrection &&
        !correctedDiagnosis?.cancerStage &&
        values.cancerStage === "UNKNOWN"
          ? undefined
          : values.cancerStage || undefined,
      diagnosisDate: values.diagnosisDate || undefined,
      firstSymptomsDate: values.firstSymptomsDate || undefined,
      healthCenterId: values.healthCenterId,
      symptomLeadingToCheckup: values.symptomLeadingToCheckup || undefined,
      diseaseEvolution: values.diseaseEvolution.trim() || undefined,
      waitTimeForDiagnosis: normalizedWaitTime ?? undefined,
      waitTimeForDiagnosisManuallyEdited:
        values.waitTimeForDiagnosisManuallyEdited,
      remembersWaitTimeForDiagnosis: values.remembersWaitTimeForDiagnosis,
      waitTimeRecall: values.remembersWaitTimeForDiagnosis
        ? undefined
        : values.waitTimeRecall,
      hasMedicalReport: values.hasMedicalReport,
      ...(isCorrection
        ? {
            editedDiagnosisId: correctedDiagnosisId,
            changeReason: changeReason.trim(),
          }
        : decisionMode === "REPLACE"
          ? { replacementDiagnosisId }
          : {}),
    }
    const nextDecisions = [...decisions]
    if (editingDecisionIndex === null) nextDecisions.push(nextDecision)
    else nextDecisions[editingDecisionIndex] = nextDecision
    setDecisions(nextDecisions)
    onSave(nextDecisions)
    resetDiagnosisForm()
    setFormOpen(false)
    toast.success(
      isCorrection
        ? "Corrección guardada en el borrador"
        : "Diagnóstico guardado en el borrador",
    )
  }

  function resetDiagnosisForm() {
    setValue("diagnosis", "")
    setValue("specificDiagnosis", "")
    setValue("diagnosisSpecialty", "")
    setValue("isSepaActiveReferral", undefined)
    setValue("cancerStage", "UNKNOWN")
    setValue("diagnosisDate", "")
    setValue("firstSymptomsDate", "")
    setValue("healthCenterId", undefined)
    setValue("symptomLeadingToCheckup", "")
    setValue("diseaseEvolution", "")
    setValue("waitTimeForDiagnosis", undefined)
    setValue("waitTimeForDiagnosisManuallyEdited", false)
    setValue("remembersWaitTimeForDiagnosis", true)
    setValue("waitTimeRecall", undefined)
    setValue("hasMedicalReport", false)
    setMode("")
    setReplacementDiagnosisId("")
    setCorrectedDiagnosisId("")
    setChangeReason("")
    setEditingDecisionIndex(null)
  }

  function closeDiagnosisForm() {
    if (editingDecisionIndex !== null) resetDiagnosisForm()
    setFormOpen(false)
  }

  function openDiagnosisForm() {
    if (editingDecisionIndex !== null || isCorrection) resetDiagnosisForm()
    setFormOpen(true)
  }

  /** Opens the active diagnosis prefilled; reopens its pending correction if any. */
  function correctDiagnosis(diagnosis: PatientDiagnosis) {
    const pendingIndex = decisions.findIndex(
      (decision) => decision.editedDiagnosisId === diagnosis.id,
    )
    if (pendingIndex !== -1) {
      editDecision(pendingIndex)
      return
    }
    resetDiagnosisForm()
    setCorrectedDiagnosisId(diagnosis.id)
    setValue("diagnosis", diagnosis.diagnosis)
    setValue("specificDiagnosis", diagnosis.specificDiagnosis ?? "")
    setValue("diagnosisSpecialty", diagnosis.diagnosisSpecialty ?? "")
    setValue("isSepaActiveReferral", diagnosis.isSepaActiveReferral ?? undefined)
    setValue("cancerStage", (diagnosis.cancerStage ?? "UNKNOWN") as CancerStage)
    setValue("diagnosisDate", diagnosis.diagnosisDate ?? "")
    setValue("firstSymptomsDate", diagnosis.firstSymptomsDate ?? "")
    setValue("healthCenterId", diagnosis.healthCenterId ?? undefined)
    setValue("symptomLeadingToCheckup", diagnosis.symptomLeadingToCheckup ?? "")
    setValue("diseaseEvolution", diagnosis.diseaseEvolution ?? "")
    const recall = fixedWaitTimeRecallFrom(diagnosis.waitTimeForDiagnosis)
    if (recall) {
      setValue("remembersWaitTimeForDiagnosis", false)
      setValue("waitTimeRecall", recall)
    } else {
      setValue(
        "waitTimeForDiagnosis",
        normalizeDuration(diagnosis.waitTimeForDiagnosis),
      )
      setValue(
        "waitTimeForDiagnosisManuallyEdited",
        diagnosis.waitTimeSource === "REPORTED",
      )
    }
    setValue("hasMedicalReport", diagnosis.hasMedicalReport ?? false)
    setFormOpen(true)
  }

  function editDecision(index: number) {
    const decision = decisions[index]
    if (!decision) return
    setFormOpen(true)
    setEditingDecisionIndex(index)
    setMode(decision.mode === "EDIT" ? "" : decision.mode)
    setReplacementDiagnosisId(decision.replacementDiagnosisId ?? "")
    setCorrectedDiagnosisId(decision.editedDiagnosisId ?? "")
    setChangeReason(decision.changeReason ?? "")
    setValue("diagnosis", decision.diagnosis)
    setValue("specificDiagnosis", decision.specificDiagnosis ?? "")
    setValue("diagnosisSpecialty", decision.diagnosisSpecialty ?? "")
    setValue("isSepaActiveReferral", decision.isSepaActiveReferral)
    setValue("cancerStage", decision.cancerStage ?? "UNKNOWN")
    setValue("diagnosisDate", decision.diagnosisDate ?? "")
    setValue("firstSymptomsDate", decision.firstSymptomsDate ?? "")
    setValue("healthCenterId", decision.healthCenterId)
    setValue("symptomLeadingToCheckup", decision.symptomLeadingToCheckup ?? "")
    setValue("diseaseEvolution", decision.diseaseEvolution ?? "")
    setValue("waitTimeForDiagnosis", decision.waitTimeForDiagnosis)
    setValue(
      "waitTimeForDiagnosisManuallyEdited",
      decision.waitTimeForDiagnosisManuallyEdited ?? false,
    )
    setValue(
      "remembersWaitTimeForDiagnosis",
      decision.remembersWaitTimeForDiagnosis ?? true,
    )
    setValue("waitTimeRecall", decision.waitTimeRecall)
    setValue("hasMedicalReport", decision.hasMedicalReport ?? false)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <p className="text-sm font-semibold">
          Diagnósticos activos ({currentDiagnoses.length})
        </p>
        <div className="flex flex-wrap gap-2">
          {currentDiagnoses.map((diagnosis) => {
            const selected = diagnosis.id === selectedId
            const pendingReplacement = decisions.some(
              (decision) => decision.replacementDiagnosisId === diagnosis.id,
            )
            return (
              <div key={diagnosis.id} className="relative">
              <button
                type="button"
                className={cn(
                  "min-w-44 max-w-64 rounded-lg border px-3 py-2.5 text-left transition-colors",
                  allowCorrections && "pr-10",
                  selected
                    ? "border-blue-300 bg-blue-100 text-blue-950"
                    : "border-border bg-background hover:bg-muted/40",
                )}
                onClick={() => {
                  onViewDiagnosis?.(diagnosis)
                }}
              >
                <span className="block truncate text-sm font-medium">
                  {diagnosis.diagnosis ? (
                    <CatalogValue
                      kind="cancer_diagnosis"
                      code={diagnosis.diagnosis}
                    />
                  ) : (
                    diagnosis.diagnosis
                  )}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block truncate text-[11px]",
                    selected ? "text-blue-800/80" : "text-muted-foreground",
                  )}
                >
                  {diagnosis.cancerStage ? (
                    <CatalogValue
                      kind="cancer_stage"
                      code={diagnosis.cancerStage}
                    />
                  ) : (
                    "Desconocido / no determinado"
                  )}
                </span>
              </button>
              {allowCorrections && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-1.5 right-1.5"
                  disabled={pendingReplacement}
                  title={
                    pendingReplacement
                      ? "Tiene un reemplazo pendiente en este seguimiento"
                      : "Corregir datos del diagnóstico"
                  }
                  aria-label="Corregir datos del diagnóstico"
                  onClick={() => correctDiagnosis(diagnosis)}
                >
                  <Pencil className="size-3.5" />
                </Button>
              )}
              </div>
            )
          })}
          <button
            type="button"
            aria-expanded={
              showForm && editingDecisionIndex === null && !isCorrection
            }
            className={cn(
              "inline-flex min-h-[3.25rem] min-w-44 items-center gap-1.5 rounded-lg border border-dashed px-3 py-2 text-left text-sm transition-colors",
              showForm && editingDecisionIndex === null && !isCorrection
                ? "border-primary/40 bg-primary/5 text-foreground"
                : "border-border text-muted-foreground hover:border-foreground/30 hover:bg-muted/30 hover:text-foreground",
            )}
            onClick={openDiagnosisForm}
          >
            <Plus className="size-4 shrink-0" />
            Agregar diagnóstico
          </button>
        </div>
        <p className="text-muted-foreground text-xs">
          Un paciente puede tener varios diagnósticos activos al mismo tiempo.
        </p>
      </div>
      {decisions.length > 0 && (
        <div className="space-y-2 rounded-lg border border-violet-200 bg-violet-50/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Cambios pendientes</p>
            <span className="text-muted-foreground text-xs">
              {decisions.length}
            </span>
          </div>
          {decisions.map((decision, index) => {
            const replacement = currentDiagnoses.find(
              (item) => item.id === decision.replacementDiagnosisId,
            )
            return (
              <div
                key={decision.draftId}
                className="bg-card flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <b className="block truncate">
                    {catalogLabel(cancerDiagnoses, decision.diagnosis)}
                  </b>
                  <span className="text-muted-foreground block truncate text-xs">
                    {decision.mode === "EDIT"
                      ? `Corrección · ${decision.changeReason}`
                      : decision.mode === "REPLACE"
                        ? `Reemplaza ${
                            replacement
                              ? catalogLabel(
                                  cancerDiagnoses,
                                  replacement.diagnosis,
                                )
                              : "un diagnóstico"
                          }`
                        : "Nuevo diagnóstico activo"}
                  </span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => editDecision(index)}
                    aria-label="Editar diagnóstico"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      const next = decisions.filter(
                        (_, itemIndex) => itemIndex !== index,
                      )
                      setDecisions(next)
                      onSave(next)
                    }}
                    aria-label={
                      decision.mode === "EDIT"
                        ? "Descartar corrección"
                        : "Quitar diagnóstico"
                    }
                  >
                    <Minus className="size-3.5" />
                  </Button>
                </span>
              </div>
            )
          })}
        </div>
      )}
      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          if (!open) closeDiagnosisForm()
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-base font-semibold text-red-600">
              <Stethoscope className="size-5" />
              <DialogTitle className="text-lg">
                {isCorrection
                  ? "Corregir diagnóstico"
                  : editingDecisionIndex === null
                    ? "Nuevo diagnóstico"
                    : "Editar diagnóstico"}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs">
              {isCorrection
                ? "Corrige los datos sin cambiar el diagnóstico. Si el diagnóstico cambió, agrega uno nuevo que lo reemplace."
                : "Se guarda en el borrador hasta completar el seguimiento."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          {isCorrection ? (
            <div className="bg-muted/20 space-y-2 rounded-lg border p-3">
              <Label htmlFor="diagnosis-change-reason">
                Motivo de la corrección
              </Label>
              <Textarea
                id="diagnosis-change-reason"
                value={changeReason}
                onChange={(event) => setChangeReason(event.target.value)}
                placeholder="Ej: la etapa se cargó mal en el enrolamiento"
                rows={2}
              />
              <p className="text-muted-foreground text-xs">
                Queda registrado en el historial junto con los valores
                anteriores.
              </p>
            </div>
          ) : (
            canReplace && (
              <div className="bg-muted/20 space-y-3 rounded-lg border p-3">
                <div className="space-y-2">
                  <Label>¿Este diagnóstico reemplaza a uno actual?</Label>
                  <Select
                    items={decisionModeItems}
                    value={mode}
                    onValueChange={(value) => {
                      const nextMode = (value ?? "") as
                        | DiagnosisDecisionMode
                        | ""
                      setMode(nextMode)
                      if (nextMode !== "REPLACE") setReplacementDiagnosisId("")
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {decisionModeItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {mode === "REPLACE" && (
                  <div className="space-y-2">
                    <Label>Diagnóstico activo a reemplazar</Label>
                    <Select
                      items={replaceableDiagnoses.map((item) => ({
                        value: item.id,
                        label: diagnosisStageLabel(
                          item.diagnosis,
                          item.cancerStage,
                        ),
                      }))}
                      value={replacementDiagnosisId}
                      onValueChange={(value) =>
                        setReplacementDiagnosisId(value ?? "")
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar diagnóstico actual" />
                      </SelectTrigger>
                      <SelectContent>
                        {replaceableDiagnoses.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {diagnosisStageLabel(
                              item.diagnosis,
                              item.cancerStage,
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-muted-foreground text-xs">
                      El diagnóstico reemplazado deja de estar activo y queda
                      en el historial.
                    </p>
                  </div>
                )}
              </div>
            )
          )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Label>Diagnóstico general *</Label>
          <CatalogSelect
            kind="cancer_diagnosis"
            value={watch("diagnosis") || null}
            onValueChange={(code) => setValue("diagnosis", code ?? "")}
          />
        </div>
        <div className="space-y-2">
          <Label>Diagnóstico específico (opcional)</Label>
          <CatalogSelect
            kind="cancer_specific_diagnosis"
            value={watch("specificDiagnosis") || null}
            onValueChange={(code) => setValue("specificDiagnosis", code || "")}
            extraItems={[{ value: "", label: "Sin especificar" }]}
            placeholder="Sin especificar"
          />
        </div>
        <div className="space-y-2">
          <Label>Especialidad del diagnóstico</Label>
          <CatalogSelect
            kind="medical_specialty"
            value={watch("diagnosisSpecialty") || null}
            onValueChange={(code) =>
              setValue("diagnosisSpecialty", code ?? "")
            }
          />
        </div>
        <TriSelect
          label="¿Diagnóstico con derivación activa de SEPA?"
          value={watch("isSepaActiveReferral")}
          onChange={(value) => setValue("isSepaActiveReferral", value)}
        />
        <div className="space-y-2">
          <Label>Etapa</Label>
          <CatalogSelect
            kind="cancer_stage"
            allowCreate={false}
            value={cancerStage || null}
            onValueChange={(code) =>
              setValue("cancerStage", (code ?? "") as CancerStage)
            }
            placeholder="Seleccionar etapa"
          />
        </div>
        <div className="space-y-2">
          <Label>Fecha de diagnóstico</Label>
          <Input
            type="date"
            value={diagnosisDate}
            onChange={(event) =>
              updateDiagnosisDate("diagnosisDate", event.target.value)
            }
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="diagnosis-disease-evolution">
            Evolución de la enfermedad
          </Label>
          <Textarea
            id="diagnosis-disease-evolution"
            rows={2}
            {...register("diseaseEvolution")}
            placeholder="Ej: Metástasis ósea detectada en tomografía de control"
          />
          <p className="text-muted-foreground text-xs">
            Cómo avanzó desde el diagnóstico: cambios de etapa, metástasis u
            otros órganos comprometidos.
          </p>
        </div>
        <div className="space-y-2">
          <Label>Primeros síntomas</Label>
          <Input
            type="date"
            value={firstSymptomsDate}
            onChange={(event) =>
              updateDiagnosisDate("firstSymptomsDate", event.target.value)
            }
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Establecimiento de salud</Label>
          <div className="flex gap-2">
            <Select
              items={hospitals.map((hospital) => ({
                value: hospital.id,
                label: hospital.name,
              }))}
              value={healthCenterId ?? ""}
              onValueChange={(v) => setValue("healthCenterId", v ?? undefined)}
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Seleccionar" />
              </SelectTrigger>
              <SelectContent>
                {hospitals.map((h) => (
                  <SelectItem key={h.id} value={h.id}>
                    {h.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 gap-1"
              onClick={() =>
                onOpenNewHospital((id) => setValue("healthCenterId", id))
              }
            >
              <Building2 className="size-3.5" />
              <Plus className="size-3" />
            </Button>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Síntoma que llevó a consulta</Label>
          <Input
            {...register("symptomLeadingToCheckup")}
            placeholder="Ej: Bulto en seno"
          />
        </div>
        {firstSymptomsDate &&
          diagnosisDate &&
          remembersWaitTimeForDiagnosis && (
          <p className="text-muted-foreground text-xs">
            {calculatedWaitTime
              ? waitTimeForDiagnosisManuallyEdited
                ? "Tiempo ajustado manualmente. Puedes cambiarlo cuando quieras."
                : "Tiempo calculado automáticamente a partir de las fechas. Puedes editarlo."
              : "Las fechas deben estar en orden para calcular el tiempo de espera."}
          </p>
        )}
        <div className="space-y-2">
          <Label>¿Recuerda el tiempo de espera?</Label>
          <WaitTimeRecallSelect
            value={resolveWaitTimeRecall(
              remembersWaitTimeForDiagnosis,
              waitTimeRecall,
            )}
            onValueChange={(recall) => {
              const remembers = recall === "REMEMBERS"
              setValue("remembersWaitTimeForDiagnosis", remembers)
              setValue("waitTimeRecall", remembers ? undefined : recall)
              if (!remembers) {
                setValue("waitTimeForDiagnosis", undefined)
                setValue("waitTimeForDiagnosisManuallyEdited", false)
              }
            }}
          />
        </div>
        {remembersWaitTimeForDiagnosis && (
          <DurationInput
            key={`follow-up-wait-${firstSymptomsDate}-${diagnosisDate}-${waitTimeForDiagnosisManuallyEdited ? "manual" : "auto"}`}
            label="Tiempo de espera para diagnóstico"
            units={["DAY", "WEEK", "MONTH", "YEAR"]}
            defaultUnit="DAY"
            singleValue
            value={visibleWaitTime}
            onChange={(value) => {
              setValue("waitTimeForDiagnosis", value)
              setValue("remembersWaitTimeForDiagnosis", true)
              setValue(
                "waitTimeForDiagnosisManuallyEdited",
                value?.valueMin !== undefined,
              )
            }}
          />
        )}
        <div className="flex items-center gap-3 space-y-2 pt-2">
          <Checkbox
            checked={watch("hasMedicalReport")}
            onCheckedChange={(v) => setValue("hasMedicalReport", !!v)}
            id="hasReport"
          />
          <Label htmlFor="hasReport" className="cursor-pointer">
            Tiene informe médico
          </Label>
        </div>
      </div>
      <DialogFooter className="gap-2 pt-2 sm:gap-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={closeDiagnosisForm}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          size="sm"
          className="bg-red-600 text-white hover:bg-red-700"
        >
          {isCorrection
            ? "Guardar corrección"
            : editingDecisionIndex === null
              ? "Guardar en borrador"
              : "Actualizar borrador"}
        </Button>
      </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function createDraftId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
}

// ── Tratamiento ──

interface TreatmentFormValues {
  diagnosisId: string | undefined
  treatmentType: string
  treatmentFrequency: DurationDraft | undefined
  treatmentSituation: TreatmentSituation | undefined
  operationName: string
  chemotherapyRoute: string
  careProgram: CareProgram | undefined
  receivesTeleconsultation: boolean | undefined
  teleconsultationNote: string
  teleconsultationSpecialties: string[]
  treatmentAbandonmentReason: string
  treatmentViaSepa: boolean | undefined
  interruptionReason: InterruptionReason | undefined
  interruptionReasonOther: string
  scheduledSessions: string
  completedSessions: string
  hormonalTreatmentCompleted: boolean | undefined
  accessBarrierCode: AccessBarrierCode | undefined
  accessBarrierOther: string
  orientedRegardingBarriers: boolean | undefined
  isReferred: boolean
  sourceHealthCenterId: string | undefined
  receivingHealthCenterId: string | undefined
  startDate: string
  endDate: string
  notReceivingReason: string
  changeReason: string
  medications: Array<
    Omit<CreateTreatmentMedicationInput, "frequency"> & {
      frequency?: DurationDraft
    }
  >
}

function TratamientosForm({
  patientId,
  draft,
  hospitals,
  diagnoses,
  treatments,
  diagnosisDrafts,
  onOpenNewHospital,
  onViewTreatment,
  viewingTreatmentId,
  onSave,
}: {
  patientId: string
  draft: TreatmentDraft[] | undefined
  hospitals: Array<{ id: string; name: string }>
  diagnoses: PatientDiagnosis[]
  treatments: PatientTreatment[]
  diagnosisDrafts: DiagnosisDraft[] | undefined
  onOpenNewHospital: (apply: (id: string) => void) => void
  onViewTreatment?: (treatment: PatientTreatment) => void
  viewingTreatmentId?: string | null
  onSave: (treatments: TreatmentDraft[]) => void
}) {
  const queryClient = useQueryClient()
  const [prescriptionUploadOpen, setPrescriptionUploadOpen] = useState(false)
  const initial = draft?.[0]
  const { register, handleSubmit, setValue, reset, control } =
    useForm<TreatmentFormValues>({
      defaultValues: {
        diagnosisId: initial?.diagnosisId,
        treatmentType: initial?.treatmentType ?? "",
        treatmentFrequency: initial?.treatmentFrequency,
        treatmentSituation: initial?.treatmentSituation,
        operationName: initial?.operationName ?? "",
        chemotherapyRoute: initial?.chemotherapyRoute ?? "",
        careProgram: initial?.careProgram,
        receivesTeleconsultation: initial?.receivesTeleconsultation,
        teleconsultationNote: initial?.teleconsultationNote ?? "",
        teleconsultationSpecialties: initial?.teleconsultationSpecialties ?? [],
        treatmentAbandonmentReason: initial?.treatmentAbandonmentReason ?? "",
        treatmentViaSepa: initial?.treatmentViaSepa,
        interruptionReason: initial?.interruptionReason,
        interruptionReasonOther: initial?.interruptionReasonOther ?? "",
        scheduledSessions:
          initial?.scheduledSessions != null
            ? String(initial.scheduledSessions)
            : "",
        completedSessions:
          initial?.completedSessions != null
            ? String(initial.completedSessions)
            : "",
        hormonalTreatmentCompleted: initial?.hormonalTreatmentCompleted,
        accessBarrierCode: initial?.accessBarrierCode,
        accessBarrierOther: initial?.accessBarrierOther ?? "",
        orientedRegardingBarriers: initial?.orientedRegardingBarriers,
        isReferred: initial?.isReferred ?? false,
        sourceHealthCenterId: initial?.sourceHealthCenterId ?? undefined,
        receivingHealthCenterId: initial?.receivingHealthCenterId ?? undefined,
        startDate: initial?.startDate ?? "",
        endDate: initial?.endDate ?? "",
        notReceivingReason: initial?.notReceivingReason ?? "",
        changeReason: initial?.changeReason ?? "",
        medications: initial?.medications ?? [],
      },
    })
  const {
    fields: medicationFields,
    append,
    remove,
    replace,
    update,
  } = useFieldArray({
    control,
    name: "medications",
  })
  const watched = useWatch({ control })
  const diagnosisId = watched.diagnosisId
  const isReferred = watched.isReferred ?? false
  const sourceHealthCenterId = watched.sourceHealthCenterId
  const receivingHealthCenterId = watched.receivingHealthCenterId
  const treatmentFrequency = watched.treatmentFrequency
  const treatmentSituation = watched.treatmentSituation
  const receivesTeleconsultation = watched.receivesTeleconsultation
  const treatmentViaSepa = watched.treatmentViaSepa
  const interruptionReason = watched.interruptionReason
  const accessBarrierCode = watched.accessBarrierCode
  const hormonalTreatmentCompleted = watched.hormonalTreatmentCompleted
  const orientedRegardingBarriers = watched.orientedRegardingBarriers
  const startDate = watched.startDate ?? ""
  const medications = watched.medications ?? []
  const canPickDiagnosis =
    diagnoses.length > 0 || Boolean(diagnosisDrafts?.length)
  const [mode, setMode] = useState<TreatmentDecisionMode>(
    initial?.mode ?? "PARALLEL",
  )
  const [selectedSeriesId, setSelectedSeriesId] = useState(
    initial?.seriesId ?? "",
  )
  const [decisions, setDecisions] = useState<TreatmentDraft[]>(draft ?? [])
  const [editingDecisionIndex, setEditingDecisionIndex] = useState<
    number | null
  >(null)
  const [formOpen, setFormOpen] = useState(false)
  const currentTreatments = treatments.filter((item) => item.isCurrent)
  const selectedChipId = viewingTreatmentId ?? null
  const showForm = formOpen || editingDecisionIndex !== null
  const selectedTreatment = currentTreatments.find(
    (item) => item.seriesId === selectedSeriesId,
  )
  const canAttachPrescription =
    mode === "REPLACE" && Boolean(selectedTreatment?.id)
  const uploadPrescriptionMutation = useMutation({
    mutationFn: (input: Parameters<typeof patientDocumentsApi.create>[1]) =>
      patientDocumentsApi.create(patientId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["patient-documents", patientId],
      })
      setPrescriptionUploadOpen(false)
      toast.success("Receta guardada")
    },
    onError: (error: Error) =>
      toast.error("No se pudo guardar la receta", {
        description: error.message,
      }),
  })
  const { data: selectedTreatmentMedications } = useTreatmentMedications(
    selectedTreatment?.patientId ?? "",
    selectedTreatment?.id ?? "",
    mode === "REPLACE" &&
      Boolean(selectedTreatment) &&
      editingDecisionIndex === null,
  )
  const { data: cancerDiagnoses = [] } = useCatalog("cancer_diagnosis")
  const { data: treatmentTypeItems = [] } = useCatalog("treatment_type")
  const diagnosisItems = [
    ...(diagnosisDrafts ?? []).map((item) => ({
      value: draftDiagnosisOptionId(item.draftId),
      label: `${catalogLabel(cancerDiagnoses, item.diagnosis)} (nuevo)`,
    })),
    ...diagnoses.map((item) => ({
      value: item.id,
      label: catalogLabel(cancerDiagnoses, item.diagnosis),
    })),
  ]
  const decisionModeItems = [
    { value: "PARALLEL", label: "Agregar tratamiento en paralelo" },
    { value: "REPLACE", label: "Actualizar tratamiento existente" },
  ] as const
  const yesNoItems = [
    { value: "SI", label: "Sí" },
    { value: "NO", label: "No" },
  ] as const

  function valuesFromTreatment(
    treatment: PatientTreatment,
  ): TreatmentFormValues {
    return {
      diagnosisId: treatment.diagnosisId,
      treatmentType: treatment.treatmentType,
      treatmentFrequency: treatment.treatmentFrequency
        ? {
            valueMin: treatment.treatmentFrequency.valueMin ?? undefined,
            ...(treatment.treatmentFrequency.valueMax !== null
              ? { valueMax: treatment.treatmentFrequency.valueMax }
              : {}),
            unit: treatment.treatmentFrequency.unit,
          }
        : undefined,
      treatmentSituation: treatment.treatmentSituation ?? undefined,
      operationName: treatment.operationName ?? "",
      chemotherapyRoute: treatment.chemotherapyRoute ?? "",
      careProgram: treatment.careProgram ?? undefined,
      receivesTeleconsultation: treatment.receivesTeleconsultation ?? undefined,
      teleconsultationNote: treatment.teleconsultationNote ?? "",
      teleconsultationSpecialties: treatment.teleconsultationSpecialties ?? [],
      treatmentAbandonmentReason: treatment.treatmentAbandonmentReason ?? "",
      treatmentViaSepa: treatment.treatmentViaSepa ?? undefined,
      interruptionReason: treatment.interruptionReason ?? undefined,
      interruptionReasonOther: treatment.interruptionReasonOther ?? "",
      scheduledSessions:
        treatment.scheduledSessions != null
          ? String(treatment.scheduledSessions)
          : "",
      completedSessions:
        treatment.completedSessions != null
          ? String(treatment.completedSessions)
          : "",
      hormonalTreatmentCompleted:
        treatment.hormonalTreatmentCompleted ?? undefined,
      accessBarrierCode: treatment.accessBarrierCode ?? undefined,
      accessBarrierOther: treatment.accessBarrierOther ?? "",
      orientedRegardingBarriers:
        treatment.orientedRegardingBarriers ?? undefined,
      isReferred: treatment.isReferred,
      sourceHealthCenterId: treatment.sourceHealthCenterId ?? undefined,
      receivingHealthCenterId: treatment.receivingHealthCenterId ?? undefined,
      startDate: treatment.startDate ?? "",
      endDate: treatment.endDate ?? "",
      notReceivingReason: treatment.notReceivingReason ?? "",
      changeReason: "",
      medications: [],
    }
  }

  function selectTreatment(seriesId: string) {
    setSelectedSeriesId(seriesId)
    const treatment = currentTreatments.find(
      (item) => item.seriesId === seriesId,
    )
    if (treatment) reset(valuesFromTreatment(treatment))
  }

  useEffect(() => {
    if (
      mode !== "REPLACE" ||
      !selectedSeriesId ||
      editingDecisionIndex !== null ||
      !selectedTreatmentMedications
    ) {
      return
    }

    replace(
      selectedTreatmentMedications.map((medication) => ({
        name: medication.name,
        doseAmount: medication.doseAmount ?? undefined,
        doseUnit: medication.doseUnit ?? undefined,
        doseDescription: medication.doseDescription ?? undefined,
        route: medication.route ?? undefined,
        frequency: medication.frequency
          ? {
              valueMin: medication.frequency.valueMin ?? undefined,
              ...(medication.frequency.valueMax !== null
                ? { valueMax: medication.frequency.valueMax }
                : {}),
              unit: medication.frequency.unit,
            }
          : undefined,
        startDate: medication.startDate ?? undefined,
        endDate: medication.endDate ?? undefined,
        isActive: medication.isActive,
        notes: medication.notes ?? undefined,
      })),
    )
  }, [
    editingDecisionIndex,
    mode,
    replace,
    selectedSeriesId,
    selectedTreatmentMedications,
  ])

  function editDecision(index: number) {
    const decision = decisions[index]
    if (!decision) return
    setFormOpen(true)
    setEditingDecisionIndex(index)
    setMode(decision.mode)
    setSelectedSeriesId(decision.seriesId ?? "")
    reset({
      diagnosisId: decision.diagnosisId,
      treatmentType: decision.treatmentType,
      treatmentFrequency: decision.treatmentFrequency,
      treatmentSituation: decision.treatmentSituation,
      operationName: decision.operationName ?? "",
      chemotherapyRoute: decision.chemotherapyRoute ?? "",
      careProgram: decision.careProgram,
      receivesTeleconsultation: decision.receivesTeleconsultation,
      teleconsultationNote: decision.teleconsultationNote ?? "",
      teleconsultationSpecialties: decision.teleconsultationSpecialties ?? [],
      treatmentAbandonmentReason: decision.treatmentAbandonmentReason ?? "",
      treatmentViaSepa: decision.treatmentViaSepa,
      interruptionReason: decision.interruptionReason,
      interruptionReasonOther: decision.interruptionReasonOther ?? "",
      scheduledSessions:
        decision.scheduledSessions != null
          ? String(decision.scheduledSessions)
          : "",
      completedSessions:
        decision.completedSessions != null
          ? String(decision.completedSessions)
          : "",
      hormonalTreatmentCompleted: decision.hormonalTreatmentCompleted,
      accessBarrierCode: decision.accessBarrierCode,
      accessBarrierOther: decision.accessBarrierOther ?? "",
      orientedRegardingBarriers: decision.orientedRegardingBarriers,
      isReferred: decision.isReferred ?? false,
      sourceHealthCenterId: decision.sourceHealthCenterId,
      receivingHealthCenterId: decision.receivingHealthCenterId,
      startDate: decision.startDate ?? "",
      endDate: decision.endDate ?? "",
      notReceivingReason: decision.notReceivingReason ?? "",
      changeReason: decision.changeReason ?? "",
      medications: decision.medications ?? [],
    })
  }

  function updateMedication(
    index: number,
    partial: Partial<TreatmentFormValues["medications"][number]>,
  ) {
    const current = medications[index]
    if (!current) return
    update(index, {
      ...current,
      ...partial,
      name: partial.name ?? current.name ?? "",
    })
  }

  function addMedication() {
    append({ name: "", isActive: true })
  }

  function onSubmit(values: TreatmentFormValues) {
    if (!values.diagnosisId) {
      toast.error("Selecciona el diagnóstico asociado")
      return
    }
    if (!values.treatmentType.trim()) {
      toast.error("Ingresa el tipo de tratamiento")
      return
    }
    if (
      values.treatmentSituation === "ABANDONADO" &&
      !values.treatmentAbandonmentReason.trim()
    ) {
      toast.error("Indica el motivo de abandono del tratamiento")
      return
    }
    if (
      values.treatmentSituation === "SUSPENDIDO" &&
      !values.interruptionReason
    ) {
      toast.error("Indica el motivo de interrupción del tratamiento")
      return
    }
    if (
      values.interruptionReason === "OTHER" &&
      !values.interruptionReasonOther.trim()
    ) {
      toast.error("Especifica el motivo de interrupción")
      return
    }
    if (
      values.treatmentType === "CIRUGIA" &&
      !values.operationName.trim()
    ) {
      toast.error("Selecciona el procedimiento quirúrgico")
      return
    }

    const normalizedFrequency = toDurationInput(values.treatmentFrequency)
    if (values.treatmentFrequency && !normalizedFrequency) {
      toast.error("Completa correctamente la frecuencia del tratamiento")
      return
    }
    if (
      values.isReferred &&
      (!values.sourceHealthCenterId || !values.receivingHealthCenterId)
    ) {
      toast.error("Selecciona el hospital de origen y el hospital receptor")
      return
    }
    if (
      values.isReferred &&
      values.sourceHealthCenterId === values.receivingHealthCenterId
    ) {
      toast.error("El hospital de origen y el receptor deben ser diferentes")
      return
    }
    if (
      values.startDate &&
      values.endDate &&
      values.endDate < values.startDate
    ) {
      toast.error(
        "La fecha de fin debe ser posterior o igual a la fecha de inicio",
      )
      return
    }

    const normalizedMedications = [] as NonNullable<
      TreatmentDraft["medications"]
    >
    for (const [index, medication] of values.medications.entries()) {
      if (!medication.name.trim()) {
        toast.error(`Completa el nombre del medicamento ${index + 1}`)
        return
      }
      const frequency = toDurationInput(medication.frequency)
      if (medication.frequency && !frequency) {
        toast.error(`Completa la frecuencia del medicamento ${index + 1}`)
        return
      }
      if (
        medication.startDate &&
        medication.endDate &&
        medication.endDate < medication.startDate
      ) {
        toast.error(`Revisa las fechas del medicamento ${index + 1}`)
        return
      }
      normalizedMedications.push({
        ...medication,
        name: medication.name.trim(),
        frequency,
      })
    }

    const parseOptionalSessions = (raw: string, label: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return undefined
      const parsed = Number(trimmed)
      if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
        toast.error(`${label} debe ser un número entero mayor o igual a 0`)
        return null
      }
      return parsed
    }
    const scheduledSessions = parseOptionalSessions(
      values.scheduledSessions,
      "Sesiones programadas",
    )
    if (scheduledSessions === null) return
    const completedSessions = parseOptionalSessions(
      values.completedSessions,
      "Sesiones realizadas",
    )
    if (completedSessions === null) return

    const nextDecision: TreatmentDraft = {
      diagnosisId: values.diagnosisId,
      treatmentType: values.treatmentType.trim(),
      treatmentFrequency: normalizedFrequency,
      treatmentSituation: values.treatmentSituation,
      operationName:
        values.treatmentType === "CIRUGIA"
          ? values.operationName.trim() || undefined
          : undefined,
      chemotherapyRoute:
        values.treatmentType === "QUIMIOTERAPIA"
          ? values.chemotherapyRoute.trim() || undefined
          : undefined,
      careProgram: values.careProgram,
      receivesTeleconsultation: values.receivesTeleconsultation,
      ...(values.receivesTeleconsultation === true
        ? {
            teleconsultationNote:
              values.teleconsultationNote.trim() || undefined,
            ...(values.teleconsultationSpecialties.length
              ? {
                  teleconsultationSpecialties: values.teleconsultationSpecialties,
                }
              : {}),
          }
        : {}),
      ...(values.treatmentSituation === "ABANDONADO"
        ? {
            treatmentAbandonmentReason:
              values.treatmentAbandonmentReason.trim() || undefined,
          }
        : {}),
      treatmentViaSepa: values.treatmentViaSepa,
      ...(values.treatmentSituation === "SUSPENDIDO"
        ? {
            interruptionReason: values.interruptionReason,
            interruptionReasonOther:
              values.interruptionReason === "OTHER"
                ? values.interruptionReasonOther.trim() || undefined
                : undefined,
          }
        : {}),
      scheduledSessions,
      completedSessions,
      hormonalTreatmentCompleted:
        values.treatmentType === "HORMONOTERAPIA"
          ? values.hormonalTreatmentCompleted
          : undefined,
      accessBarrierCode: values.accessBarrierCode,
      accessBarrierOther:
        values.accessBarrierCode === "OTHER"
          ? values.accessBarrierOther.trim() || undefined
          : undefined,
      orientedRegardingBarriers: values.orientedRegardingBarriers,
      isReferred: values.isReferred,
      sourceHealthCenterId: values.isReferred
        ? values.sourceHealthCenterId
        : undefined,
      receivingHealthCenterId: values.receivingHealthCenterId,
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
      notReceivingReason: values.notReceivingReason.trim() || undefined,
      changeReason: values.changeReason.trim() || undefined,
      ...(normalizedMedications.length
        ? { medications: normalizedMedications }
        : {}),
      mode,
      ...(mode === "REPLACE" && selectedSeriesId
        ? { seriesId: selectedSeriesId }
        : {}),
    }
    if (mode === "REPLACE" && !selectedSeriesId) {
      toast.error("Selecciona el tratamiento que deseas actualizar")
      return
    }
    if (
      mode === "REPLACE" &&
      decisions.some(
        (decision, index) =>
          index !== editingDecisionIndex &&
          decision.seriesId === selectedSeriesId,
      )
    ) {
      toast.error("Ya agregaste una actualización para ese tratamiento")
      return
    }
    if (mode === "REPLACE" && !values.changeReason.trim()) {
      toast.error("Indica el motivo de actualización del tratamiento")
      return
    }
    const nextDecisions = [...decisions]
    if (editingDecisionIndex === null) nextDecisions.push(nextDecision)
    else nextDecisions[editingDecisionIndex] = nextDecision
    setDecisions(nextDecisions)
    onSave(nextDecisions)
    reset({
      diagnosisId: undefined,
      treatmentType: "",
      treatmentFrequency: undefined,
      treatmentSituation: undefined,
      operationName: "",
      chemotherapyRoute: "",
      careProgram: undefined,
      receivesTeleconsultation: undefined,
      teleconsultationNote: "",
      teleconsultationSpecialties: [],
      treatmentAbandonmentReason: "",
      treatmentViaSepa: undefined,
      interruptionReason: undefined,
      interruptionReasonOther: "",
      scheduledSessions: "",
      completedSessions: "",
      hormonalTreatmentCompleted: undefined,
      accessBarrierCode: undefined,
      accessBarrierOther: "",
      orientedRegardingBarriers: undefined,
      isReferred: false,
      sourceHealthCenterId: undefined,
      receivingHealthCenterId: undefined,
      startDate: "",
      endDate: "",
      notReceivingReason: "",
      changeReason: "",
      medications: [],
    })
    setMode("PARALLEL")
    setSelectedSeriesId("")
    setEditingDecisionIndex(null)
    setFormOpen(false)
    toast.success("Tratamiento guardado en el borrador")
  }

  function closeTreatmentForm() {
    setEditingDecisionIndex(null)
    setFormOpen(false)
  }

  function openTreatmentForm() {
    reset({
      diagnosisId: undefined,
      treatmentType: "",
      treatmentFrequency: undefined,
      treatmentSituation: undefined,
      operationName: "",
      chemotherapyRoute: "",
      careProgram: undefined,
      receivesTeleconsultation: undefined,
      teleconsultationNote: "",
      teleconsultationSpecialties: [],
      treatmentAbandonmentReason: "",
      treatmentViaSepa: undefined,
      interruptionReason: undefined,
      interruptionReasonOther: "",
      scheduledSessions: "",
      completedSessions: "",
      hormonalTreatmentCompleted: undefined,
      accessBarrierCode: undefined,
      accessBarrierOther: "",
      orientedRegardingBarriers: undefined,
      isReferred: false,
      sourceHealthCenterId: undefined,
      receivingHealthCenterId: undefined,
      startDate: "",
      endDate: "",
      notReceivingReason: "",
      changeReason: "",
      medications: [],
    })
    setMode("PARALLEL")
    setSelectedSeriesId("")
    setEditingDecisionIndex(null)
    setFormOpen(true)
  }

  return (
    <>
      <div className="space-y-4">
        <div className="space-y-3">
          <p className="text-sm font-semibold">
            Tratamientos activos ({currentTreatments.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {currentTreatments.map((treatment) => {
              const selected = treatment.id === selectedChipId
              return (
                <button
                  key={treatment.id}
                  type="button"
                  className={cn(
                    "min-w-44 max-w-64 rounded-lg border px-3 py-2.5 text-left transition-colors",
                    selected
                      ? "border-amber-300 bg-amber-100 text-amber-950"
                      : "border-border bg-background hover:bg-muted/40",
                  )}
                  onClick={() => {
                    onViewTreatment?.(treatment)
                  }}
                >
                  <span className="block truncate text-sm font-medium">
                    {treatment.treatmentType ? (
                      <CatalogValue
                        kind="treatment_type"
                        code={treatment.treatmentType}
                      />
                    ) : (
                      treatment.treatmentType
                    )}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 block truncate text-[11px]",
                      selected ? "text-amber-800/80" : "text-muted-foreground",
                    )}
                  >
                    {treatment.diagnosisSummary?.diagnosis ? (
                      <CatalogValue
                        kind="cancer_diagnosis"
                        code={treatment.diagnosisSummary.diagnosis}
                      />
                    ) : (
                      "Sin diagnóstico asociado"
                    )}
                  </span>
                </button>
              )
            })}
            <button
              type="button"
              aria-expanded={showForm && editingDecisionIndex === null}
              className={cn(
                "inline-flex min-h-[3.25rem] min-w-44 items-center gap-1.5 rounded-lg border border-dashed px-3 py-2 text-left text-sm transition-colors",
                showForm && editingDecisionIndex === null
                  ? "border-primary/40 bg-primary/5 text-foreground"
                  : "border-border text-muted-foreground hover:border-foreground/30 hover:bg-muted/30 hover:text-foreground",
              )}
              onClick={openTreatmentForm}
            >
              <Plus className="size-4 shrink-0" />
              Agregar o reemplazar tratamiento
            </button>
          </div>
          <p className="text-muted-foreground text-xs">
            Un paciente puede tener varias líneas de tratamiento activas al
            mismo tiempo.
          </p>
        </div>
        {decisions.length > 0 && (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Cambios pendientes</p>
              <span className="text-muted-foreground text-xs">
                {decisions.length}
              </span>
            </div>
            {decisions.map((decision, index) => (
              <div
                key={`${decision.seriesId ?? "parallel"}-${index}`}
                className="bg-card flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <span>
                  <b>{catalogLabel(treatmentTypeItems, decision.treatmentType)}</b>
                  <span className="text-muted-foreground ml-2 text-xs">
                    {decision.mode === "REPLACE" ? "Actualización" : "Paralelo"}
                  </span>
                </span>
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => editDecision(index)}
                    aria-label="Editar cambio"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      const next = decisions.filter(
                        (_, itemIndex) => itemIndex !== index,
                      )
                      setDecisions(next)
                      onSave(next)
                    }}
                    aria-label="Quitar cambio"
                  >
                    <Minus className="size-3.5" />
                  </Button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          if (!open) closeTreatmentForm()
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-base font-semibold text-red-600">
              <Pill className="size-5" />
              <DialogTitle className="text-lg">
                {editingDecisionIndex === null
                  ? "Nuevo tratamiento"
                  : "Editar tratamiento"}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs">
              Se guarda en el borrador hasta completar el seguimiento.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
        <div className="bg-muted/20 space-y-3 rounded-lg border p-3">
          <div>
            <p className="text-sm font-medium">
              {editingDecisionIndex === null
                ? "Nueva decisión de tratamiento"
                : "Editar decisión de tratamiento"}
            </p>
            <p className="text-muted-foreground text-xs">
              Actualiza una línea existente o registra una línea simultánea.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label>Tipo de decisión</Label>
              <Select
                items={decisionModeItems}
                value={mode}
                onValueChange={(value) => {
                  const nextMode = (value ||
                    "PARALLEL") as TreatmentDecisionMode
                  setMode(nextMode)
                  if (nextMode === "PARALLEL") setSelectedSeriesId("")
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {decisionModeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {mode === "REPLACE" && (
              <div className="space-y-2 md:col-span-2">
                <Label>Línea de tratamiento a actualizar</Label>
                <Select
                  items={currentTreatments.map((item) => ({
                    value: item.seriesId,
                    label: `${catalogLabel(treatmentTypeItems, item.treatmentType)} · ${
                      item.diagnosisSummary?.diagnosis
                        ? catalogLabel(
                            cancerDiagnoses,
                            item.diagnosisSummary.diagnosis,
                          )
                        : "Sin diagnóstico"
                    }`,
                  }))}
                  value={selectedSeriesId}
                  onValueChange={(value) => selectTreatment(value ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar tratamiento actual" />
                  </SelectTrigger>
                  <SelectContent>
                    {currentTreatments.map((item) => (
                      <SelectItem key={item.seriesId} value={item.seriesId}>
                        {catalogLabel(treatmentTypeItems, item.treatmentType)} ·{" "}
                        {item.diagnosisSummary?.diagnosis
                          ? catalogLabel(
                              cancerDiagnoses,
                              item.diagnosisSummary.diagnosis,
                            )
                          : "Sin diagnóstico"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Diagnóstico asociado</Label>
              <Select
                items={diagnosisItems}
                value={diagnosisId ?? ""}
                onValueChange={(v) => setValue("diagnosisId", v ?? undefined)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar diagnóstico" />
                </SelectTrigger>
                <SelectContent>
                  {diagnosisItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!canPickDiagnosis && (
                <p className="text-muted-foreground text-xs">
                  Primero registra un diagnóstico.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Tipo de tratamiento</Label>
              <CatalogSelect
                kind="treatment_type"
                value={watched.treatmentType || null}
                onValueChange={(code) => {
                  setValue("treatmentType", code ?? "")
                  if (code !== "QUIMIOTERAPIA") setValue("chemotherapyRoute", "")
                  if (code !== "CIRUGIA") setValue("operationName", "")
                }}
              />
            </div>
            {watched.treatmentType === "QUIMIOTERAPIA" && (
              <div className="space-y-2">
                <Label>Vía de quimioterapia</Label>
                <CatalogSelect
                  kind="chemotherapy_route"
                  value={watched.chemotherapyRoute || null}
                  onValueChange={(code) =>
                    setValue("chemotherapyRoute", code ?? "")
                  }
                  placeholder="Seleccionar vía..."
                />
              </div>
            )}
            {watched.treatmentType === "CIRUGIA" && (
              <div className="space-y-2">
                <Label>Procedimiento quirúrgico</Label>
                <CatalogSelect
                  kind="surgical_procedure"
                  value={watched.operationName || null}
                  onValueChange={(code) =>
                    setValue("operationName", code ?? "")
                  }
                  placeholder="Seleccionar procedimiento..."
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>Programa de atención</Label>
              <CatalogSelect
                kind="care_program"
                allowCreate={false}
                value={watched.careProgram ?? null}
                onValueChange={(code) =>
                  setValue("careProgram", (code ?? undefined) as CareProgram)
                }
                placeholder="Seleccionar programa"
              />
            </div>
            <DurationInput
              label="Frecuencia del tratamiento"
              units={["DAY", "WEEK", "MONTH", "YEAR"]}
              defaultUnit="WEEK"
              singleValue
              value={treatmentFrequency}
              onChange={(value) => setValue("treatmentFrequency", value)}
            />
            <div className="space-y-2">
              <Label>Situación del tratamiento</Label>
              <CatalogSelect
                kind="treatment_situation"
                allowCreate={false}
                value={treatmentSituation ?? null}
                onValueChange={(code) =>
                  setValue(
                    "treatmentSituation",
                    (code || undefined) as TreatmentFormValues["treatmentSituation"],
                  )
                }
                placeholder="Seleccionar situación"
              />
            </div>
            <div className="space-y-2">
              <Label>Fecha de inicio</Label>
              <Input type="date" {...register("startDate")} />
            </div>
            <div className="space-y-2">
              <Label>Fecha de fin (opcional)</Label>
              <Input
                type="date"
                min={startDate || undefined}
                {...register("endDate")}
              />
            </div>
            <TriSelect
              label="¿Recibe teleconsulta?"
              value={receivesTeleconsultation}
              onChange={(value) => setValue("receivesTeleconsultation", value)}
            />
            {receivesTeleconsultation === true && (
              <>
                <div className="space-y-2">
                  <Label>Nota de teleconsulta</Label>
                  <Textarea
                    {...register("teleconsultationNote")}
                    placeholder="Detalle de la teleconsulta"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Especialidades de teleconsulta</Label>
                  <CatalogMultiSelect
                    kind="medical_specialty"
                    values={watched.teleconsultationSpecialties ?? []}
                    onChange={(codes) =>
                      setValue("teleconsultationSpecialties", codes)
                    }
                  />
                </div>
              </>
            )}
            <TriSelect
              label="¿Tratamiento desde SEPA?"
              value={treatmentViaSepa}
              onChange={(value) => setValue("treatmentViaSepa", value)}
            />
            <div className="space-y-2">
              <Label>Sesiones programadas</Label>
              <Input
                type="number"
                min={0}
                step={1}
                {...register("scheduledSessions")}
                placeholder="Ej: 4"
              />
            </div>
            <div className="space-y-2">
              <Label>Sesiones realizadas</Label>
              <Input
                type="number"
                min={0}
                step={1}
                {...register("completedSessions")}
                placeholder="Ej: 2"
              />
            </div>
            {watched.treatmentType === "HORMONOTERAPIA" && (
              <TriSelect
                label="¿Cumplió el tratamiento hormonal?"
                value={hormonalTreatmentCompleted}
                onChange={(value) =>
                  setValue("hormonalTreatmentCompleted", value)
                }
              />
            )}
            <div className="space-y-2">
              <Label>Barrera de acceso</Label>
              <CatalogSelect
                kind="access_barrier"
                allowCreate={false}
                value={accessBarrierCode ?? null}
                onValueChange={(code) =>
                  setValue(
                    "accessBarrierCode",
                    (code as AccessBarrierCode | null) ?? undefined,
                  )
                }
                placeholder="Seleccionar barrera"
              />
            </div>
            <TriSelect
              label="¿Orientado ante barreras de acceso?"
              value={orientedRegardingBarriers}
              onChange={(value) => setValue("orientedRegardingBarriers", value)}
            />
            {treatmentSituation === "SUSPENDIDO" && (
              <>
                <div className="space-y-2">
                  <Label>Motivo de interrupción</Label>
                  <Select
                    items={INTERRUPTION_REASON_ITEMS}
                    value={interruptionReason ?? ""}
                    onValueChange={(value) =>
                      setValue(
                        "interruptionReason",
                        (value as InterruptionReason | null) ?? undefined,
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar motivo" />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERRUPTION_REASON_ITEMS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {interruptionReason === "OTHER" && (
                  <div className="space-y-2 md:col-span-2">
                    <Label>Otro motivo de interrupción</Label>
                    <Textarea
                      {...register("interruptionReasonOther")}
                      placeholder="Describe el motivo"
                    />
                  </div>
                )}
              </>
            )}
            {treatmentSituation === "ABANDONADO" && (
              <div className="space-y-2 md:col-span-2">
                <Label>Motivo de abandono</Label>
                <Textarea
                  {...register("treatmentAbandonmentReason")}
                  placeholder="Describe el motivo del abandono"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>¿Recibe este tratamiento por derivación?</Label>
              <Select
                items={yesNoItems}
                value={isReferred ? "SI" : "NO"}
                onValueChange={(v) => setValue("isReferred", v === "SI")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SI">Sí</SelectItem>
                  <SelectItem value="NO">No</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {isReferred ? (
              <>
                <div className="space-y-2 md:col-span-2">
                  <Label>Hospital de origen</Label>
                  <div className="flex gap-2">
                    <Select
                      items={hospitals.map((h) => ({
                        value: h.id,
                        label: h.name,
                      }))}
                      value={sourceHealthCenterId ?? ""}
                      onValueChange={(v) =>
                        setValue("sourceHealthCenterId", v ?? undefined)
                      }
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleccionar origen" />
                      </SelectTrigger>
                      <SelectContent>
                        {hospitals.map((h) => (
                          <SelectItem key={h.id} value={h.id}>
                            {h.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 gap-1"
                      onClick={() =>
                        onOpenNewHospital((id) =>
                          setValue("sourceHealthCenterId", id),
                        )
                      }
                    >
                      <Building2 className="size-3.5" />
                      <Plus className="size-3" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Hospital receptor</Label>
                  <div className="flex gap-2">
                    <Select
                      items={hospitals.map((h) => ({
                        value: h.id,
                        label: h.name,
                      }))}
                      value={receivingHealthCenterId ?? ""}
                      onValueChange={(v) =>
                        setValue("receivingHealthCenterId", v ?? undefined)
                      }
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleccionar receptor" />
                      </SelectTrigger>
                      <SelectContent>
                        {hospitals.map((h) => (
                          <SelectItem key={h.id} value={h.id}>
                            {h.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 gap-1"
                      onClick={() =>
                        onOpenNewHospital((id) =>
                          setValue("receivingHealthCenterId", id),
                        )
                      }
                    >
                      <Building2 className="size-3.5" />
                      <Plus className="size-3" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2 md:col-span-2">
                <Label>Hospital donde recibe el tratamiento</Label>
                <div className="flex gap-2">
                  <Select
                    items={hospitals.map((h) => ({
                      value: h.id,
                      label: h.name,
                    }))}
                    value={receivingHealthCenterId ?? ""}
                    onValueChange={(v) =>
                      setValue("receivingHealthCenterId", v ?? undefined)
                    }
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Opcional" />
                    </SelectTrigger>
                    <SelectContent>
                      {hospitals.map((h) => (
                        <SelectItem key={h.id} value={h.id}>
                          {h.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 gap-1"
                    onClick={() =>
                      onOpenNewHospital((id) =>
                        setValue("receivingHealthCenterId", id),
                      )
                    }
                  >
                    <Building2 className="size-3.5" />
                    <Plus className="size-3" />
                  </Button>
                </div>
              </div>
            )}
            <div className="space-y-2 md:col-span-2">
              <Label>Receta</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={!canAttachPrescription}
                  onClick={() => setPrescriptionUploadOpen(true)}
                >
                  <FileUp className="size-3.5" />
                  Agregar receta
                </Button>
                {!canAttachPrescription && (
                  <p className="text-muted-foreground text-xs">
                    La receta se puede adjuntar cuando el tratamiento ya esté
                    guardado.
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Motivo de no recibir tratamiento</Label>
              <Textarea
                {...register("notReceivingReason")}
                placeholder="Completa si corresponde..."
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>
                {mode === "REPLACE"
                  ? "Motivo de actualización"
                  : "Motivo del cambio"}
              </Label>
              <Input
                {...register("changeReason")}
                placeholder="Completa si corresponde..."
              />
            </div>
          </div>
          <div className="space-y-3 border-t pt-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Medicamentos</p>
                <p className="text-muted-foreground text-xs">
                  Se guardarán junto con el tratamiento al completar el
                  seguimiento.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={addMedication}
              >
                <Plus className="size-3.5" />
                Agregar
              </Button>
            </div>
            {medicationFields.map((field, index) => {
              const medication = medications[index] ?? field
              return (
                <div
                  key={field.id}
                  className="bg-muted/20 space-y-4 rounded-md border p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">
                      Medicamento {index + 1}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive size-8"
                      onClick={() => remove(index)}
                    >
                      <Minus className="size-3.5" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Nombre</Label>
                      <Input
                        value={medication.name}
                        onChange={(event) =>
                          updateMedication(index, { name: event.target.value })
                        }
                        placeholder="Ej: Tamoxifeno"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Descripción de dosis</Label>
                      <Input
                        value={medication.doseDescription ?? ""}
                        onChange={(event) =>
                          updateMedication(index, {
                            doseDescription: event.target.value || undefined,
                          })
                        }
                        placeholder="Ej: 2 tabletas"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Cantidad</Label>
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          value={medication.doseAmount ?? ""}
                          onChange={(event) =>
                            updateMedication(index, {
                              doseAmount: event.target.value
                                ? Number(event.target.value)
                                : undefined,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Unidad</Label>
                        <Select
                          items={DOSE_UNITS}
                          value={medication.doseUnit ?? ""}
                          onValueChange={(value) =>
                            updateMedication(index, {
                              doseUnit: value as NonNullable<
                                CreateTreatmentMedicationInput["doseUnit"]
                              >,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Unidad" />
                          </SelectTrigger>
                          <SelectContent>
                            {DOSE_UNITS.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Vía de administración</Label>
                      <Select
                        items={MEDICATION_ROUTES}
                        value={medication.route ?? ""}
                        onValueChange={(value) =>
                          updateMedication(index, {
                            route: value as NonNullable<
                              CreateTreatmentMedicationInput["route"]
                            >,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccionar vía" />
                        </SelectTrigger>
                        <SelectContent>
                          {MEDICATION_ROUTES.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DurationInput
                    label="Frecuencia del medicamento"
                    units={["HOUR", "DAY", "WEEK", "MONTH"]}
                    defaultUnit="HOUR"
                    singleValue
                    value={medication.frequency}
                    onChange={(frequency) =>
                      updateMedication(index, { frequency })
                    }
                  />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Fecha de inicio</Label>
                      <Input
                        type="date"
                        value={medication.startDate ?? ""}
                        onChange={(event) =>
                          updateMedication(index, {
                            startDate: event.target.value || undefined,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Fecha de fin</Label>
                      <Input
                        type="date"
                        min={medication.startDate ?? undefined}
                        value={medication.endDate ?? ""}
                        onChange={(event) =>
                          updateMedication(index, {
                            endDate: event.target.value || undefined,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Notas</Label>
                    <Textarea
                      value={medication.notes ?? ""}
                      onChange={(event) =>
                        updateMedication(index, {
                          notes: event.target.value || undefined,
                        })
                      }
                      placeholder="Indicaciones adicionales"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter className="gap-2 pt-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={closeTreatmentForm}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            size="sm"
            className="bg-red-600 text-white hover:bg-red-700"
            disabled={!canPickDiagnosis}
          >
            {editingDecisionIndex === null
              ? "Guardar en borrador"
              : "Actualizar borrador"}
          </Button>
        </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <PatientDocumentUploadDialog
        open={prescriptionUploadOpen}
        onOpenChange={setPrescriptionUploadOpen}
        diagnoses={diagnoses}
        treatments={treatments}
        isPending={uploadPrescriptionMutation.isPending}
        defaultDocumentType="PRESCRIPTION"
        lockedTreatmentId={selectedTreatment?.id}
        hideTypeSelect
        onSubmit={(input) => uploadPrescriptionMutation.mutate(input)}
      />
    </>
  )
}

// ── Seguro / SIS ──

interface InsuranceFormValues {
  insuranceType: InsuranceType | undefined
  epsProvider: EpsProvider | undefined
  changeReason: string
  startDate: string
  canAffiliate: boolean
  affiliatedViaSepa: boolean | undefined
  expectedDate: string
}

function SeguroForm({
  insuranceDraft,
  sisDraft,
  currentInsurance,
  currentSisAffiliation,
  onSave,
}: {
  insuranceDraft: InsuranceDraft | undefined
  sisDraft: SisAffiliationDraft | undefined
  currentInsurance: PatientInsurance | undefined
  currentSisAffiliation: PatientSisAffiliation | undefined
  onSave: (
    insurance: InsuranceDraft,
    sisAffiliation: SisAffiliationDraft | undefined,
  ) => void
}) {
  const { register, handleSubmit, watch, setValue, reset } =
    useForm<InsuranceFormValues>({
      defaultValues: {
        insuranceType:
          insuranceDraft?.insuranceType ?? currentInsurance?.insuranceType,
        epsProvider:
          insuranceDraft?.epsProvider ??
          currentInsurance?.epsProvider ??
          undefined,
        changeReason: insuranceDraft?.changeReason ?? "",
        startDate:
          insuranceDraft?.startDate ?? currentInsurance?.startDate ?? "",
        canAffiliate:
          sisDraft?.canAffiliate ??
          currentSisAffiliation?.canAffiliate ??
          false,
        affiliatedViaSepa:
          insuranceDraft?.insuranceType === "ESSALUD" ||
          (!insuranceDraft && currentInsurance?.insuranceType === "ESSALUD")
            ? (insuranceDraft?.affiliatedViaSepa ??
              currentInsurance?.affiliatedViaSepa ??
              undefined)
            : (sisDraft?.affiliatedViaSepa ??
              currentSisAffiliation?.affiliatedViaSepa ??
              undefined),
        expectedDate:
          sisDraft?.expectedDate ?? currentSisAffiliation?.expectedDate ?? "",
      },
    })

  useEffect(() => {
    const isEssaludDraft =
      insuranceDraft?.insuranceType === "ESSALUD" ||
      (!insuranceDraft && currentInsurance?.insuranceType === "ESSALUD")
    reset({
      insuranceType:
        insuranceDraft?.insuranceType ?? currentInsurance?.insuranceType,
      epsProvider:
        insuranceDraft?.epsProvider ??
        currentInsurance?.epsProvider ??
        undefined,
      changeReason: insuranceDraft?.changeReason ?? "",
      startDate: insuranceDraft?.startDate ?? currentInsurance?.startDate ?? "",
      canAffiliate:
        sisDraft?.canAffiliate ?? currentSisAffiliation?.canAffiliate ?? false,
      affiliatedViaSepa: isEssaludDraft
        ? (insuranceDraft?.affiliatedViaSepa ??
          currentInsurance?.affiliatedViaSepa ??
          undefined)
        : (sisDraft?.affiliatedViaSepa ??
          currentSisAffiliation?.affiliatedViaSepa ??
          undefined),
      expectedDate:
        sisDraft?.expectedDate ?? currentSisAffiliation?.expectedDate ?? "",
    })
  }, [currentInsurance, currentSisAffiliation, insuranceDraft, reset, sisDraft])

  const insuranceType = watch("insuranceType")
  const epsProvider = watch("epsProvider")
  const isSis = insuranceType === "SIS"
  const isEssalud = insuranceType === "ESSALUD"
  const isWithoutInsurance = insuranceType === "NONE"

  function onSubmit(values: InsuranceFormValues) {
    if (!values.insuranceType) {
      toast.error("Selecciona el tipo de seguro")
      return
    }

    const insurance: InsuranceDraft = {
      insuranceType: values.insuranceType,
      epsProvider:
        values.insuranceType === "EPS" ? values.epsProvider : undefined,
      changeReason: values.changeReason || undefined,
      startDate: values.startDate || undefined,
      ...(values.insuranceType === "ESSALUD"
        ? { affiliatedViaSepa: values.affiliatedViaSepa }
        : {}),
    }

    const selectedIsSis = values.insuranceType === "SIS"
    const selectedWithoutInsurance = values.insuranceType === "NONE"
    const sisAffiliation: SisAffiliationDraft | undefined = selectedIsSis
      ? {
          canAffiliate: true,
          affiliatedViaSepa: values.affiliatedViaSepa,
          affiliatedAt: values.startDate || undefined,
        }
      : selectedWithoutInsurance
        ? {
            canAffiliate: values.canAffiliate,
            expectedDate: values.expectedDate || undefined,
          }
        : undefined

    onSave(insurance, sisAffiliation)
    toast.success("Seguro guardado en el borrador")
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <p className="text-sm font-medium">INFORMACIÓN DE SEGURO</p>
        <p className="text-muted-foreground text-xs">
          Registra el seguro actual y la afiliación al SIS cuando corresponda.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Tipo de seguro</Label>
          <CatalogSelect
            kind="insurance_type"
            value={insuranceType}
            placeholder="Seleccionar"
            onValueChange={(v) => {
              if (!v) return
              setValue("insuranceType", v as InsuranceType)
            }}
          />
        </div>
        {insuranceType === "EPS" && (
          <div className="space-y-2">
            <Label>Proveedor EPS</Label>
            <CatalogSelect
              kind="eps_provider"
              value={epsProvider}
              placeholder="Seleccionar"
              onValueChange={(v) =>
                setValue("epsProvider", (v as EpsProvider) ?? "")
              }
            />
          </div>
        )}
        <div className="space-y-2">
          <Label>Motivo del cambio</Label>
          <Input {...register("changeReason")} placeholder="Motivo" />
        </div>
        <div className="space-y-2">
          <Label>Fecha de afiliación</Label>
          <Input type="date" {...register("startDate")} />
        </div>
      </div>

      {(isSis || isEssalud || isWithoutInsurance) && (
        <div className="border-border/60 mt-2 border-t pt-4">
          <p className="mb-3 text-sm font-medium">
            {isEssalud ? "Afiliación EsSalud" : "Afiliación SIS"}
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {isWithoutInsurance && (
              <div className="flex items-center gap-3 space-y-2">
                <Checkbox
                  checked={watch("canAffiliate")}
                  onCheckedChange={(v) => setValue("canAffiliate", !!v)}
                  id="canAffiliate"
                />
                <Label htmlFor="canAffiliate" className="cursor-pointer">
                  Puede afiliarse al SIS
                </Label>
              </div>
            )}
            {isSis && (
              <TriSelect
                label="¿Afiliación al SIS desde SEPA?"
                value={watch("affiliatedViaSepa")}
                onChange={(value) => setValue("affiliatedViaSepa", value)}
              />
            )}
            {isEssalud && (
              <TriSelect
                label="¿Afiliación al ESSALUD desde SEPA?"
                value={watch("affiliatedViaSepa")}
                onChange={(value) => setValue("affiliatedViaSepa", value)}
              />
            )}
            {isWithoutInsurance && (
              <div className="space-y-2">
                <Label>Fecha esperada</Label>
                <Input type="date" {...register("expectedDate")} />
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm">
          Guardar seguro
        </Button>
        <DraftBadge saved={Boolean(insuranceDraft)} />
      </div>
    </form>
  )
}

// ── Seguimiento social ──

interface SocialFormValues {
  zoneType: string
  nativeLanguage: string
  educationLevel: EducationLevel | undefined
  childrenCount: number | undefined
  evidenceOfDomesticViolence: boolean | undefined
  usesWoodStove: boolean | undefined
  isWorking: boolean | undefined
  receivesFinancialSupport: boolean | undefined
  referredToSocialWorker: boolean | undefined
  hasConadisCard: boolean | undefined
  knowsAboutFissal: boolean | undefined
  programDropoutDate: string
  programDropoutReason: string
  programDropoutReasonCode: ProgramDropoutReason | undefined
  transportationViaSepa: boolean | undefined
  transportationSepaProvider: TransportationSepaProvider | undefined
  transportationSepaProviderOther: string
  shelterViaSepa: boolean | undefined
  shelterSepaProvider: ShelterSepaProvider | undefined
  shelterSepaProviderOther: string
  attendedEducationalTalk: boolean | undefined
  attendedEducationalTalkAt: string
}

function SeguimientoSocialForm({
  draft,
  dropout,
  allowDropout,
  currentDetails,
  onSave,
}: {
  draft: PatientDetailsInput | undefined
  dropout: ProgramDropoutDraft | undefined
  /** Carga histórica de un paciente activo: se puede registrar su abandono. */
  allowDropout: boolean
  currentDetails: PatientDetailsResponse["details"] | null
  onSave: (
    social: PatientDetailsInput,
    dropout: ProgramDropoutDraft | undefined,
  ) => void
}) {
  const { register, handleSubmit, watch, setValue, reset } =
    useForm<SocialFormValues>({
      defaultValues: {
        zoneType: draft?.zoneType ?? currentDetails?.zoneType ?? "",
        nativeLanguage:
          draft?.nativeLanguage ?? currentDetails?.nativeLanguage ?? "",
        educationLevel:
          draft?.educationLevel ?? currentDetails?.educationLevel ?? undefined,
        childrenCount:
          draft?.childrenCount ?? currentDetails?.childrenCount ?? undefined,
        evidenceOfDomesticViolence:
          draft?.evidenceOfDomesticViolence ??
          currentDetails?.evidenceOfDomesticViolence ??
          undefined,
        usesWoodStove:
          draft?.usesWoodStove ?? currentDetails?.usesWoodStove ?? undefined,
        isWorking: draft?.isWorking ?? currentDetails?.isWorking ?? undefined,
        receivesFinancialSupport:
          draft?.receivesFinancialSupport ??
          currentDetails?.receivesFinancialSupport ??
          undefined,
        referredToSocialWorker:
          draft?.referredToSocialWorker ??
          currentDetails?.referredToSocialWorker ??
          undefined,
        hasConadisCard:
          draft?.hasConadisCard ?? currentDetails?.hasConadisCard ?? undefined,
        knowsAboutFissal:
          draft?.knowsAboutFissal ??
          currentDetails?.knowsAboutFissal ??
          undefined,
        programDropoutDate: dropout?.occurredOn ?? "",
        programDropoutReason: dropout?.notes ?? "",
        programDropoutReasonCode: dropout?.reason,
        transportationViaSepa:
          draft?.transportationViaSepa ??
          currentDetails?.transportationViaSepa ??
          undefined,
        transportationSepaProvider:
          draft?.transportationSepaProvider ??
          currentDetails?.transportationSepaProvider ??
          undefined,
        transportationSepaProviderOther:
          draft?.transportationSepaProviderOther ??
          currentDetails?.transportationSepaProviderOther ??
          "",
        shelterViaSepa:
          draft?.shelterViaSepa ?? currentDetails?.shelterViaSepa ?? undefined,
        shelterSepaProvider:
          draft?.shelterSepaProvider ??
          currentDetails?.shelterSepaProvider ??
          undefined,
        shelterSepaProviderOther:
          draft?.shelterSepaProviderOther ??
          currentDetails?.shelterSepaProviderOther ??
          "",
        attendedEducationalTalk:
          draft?.attendedEducationalTalk ??
          currentDetails?.attendedEducationalTalk ??
          undefined,
        attendedEducationalTalkAt:
          draft?.attendedEducationalTalkAt ??
          currentDetails?.attendedEducationalTalkAt ??
          "",
      },
    })

  useEffect(() => {
    if (!currentDetails && !draft) return
    reset({
      zoneType: draft?.zoneType ?? currentDetails?.zoneType ?? "",
      nativeLanguage:
        draft?.nativeLanguage ?? currentDetails?.nativeLanguage ?? "",
      educationLevel:
        draft?.educationLevel ?? currentDetails?.educationLevel ?? undefined,
      childrenCount:
        draft?.childrenCount ?? currentDetails?.childrenCount ?? undefined,
      evidenceOfDomesticViolence:
        draft?.evidenceOfDomesticViolence ??
        currentDetails?.evidenceOfDomesticViolence ??
        undefined,
      usesWoodStove:
        draft?.usesWoodStove ?? currentDetails?.usesWoodStove ?? undefined,
      isWorking: draft?.isWorking ?? currentDetails?.isWorking ?? undefined,
      receivesFinancialSupport:
        draft?.receivesFinancialSupport ??
        currentDetails?.receivesFinancialSupport ??
        undefined,
      referredToSocialWorker:
        draft?.referredToSocialWorker ??
        currentDetails?.referredToSocialWorker ??
        undefined,
      hasConadisCard:
        draft?.hasConadisCard ?? currentDetails?.hasConadisCard ?? undefined,
      knowsAboutFissal:
        draft?.knowsAboutFissal ??
        currentDetails?.knowsAboutFissal ??
        undefined,
      programDropoutDate: dropout?.occurredOn ?? "",
      programDropoutReason: dropout?.notes ?? "",
      programDropoutReasonCode: dropout?.reason,
      transportationViaSepa:
        draft?.transportationViaSepa ??
        currentDetails?.transportationViaSepa ??
        undefined,
      transportationSepaProvider:
        draft?.transportationSepaProvider ??
        currentDetails?.transportationSepaProvider ??
        undefined,
      transportationSepaProviderOther:
        draft?.transportationSepaProviderOther ??
        currentDetails?.transportationSepaProviderOther ??
        "",
      shelterViaSepa:
        draft?.shelterViaSepa ?? currentDetails?.shelterViaSepa ?? undefined,
      shelterSepaProvider:
        draft?.shelterSepaProvider ??
        currentDetails?.shelterSepaProvider ??
        undefined,
      shelterSepaProviderOther:
        draft?.shelterSepaProviderOther ??
        currentDetails?.shelterSepaProviderOther ??
        "",
      attendedEducationalTalk:
        draft?.attendedEducationalTalk ??
        currentDetails?.attendedEducationalTalk ??
        undefined,
      attendedEducationalTalkAt:
        draft?.attendedEducationalTalkAt ??
        currentDetails?.attendedEducationalTalkAt ??
        "",
    })
  }, [currentDetails, draft, dropout, reset])

  function onSubmit(values: SocialFormValues) {
    onSave(
      {
        zoneType: values.zoneType || undefined,
        nativeLanguage: values.nativeLanguage.trim() || undefined,
        educationLevel: values.educationLevel,
        childrenCount:
          values.childrenCount !== undefined &&
          Number.isInteger(values.childrenCount) &&
          values.childrenCount >= 0
            ? values.childrenCount
            : undefined,
        evidenceOfDomesticViolence: values.evidenceOfDomesticViolence,
        usesWoodStove: values.usesWoodStove,
        isWorking: values.isWorking,
        receivesFinancialSupport: values.receivesFinancialSupport,
        referredToSocialWorker: values.referredToSocialWorker,
        hasConadisCard: values.hasConadisCard,
        knowsAboutFissal: values.knowsAboutFissal,
        transportationViaSepa: values.transportationViaSepa,
        transportationSepaProvider:
          values.transportationViaSepa === true
            ? values.transportationSepaProvider
            : undefined,
        transportationSepaProviderOther:
          values.transportationViaSepa === true &&
          values.transportationSepaProvider === "OTHER"
            ? values.transportationSepaProviderOther.trim() || undefined
            : undefined,
        shelterViaSepa: values.shelterViaSepa,
        shelterSepaProvider:
          values.shelterViaSepa === true
            ? values.shelterSepaProvider
            : undefined,
        shelterSepaProviderOther:
          values.shelterViaSepa === true &&
          values.shelterSepaProvider === "OTHER"
            ? values.shelterSepaProviderOther.trim() || undefined
            : undefined,
        attendedEducationalTalk: values.attendedEducationalTalk,
        attendedEducationalTalkAt:
          values.attendedEducationalTalk === true
            ? values.attendedEducationalTalkAt || undefined
            : undefined,
      },
      // Sin motivo no hay abandono: la baja exige un motivo vigente.
      allowDropout && values.programDropoutReasonCode
        ? {
            reason: values.programDropoutReasonCode,
            occurredOn: values.programDropoutDate || undefined,
            notes: values.programDropoutReason.trim() || undefined,
          }
        : undefined,
    )
    toast.success("Perfil socioeconómico guardado en el borrador")
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Zonificación de residencia</Label>
          <CatalogSelect
            kind="zone_type"
            allowCreate={false}
            value={watch("zoneType") || null}
            onValueChange={(code) => setValue("zoneType", code ?? "")}
            placeholder="Seleccionar zonificación"
          />
        </div>
        <div className="space-y-2">
          <Label>Grado de instrucción</Label>
          <CatalogSelect
            kind="education_level"
            allowCreate={false}
            value={watch("educationLevel") || null}
            onValueChange={(code) =>
              setValue("educationLevel", (code as EducationLevel) || undefined)
            }
            placeholder="Seleccionar grado"
          />
        </div>
        <div className="space-y-2">
          <Label>Lengua materna/originaria</Label>
          <CatalogSelect
            kind="native_language"
            value={watch("nativeLanguage") || null}
            onValueChange={(code) => setValue("nativeLanguage", code ?? "")}
            placeholder="Seleccionar lengua"
          />
        </div>
        <div className="space-y-2">
          <Label>¿Cuántos hijos tiene?</Label>
          <Input
            type="number"
            min={0}
            step={1}
            {...register("childrenCount", { valueAsNumber: true })}
            placeholder="Indicar cantidad"
          />
        </div>
        <TriSelect
          label="¿Se evidencia violencia intrafamiliar?"
          value={watch("evidenceOfDomesticViolence")}
          onChange={(v) => setValue("evidenceOfDomesticViolence", v)}
        />
        <TriSelect
          label="Usa cocina a leña"
          value={watch("usesWoodStove")}
          onChange={(v) => setValue("usesWoodStove", v)}
        />
        <TriSelect
          label="¿Trabaja?"
          value={watch("isWorking")}
          onChange={(v) => setValue("isWorking", v)}
        />
        <TriSelect
          label="¿Recibe ayuda económica?"
          value={watch("receivesFinancialSupport")}
          onChange={(v) => setValue("receivesFinancialSupport", v)}
        />
        <TriSelect
          label="Tiene carnet CONADIS"
          value={watch("hasConadisCard")}
          onChange={(v) => setValue("hasConadisCard", v)}
        />
        <TriSelect
          label="Conoce FISSAL"
          value={watch("knowsAboutFissal")}
          onChange={(v) => setValue("knowsAboutFissal", v)}
        />

        <TriSelect
          label="¿Accedió al beneficio de traslado por gestión de SEPA?"
          value={watch("transportationViaSepa")}
          onChange={(v) => {
            setValue("transportationViaSepa", v)
            if (v !== true) {
              setValue("transportationSepaProvider", undefined)
              setValue("transportationSepaProviderOther", "")
            }
          }}
        />
        {watch("transportationViaSepa") === true && (
          <>
            <div className="space-y-2">
              <Label>Proveedor de traslado SEPA</Label>
              <CatalogSelect
                kind="sepa_transport"
                allowCreate={false}
                value={watch("transportationSepaProvider") ?? null}
                onValueChange={(code) =>
                  setValue(
                    "transportationSepaProvider",
                    (code as TransportationSepaProvider | null) ?? undefined,
                  )
                }
                placeholder="Seleccionar proveedor"
              />
            </div>
            {watch("transportationSepaProvider") === "OTHER" && (
              <div className="space-y-2">
                <Label>Otro proveedor de traslado</Label>
                <Input
                  {...register("transportationSepaProviderOther")}
                  placeholder="Nombre del proveedor"
                />
              </div>
            )}
          </>
        )}

        <TriSelect
          label="¿Accedió a un servicio de albergue por orientación de SEPA?"
          value={watch("shelterViaSepa")}
          onChange={(v) => {
            setValue("shelterViaSepa", v)
            if (v !== true) {
              setValue("shelterSepaProvider", undefined)
              setValue("shelterSepaProviderOther", "")
            }
          }}
        />
        {watch("shelterViaSepa") === true && (
          <>
            <div className="space-y-2">
              <Label>Albergue / proveedor SEPA</Label>
              <CatalogSelect
                kind="sepa_shelter"
                allowCreate={false}
                value={watch("shelterSepaProvider") ?? null}
                onValueChange={(code) =>
                  setValue(
                    "shelterSepaProvider",
                    (code as ShelterSepaProvider | null) ?? undefined,
                  )
                }
                placeholder="Seleccionar albergue"
              />
            </div>
            {watch("shelterSepaProvider") === "OTHER" && (
              <div className="space-y-2">
                <Label>Otro albergue</Label>
                <Input
                  {...register("shelterSepaProviderOther")}
                  placeholder="Nombre del albergue"
                />
              </div>
            )}
          </>
        )}

        <TriSelect
          label="¿Asistió a charla o taller educativo de FPC?"
          value={watch("attendedEducationalTalk")}
          onChange={(v) => {
            setValue("attendedEducationalTalk", v)
            if (v !== true) setValue("attendedEducationalTalkAt", "")
          }}
        />
        {watch("attendedEducationalTalk") === true && (
          <div className="space-y-2">
            <Label>Fecha de la charla educativa</Label>
            <Input type="date" {...register("attendedEducationalTalkAt")} />
          </div>
        )}

        {allowDropout && (
          <>
            <div className="space-y-2">
              <Label>Fecha de abandono del programa</Label>
              <Input type="date" {...register("programDropoutDate")} />
            </div>
            <div className="space-y-2">
              <Label>Motivo de abandono del programa</Label>
              <Select
                items={DROPOUT_REASON_ITEMS}
                value={watch("programDropoutReasonCode") ?? null}
                onValueChange={(code) =>
                  setValue(
                    "programDropoutReasonCode",
                    (code as ProgramDropoutReason | null) ?? undefined,
                  )
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Seleccionar motivo" />
                </SelectTrigger>
                <SelectContent>
                  {DROPOUT_REASON_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Notas sobre el abandono (opcional)</Label>
              <Input
                {...register("programDropoutReason")}
                placeholder="Detalle adicional, si hace falta"
              />
              <p className="text-muted-foreground text-xs">
                Al guardar el seguimiento el paciente queda inactivo desde esa
                fecha; sin fecha, se usa la del seguimiento.
              </p>
            </div>
          </>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm">
          Guardar perfil socioeconómico
        </Button>
        <DraftBadge saved={Boolean(draft)} />
      </div>
    </form>
  )
}

// ── Situación del diagnóstico oncológico ──

const CONFIRMED_SUBCATEGORY_ITEMS = patientHealthSubcategoriesByPhase
  .CANCER_DIAGNOSIS
  .map((value) => ({
    value,
    label: patientHealthSubcategoryLabels[value],
  }))

function diagnosticResultConsequence(status: DiagnosticStatusDraft["status"]) {
  if (status === "CONFIRMED") {
    return `${patientHealthPhaseLabels.CANCER_DIAGNOSIS} · ${patientHealthSubcategoryLabels.ACTIVE_TREATMENT}`
  }
  return `${patientHealthPhaseLabels.ANNUAL_CHECKUP} · ${patientHealthSubcategoryLabels.CANCER_RULED_OUT}`
}

function DiagnosticStatusSection({
  current,
  isLoading,
  locked,
  draft,
  onDraftChange,
}: {
  current: PatientDiagnosticStatusEvent | null | undefined
  isLoading: boolean
  locked: boolean
  draft?: DiagnosticStatusDraft
  onDraftChange: (draft: DiagnosticStatusDraft) => void
}) {
  const [status, setStatus] = useState<DiagnosticStatusDraft["status"] | "">(
    draft?.status ?? "",
  )
  const [supportedBySepa, setSupportedBySepa] = useState<boolean | undefined>(
    draft?.supportedBySepa ?? current?.supportedBySepa ?? undefined,
  )
  const [notes, setNotes] = useState(draft?.notes ?? current?.notes ?? "")
  const [diagnosis, setDiagnosis] = useState(
    draft?.diagnosis ?? current?.reportedDiagnosis ?? "",
  )
  const [healthSubcategory, setHealthSubcategory] = useState(
    draft?.healthSubcategory ?? "ACTIVE_TREATMENT",
  )
  const resultItems = DIAGNOSTIC_STATUS_ITEMS.filter(
    (option) => option.value !== "SEARCHING",
  )

  function updateDraft(
    patch: Partial<DiagnosticStatusDraft> & {
      status?: DiagnosticStatusDraft["status"]
    },
  ) {
    const nextStatus = patch.status ?? status
    if (!nextStatus) return

    const nextSupportedBySepa =
      "supportedBySepa" in patch ? patch.supportedBySepa : supportedBySepa
    const nextNotes = "notes" in patch ? (patch.notes ?? "") : notes
    const nextDiagnosis =
      "diagnosis" in patch ? (patch.diagnosis ?? "") : diagnosis
    const nextHealthSubcategory =
      "healthSubcategory" in patch
        ? (patch.healthSubcategory ?? "ACTIVE_TREATMENT")
        : healthSubcategory
    const nextDraft: DiagnosticStatusDraft = {
      status: nextStatus,
      supportedBySepa: nextSupportedBySepa,
      notes: nextNotes,
      ...(nextStatus === "CONFIRMED"
        ? {
            diagnosis: nextDiagnosis,
            healthSubcategory: nextHealthSubcategory,
          }
        : {}),
    }

    setStatus(nextStatus)
    setSupportedBySepa(nextSupportedBySepa)
    setNotes(nextNotes)
    setDiagnosis(nextDiagnosis)
    setHealthSubcategory(nextHealthSubcategory)
    onDraftChange(nextDraft)
  }

  const currentLabel = locked
    ? "No aplica"
    : current?.status
      ? diagnosticStatusLabels[current.status]
      : "En búsqueda (sin resultado)"
  // En la carga histórica también se registra: el diálogo lo fecha con el
  // seguimiento (ver historical-follow-up-dialog).
  const fieldsDisabled = locked

  return (
    <div className="border-border/60 space-y-3 border-t pt-4 md:col-span-2">
      <div>
        <h3 className="text-base font-semibold">
          Resultado de la búsqueda diagnóstica
        </h3>
        {locked ? (
          <p className="text-muted-foreground text-sm">
            Este paciente se enroló ya con{" "}
            <span className="text-foreground font-medium">
              diagnóstico de cáncer
            </span>
            , sin pasar por signos y síntomas. No hay una búsqueda abierta, así
            que no se puede marcar encontrado ni descartado.
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            Tras el enrolamiento en signos y síntomas el paciente queda{" "}
            <span className="text-foreground font-medium">En búsqueda</span>{" "}
            hasta que se registre un resultado.
          </p>
        )}
        <p className="text-muted-foreground mt-1 text-xs">
          Actual: {isLoading ? "Cargando…" : currentLabel}
          {current?.supportedBySepa != null
            ? ` · Soporte SEPA: ${current.supportedBySepa ? "Sí" : "No"}`
            : ""}
          {current?.occurredAt
            ? ` · ${new Date(current.occurredAt).toLocaleDateString("es-PE")}`
            : ""}
          {current?.searchDurationMinutes != null
            ? ` · Tiempo en búsqueda: ${formatDiagnosticSearchDuration(current.searchDurationMinutes)}`
            : ""}
          {draft?.status
            ? ` · Por guardar: ${diagnosticStatusLabels[draft.status]}`
            : ""}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Resultado de la búsqueda</Label>
          <Select
            items={resultItems}
            value={status}
            disabled={fieldsDisabled}
            onValueChange={(value) =>
              updateDraft({
                status: value as DiagnosticStatusDraft["status"],
              })
            }
          >
            <SelectTrigger disabled={fieldsDisabled}>
              <SelectValue
                placeholder={
                  locked
                    ? "No aplica"
                    : "Seleccionar: encontrado o descartado"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {resultItems.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!fieldsDisabled && status === "CONFIRMED" && (
            <>
              <div className="space-y-2">
                <Label>Subcategoría del paciente *</Label>
                <Select
                  items={CONFIRMED_SUBCATEGORY_ITEMS}
                  value={healthSubcategory ?? "ACTIVE_TREATMENT"}
                  onValueChange={(value) =>
                    updateDraft({
                      healthSubcategory:
                        value as DiagnosticStatusDraft["healthSubcategory"],
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar subcategoría" />
                  </SelectTrigger>
                  <SelectContent>
                    {CONFIRMED_SUBCATEGORY_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Diagnóstico formal *</Label>
                <Input
                  value={diagnosis}
                  onChange={(event) =>
                    updateDraft({ diagnosis: event.target.value })
                  }
                  placeholder="Escriba el diagnóstico confirmado"
                />
              </div>
            </>
          )}
        {!fieldsDisabled && status && (
          <>
            <p className="text-muted-foreground md:col-span-2 text-xs">
              Al completar el seguimiento el paciente pasará a{" "}
              <span className="text-foreground font-medium">
                {status === "CONFIRMED"
                  ? `${patientHealthPhaseLabels.CANCER_DIAGNOSIS} · ${patientHealthSubcategoryLabels[(healthSubcategory ?? "ACTIVE_TREATMENT") as keyof typeof patientHealthSubcategoryLabels]}`
                  : diagnosticResultConsequence(status)}
              </span>
              {status === "RULED_OUT"
                ? ". Debajo puedes registrar el diagnóstico no oncológico."
                : "."}
            </p>
            <TriSelect
              label="¿Soportado por SEPA?"
              value={supportedBySepa}
              onChange={(value) => updateDraft({ supportedBySepa: value })}
            />
            <div className="space-y-2 md:col-span-2">
              <Label>Notas (opcional)</Label>
              <Input
                value={notes}
                onChange={(event) =>
                  updateDraft({ notes: event.target.value })
                }
                placeholder="Detalle del cambio de estado"
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
