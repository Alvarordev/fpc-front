import { useState } from "react"
import { CalendarCog } from "lucide-react"
import type { MedicalAppointment, UpdateMedicalAppointmentInput } from "@/api/medical-appointments"
import { Button } from "@/components/ds/button"
import { Panel } from "@/components/ds/card"
import { CatalogPicker } from "@/components/ds/catalog-picker"
import { useCatalogSource } from "@/components/ds/catalog-source"
import { InlineAlert } from "@/components/ds/inline-alert"
import { Modal } from "@/components/ds/modal"
import { ChoiceGroup, Field, SelectField, TextArea, TextInput } from "@/components/ds/form"
import { CatalogValue } from "@/components/catalog-select"
import { useUpdateMedicalAppointment } from "../_hooks/use-medical-appointments"
import { SEPA_OPTIONS, sepaAnswerOf, sepaValueOf, type SepaAnswer } from "../_lib/appointment-format"
import { APPOINTMENT_TIME_SLOTS, clearableValue } from "../_lib/appointment-rules"

type YesNo = "YES" | "NO"

const YES_NO: { value: YesNo; label: string }[] = [
  { value: "YES", label: "Sí" },
  { value: "NO", label: "No" },
]

const TIME_OPTIONS = APPOINTMENT_TIME_SLOTS.map((time) => ({ value: time, label: `${time} h` }))

interface EditAppointmentDialogProps {
  appointment: MedicalAppointment | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditAppointmentDialog({ appointment, open, onOpenChange }: EditAppointmentDialogProps) {
  if (!open || !appointment) return null
  return <EditAppointmentForm appointment={appointment} onClose={() => onOpenChange(false)} />
}

function EditAppointmentForm({ appointment, onClose }: { appointment: MedicalAppointment; onClose: () => void }) {
  const source = useCatalogSource()
  const updateAppointment = useUpdateMedicalAppointment()

  const [healthCenterId, setHealthCenterId] = useState<string | null>(appointment.healthCenterId || null)
  const [hospitalQuery, setHospitalQuery] = useState("")
  const [appointmentDate, setAppointmentDate] = useState(appointment.appointmentDate ?? "")
  const [appointmentTime, setAppointmentTime] = useState(appointment.appointmentTime?.slice(0, 5) ?? "")
  const [nextAppointmentDate, setNextAppointmentDate] = useState(appointment.nextAppointmentDate ?? "")
  const [hasReferralSheet, setHasReferralSheet] = useState<YesNo>(appointment.hasReferralSheet ? "YES" : "NO")
  const [referredTo, setReferredTo] = useState(appointment.referredTo ?? "")
  const [difficulties, setDifficulties] = useState(appointment.difficulties ?? "")
  const [isFirstConsultation, setIsFirstConsultation] = useState<YesNo>(appointment.isFirstConsultation ? "YES" : "NO")
  const [attendedViaSepa, setAttendedViaSepa] = useState<SepaAnswer>(sepaAnswerOf(appointment.attendedViaSepa))
  const [referredViaSepa, setReferredViaSepa] = useState<SepaAnswer>(sepaAnswerOf(appointment.referredViaSepa))
  const [changeReason, setChangeReason] = useState("")
  const [errorMsg, setErrorMsg] = useState("")

  const hospitalOptions = source.useOptions("health_center", hospitalQuery, healthCenterId)
  const timeOptions = TIME_OPTIONS.some((option) => option.value === appointmentTime) || !appointmentTime
    ? TIME_OPTIONS
    : [{ value: appointmentTime, label: `${appointmentTime} h` }, ...TIME_OPTIONS]
  const pending = updateAppointment.isPending
  const reasonMissing = !changeReason.trim()

  function submit() {
    if (reasonMissing) {
      setErrorMsg("Indica el motivo del cambio.")
      return
    }
    const payload: UpdateMedicalAppointmentInput = {
      healthCenterId: healthCenterId || undefined,
      appointmentDate: appointmentDate || undefined,
      appointmentTime: appointmentTime || undefined,
      nextAppointmentDate: clearableValue(appointment.nextAppointmentDate, nextAppointmentDate),
      hasReferralSheet: hasReferralSheet === "YES",
      referredTo: clearableValue(appointment.referredTo, referredTo),
      difficulties: clearableValue(appointment.difficulties, difficulties),
      isFirstConsultation: isFirstConsultation === "YES",
      attendedViaSepa: sepaValueOf(attendedViaSepa),
      referredViaSepa: sepaValueOf(referredViaSepa),
      changeReason: changeReason.trim(),
    }
    setErrorMsg("")
    updateAppointment.mutate(
      { id: appointment.id, data: payload },
      {
        onSuccess: onClose,
        onError: (err) => setErrorMsg(err instanceof Error ? err.message : "No se pudo actualizar la cita médica."),
      },
    )
  }

  return (
    <Modal
      open
      onClose={() => !pending && onClose()}
      icon={CalendarCog}
      title="Editar cita médica"
      description={`${appointment.patientFullName || "Paciente"} · ${appointment.patientDni ? `DNI ${appointment.patientDni}` : "Sin DNI"}`}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button variant="dark" disabled={pending} onClick={submit}>
            {pending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </>
      }
    >
      {errorMsg && <InlineAlert>{errorMsg}</InlineAlert>}

      <Panel title="Atención">
        <div className="space-y-3">
          <Field label="Especialidad médica" hint="No se puede cambiar. Agenda una nueva cita si el paciente necesita otra.">
            {() => (
              <p className="flex h-9 items-center rounded-[10px] bg-zinc-50 px-3 text-sm text-zinc-600 ring-1 ring-zinc-200">
                <CatalogValue kind="medical_specialty" code={appointment.specialty} />
              </p>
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

      <Panel title="Fecha">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Fecha de la cita">
              {(id) => <TextInput id={id} type="date" value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} />}
            </Field>
            <Field label="Hora de la cita">
              {(id) => <SelectField id={id} value={appointmentTime || null} onChange={setAppointmentTime} options={timeOptions} placeholder="Elegir hora" />}
            </Field>
          </div>
          <Field label="Próxima cita de control (opcional)">
            {(id) => <TextInput id={id} type="date" value={nextAppointmentDate} onChange={(e) => setNextAppointmentDate(e.target.value)} />}
          </Field>
        </div>
      </Panel>

      <Panel title="Seguimiento">
        <div className="space-y-3">
          <Field label="Cuenta con hoja de referencia oficial">
            {() => <ChoiceGroup label="Hoja de referencia" value={hasReferralSheet} options={YES_NO} onChange={setHasReferralSheet} />}
          </Field>
          {hasReferralSheet === "YES" && (
            <Field label="Referido a (hospital o servicio)">
              {(id) => <TextInput id={id} value={referredTo} onChange={(e) => setReferredTo(e.target.value)} placeholder="Ej. INEN, Hospital Neoplásicas" />}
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
              <TextArea id={id} rows={2} value={difficulties} onChange={(e) => setDifficulties(e.target.value)} placeholder="Ej. Requiere silla de ruedas o traslado" />
            )}
          </Field>
        </div>
      </Panel>

      <Panel>
        <Field label="Motivo del cambio *" error={errorMsg === "Indica el motivo del cambio." ? errorMsg : undefined}>
          {(id) => <TextInput id={id} value={changeReason} onChange={(e) => setChangeReason(e.target.value)} placeholder="Ej. Reprogramación solicitada por el paciente" />}
        </Field>
      </Panel>
    </Modal>
  )
}
