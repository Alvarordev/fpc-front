import { useState } from "react"
import { CalendarPlus } from "lucide-react"
import { Button } from "@/components/ds/button"
import { CatalogPicker } from "@/components/ds/catalog-picker"
import { useCatalogSource } from "@/components/ds/catalog-source"
import { InlineAlert } from "@/components/ds/inline-alert"
import { Modal } from "@/components/ds/modal"
import { Panel } from "@/components/ds/card"
import { ChoiceGroup, Field, SelectField, TextArea, TextInput } from "@/components/ds/form"
import { SearchSelect } from "@/components/ds/search-select"
import { localDateTimeToIso, toLocalDateKey, toLocalDateTimeInput } from "@/lib/local-date"
import { usePatients } from "@/pages/pacientes/_hooks/use-patients"
import { useCreateMedicalAppointment } from "../_hooks/use-medical-appointments"
import { SEPA_OPTIONS, sepaValueOf, type SepaAnswer } from "../_lib/appointment-format"
import { APPOINTMENT_TIME_SLOTS, appointmentScheduleIssue } from "../_lib/appointment-rules"

type ReminderLead = "TWO_HOURS" | "ONE_DAY" | "CUSTOM"
type YesNo = "YES" | "NO"

const YES_NO: { value: YesNo; label: string }[] = [
  { value: "YES", label: "Sí" },
  { value: "NO", label: "No" },
]

const REMINDER_LEADS: { value: ReminderLead; label: string }[] = [
  { value: "TWO_HOURS", label: "2 horas antes" },
  { value: "ONE_DAY", label: "1 día antes" },
  { value: "CUSTOM", label: "Personalizada" },
]

const REMINDER_CHANNELS: { value: "EMAIL" | "MANUAL"; label: string }[] = [
  { value: "EMAIL", label: "Correo" },
  { value: "MANUAL", label: "Manual" },
]

const TIME_OPTIONS = APPOINTMENT_TIME_SLOTS.map((time) => ({ value: time, label: `${time} h` }))

export function CreateAppointmentDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  if (!open) return null
  return <CreateAppointmentForm onClose={() => onOpenChange(false)} />
}

function CreateAppointmentForm({ onClose }: { onClose: () => void }) {
  const source = useCatalogSource()
  const [patientId, setPatientId] = useState<string | null>(null)
  const [specialty, setSpecialty] = useState<string | null>(null)
  const [healthCenterId, setHealthCenterId] = useState<string | null>(null)
  const [hospitalQuery, setHospitalQuery] = useState("")
  const [isFirstConsultation, setIsFirstConsultation] = useState<YesNo>("NO")
  const [appointmentDate, setAppointmentDate] = useState("")
  const [appointmentTime, setAppointmentTime] = useState("")
  const [nextAppointmentDate, setNextAppointmentDate] = useState("")
  const [hasReferralSheet, setHasReferralSheet] = useState<YesNo>("NO")
  const [referredTo, setReferredTo] = useState("")
  const [difficulties, setDifficulties] = useState("")
  const [attendedViaSepa, setAttendedViaSepa] = useState<SepaAnswer>("UNKNOWN")
  const [referredViaSepa, setReferredViaSepa] = useState<SepaAnswer>("UNKNOWN")
  const [reminderLead, setReminderLead] = useState<ReminderLead>("ONE_DAY")
  const [reminderChannel, setReminderChannel] = useState<"EMAIL" | "MANUAL">("EMAIL")
  const [reminderAt, setReminderAt] = useState("")
  const [attempted, setAttempted] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const createAppointment = useCreateMedicalAppointment()
  const patients = usePatients({ filters: { segment: "CARE" } })
  const patientOptions = (patients.data?.data ?? []).map((patient) => ({
    value: patient.id,
    label: patient.fullName,
    sublabel: [patient.dni ? `DNI ${patient.dni}` : "Sin DNI", patient.primaryPhone ?? "Sin teléfono"].join(" · "),
  }))
  const specialtyOptions = source.useOptions("medical_specialty", "", specialty)
  const hospitalOptions = source.useOptions("health_center", hospitalQuery, healthCenterId)

  const scheduleIssue = appointmentScheduleIssue({ date: appointmentDate, time: appointmentTime })
  const scheduleError = scheduleIssue?.message ?? null
  const customReminderMissing = reminderLead === "CUSTOM" && !reminderAt
  const pending = createAppointment.isPending
  const today = toLocalDateKey()
  const showScheduleError = Boolean(scheduleIssue) && (attempted || (scheduleIssue?.field === "date" ? appointmentDate !== "" : appointmentTime !== ""))

  async function submit() {
    setAttempted(true)
    if (!patientId) return setErrorMsg("Selecciona un paciente.")
    if (!specialty) return setErrorMsg("Selecciona una especialidad médica.")
    if (scheduleError) return setErrorMsg(scheduleError)
    if (customReminderMissing) return setErrorMsg("Indica la fecha y hora de la anticipación personalizada.")
    setErrorMsg("")
    try {
      await createAppointment.mutateAsync({
        patientId,
        healthCenterId: healthCenterId || undefined,
        specialty,
        appointmentDate: appointmentDate || undefined,
        appointmentTime: appointmentTime || undefined,
        nextAppointmentDate: nextAppointmentDate || undefined,
        hasReferralSheet: hasReferralSheet === "YES",
        referredTo: hasReferralSheet === "YES" ? referredTo.trim() || undefined : undefined,
        difficulties: difficulties.trim() || undefined,
        isFirstConsultation: isFirstConsultation === "YES",
        attendedViaSepa: sepaValueOf(attendedViaSepa),
        referredViaSepa: sepaValueOf(referredViaSepa),
        reminderLead,
        reminderChannel,
        reminderAt: reminderLead === "CUSTOM" ? localDateTimeToIso(reminderAt) : undefined,
      })
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo agendar la cita médica.")
    }
  }

  return (
    <Modal
      open
      onClose={() => !pending && onClose()}
      icon={CalendarPlus}
      title="Agendar cita médica"
      description="Cita de 30 minutos para un paciente en su establecimiento de salud"
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button variant="dark" disabled={pending} onClick={() => void submit()}>
            {pending ? "Guardando…" : "Agendar cita"}
          </Button>
        </>
      }
    >
      {errorMsg && <InlineAlert>{errorMsg}</InlineAlert>}

      <Panel title="Paciente y atención">
        <div className="space-y-3">
          <Field label="Paciente *">
            {(id) => (
              <SearchSelect
                id={id}
                value={patientId}
                onChange={setPatientId}
                options={patientOptions}
                placeholder="Elegir paciente"
                searchPlaceholder="Buscar por nombre o DNI"
                emptyMessage="Nadie coincide"
                loading={patients.isLoading}
              />
            )}
          </Field>
          <Field label="Especialidad médica *">
            {(id) => (
              <CatalogPicker
                id={id}
                value={specialty}
                onChange={setSpecialty}
                options={specialtyOptions.options}
                searchable
                placeholder="Elegir especialidad"
                addLabel="Agregar especialidad al catálogo"
                onAdd={source.canAdd("medical_specialty") ? () => source.requestAdd("medical_specialty", setSpecialty) : undefined}
                loading={specialtyOptions.loading}
              />
            )}
          </Field>
          <Field label="Establecimiento de salud">
            {(id) => (
              <CatalogPicker
                id={id}
                value={healthCenterId}
                onChange={setHealthCenterId}
                options={hospitalOptions.options}
                searchable
                placeholder="Buscar hospital o clínica"
                addLabel="Agregar establecimiento de salud"
                onAdd={source.canAdd("health_center") ? () => source.requestAdd("health_center", setHealthCenterId) : undefined}
                onQueryChange={setHospitalQuery}
                loading={hospitalOptions.loading}
              />
            )}
          </Field>
          <Field label="Primera consulta oncológica">
            {() => <ChoiceGroup label="Primera consulta oncológica" value={isFirstConsultation} options={YES_NO} onChange={setIsFirstConsultation} />}
          </Field>
        </div>
      </Panel>

      <Panel title="Fecha y recordatorio">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Fecha de la cita *" error={showScheduleError && scheduleIssue?.field === "date" ? scheduleIssue.message : undefined}>
              {(id) => <TextInput id={id} type="date" min={today} value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} />}
            </Field>
            <Field label="Hora de la cita *" error={showScheduleError && scheduleIssue?.field === "time" ? scheduleIssue.message : undefined}>
              {(id) => <SelectField id={id} value={appointmentTime || null} onChange={setAppointmentTime} options={TIME_OPTIONS} placeholder="Elegir hora" />}
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Anticipación">
              {(id) => <SelectField id={id} value={reminderLead} onChange={setReminderLead} options={REMINDER_LEADS} />}
            </Field>
            <Field label="Canal">
              {() => <ChoiceGroup label="Canal del recordatorio" value={reminderChannel} options={REMINDER_CHANNELS} onChange={setReminderChannel} />}
            </Field>
            {reminderLead === "CUSTOM" && (
              <Field
                label="Fecha y hora del recordatorio *"
                className="sm:col-span-2"
                error={attempted && customReminderMissing ? "Indica la fecha y hora del recordatorio." : undefined}
              >
                {(id) => (
                  <TextInput
                    id={id}
                    type="datetime-local"
                    min={toLocalDateTimeInput()}
                    value={reminderAt}
                    onChange={(e) => setReminderAt(e.target.value)}
                  />
                )}
              </Field>
            )}
          </div>
        </div>
      </Panel>

      <Panel title="Seguimiento">
        <div className="space-y-3">
          <Field label="Próxima cita de control (opcional)">
            {(id) => <TextInput id={id} type="date" min={today} value={nextAppointmentDate} onChange={(e) => setNextAppointmentDate(e.target.value)} />}
          </Field>
          <Field label="Cuenta con hoja de referencia médica">
            {() => <ChoiceGroup label="Hoja de referencia" value={hasReferralSheet} options={YES_NO} onChange={setHasReferralSheet} />}
          </Field>
          {hasReferralSheet === "YES" && (
            <Field label="Referido a (hospital o servicio)">
              {(id) => <TextInput id={id} value={referredTo} onChange={(e) => setReferredTo(e.target.value)} placeholder="Ej. INEN - Radioterapia" />}
            </Field>
          )}
          <Field label="¿Asistió a la consulta de atención primaria a partir del soporte de SEPA?">
            {() => <ChoiceGroup label="Asistió por SEPA" value={attendedViaSepa} options={SEPA_OPTIONS} onChange={setAttendedViaSepa} />}
          </Field>
          <Field label="¿Logró ser referido a mayor complejidad a partir del soporte de SEPA?">
            {() => <ChoiceGroup label="Referido por SEPA" value={referredViaSepa} options={SEPA_OPTIONS} onChange={setReferredViaSepa} />}
          </Field>
          <Field label="Dificultades u observaciones">
            {(id) => (
              <TextArea id={id} rows={2} value={difficulties} onChange={(e) => setDifficulties(e.target.value)} placeholder="Ej. Requiere transporte de apoyo" />
            )}
          </Field>
        </div>
      </Panel>
    </Modal>
  )
}
