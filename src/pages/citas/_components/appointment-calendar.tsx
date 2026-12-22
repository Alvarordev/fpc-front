import { useState } from "react"
import { Bell, BellRing, Building2, CalendarDays, ChevronLeft, ChevronRight, Clock, FileCheck, Pencil, Stethoscope, User } from "lucide-react"
import type { MedicalAppointment } from "@/api/medical-appointments"
import { Chip } from "@/components/ds/badge"
import { Button, IconButton } from "@/components/ds/button"
import { InsetRow } from "@/components/ds/data"
import { InlineAlert } from "@/components/ds/inline-alert"
import { Modal } from "@/components/ds/modal"
import { Panel } from "@/components/ds/card"
import { CatalogValue } from "@/components/catalog-select"
import { Skeleton } from "@/components/ui/skeleton"
import { useCatalog } from "@/hooks/use-catalog"
import { formatAppointmentTimeRange } from "@/lib/calendar-helpers"
import { dateKeyOf, toLocalDateKey } from "@/lib/local-date"
import { cn } from "@/lib/utils"
import { formatDate } from "@/pages/pacientes/[id]/_lib/ficha-format"
import { specialtyLabel } from "../_lib/appointment-format"

interface AppointmentCalendarProps {
  appointments: MedicalAppointment[]
  isLoading?: boolean
  onEditAppointment?: (appt: MedicalAppointment) => void
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]

const REMINDER_WEBHOOK = "https://jaffjos-n8n.3ezxho.easypanel.host/webhook/recordatorio"

interface ReminderModalProps {
  appt: MedicalAppointment
  onClose: () => void
  onEdit?: (appt: MedicalAppointment) => void
}

function ReminderModal({ appt, onClose, onEdit }: ReminderModalProps) {
  const { data: specialtyItems = [] } = useCatalog("medical_specialty")
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle")

  const handleSendReminder = async () => {
    setSending(true)
    setStatus("idle")

    const payload = {
      evento: "recordatorio_cita",
      paciente: {
        nombre: appt.patientFullName ?? "",
        dni: appt.patientDni ?? "",
      },
      cita: {
        id: appt.id,
        fecha: appt.appointmentDate ?? "",
        hora_inicio: appt.appointmentTime ?? "",
        hora_rango: formatAppointmentTimeRange(appt.appointmentTime) ?? "",
        especialidad: specialtyLabel(specialtyItems, appt.specialty),
        hospital: appt.healthCenterName ?? "",
        motivo: appt.difficulties ?? "",
        hoja_referencia: appt.hasReferralSheet ?? false,
      },
      enviado_en: new Date().toISOString(),
    }

    try {
      const res = await fetch(REMINDER_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      setStatus(res.ok ? "sent" : "error")
    } catch {
      setStatus("error")
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon={CalendarDays}
      title={appt.patientFullName || "Paciente sin nombre"}
      description={appt.patientDni ? `DNI ${appt.patientDni}` : "Sin DNI"}
      tags={appt.hasReferralSheet ? <Chip tone="green">Con hoja de referencia</Chip> : <Chip tone="amber">Hoja de referencia pendiente</Chip>}
      footer={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          {onEdit && (
            <Button
              variant="dark"
              icon={Pencil}
              onClick={() => {
                onClose()
                onEdit(appt)
              }}
            >
              Editar cita
            </Button>
          )}
        </>
      }
    >
      <Panel title="Cita">
        <div className="space-y-2">
          <InsetRow icon={Building2} label="Establecimiento" value={appt.healthCenterName || "No asignado"} />
          <InsetRow icon={Stethoscope} label="Especialidad" value={<CatalogValue kind="medical_specialty" code={appt.specialty} />} />
          <InsetRow icon={CalendarDays} label="Fecha" value={formatDate(appt.appointmentDate) ?? "Sin fecha"} />
          <InsetRow icon={Clock} label="Horario (30 min)" value={formatAppointmentTimeRange(appt.appointmentTime) || "Hora sin asignar"} />
          <InsetRow icon={FileCheck} label="Próxima cita de control" value={formatDate(appt.nextAppointmentDate) ?? "No programada"} />
        </div>
      </Panel>

      {appt.difficulties && (
        <InlineAlert tone="warning">
          <span className="font-medium">Dificultades u observaciones.</span> {appt.difficulties}
        </InlineAlert>
      )}

      <Panel title="Recordatorio">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-zinc-500">Envía el recordatorio de esta cita al paciente.</p>
          <Button
            variant="dark"
            icon={status === "sent" ? BellRing : Bell}
            disabled={sending || status === "sent"}
            onClick={handleSendReminder}
          >
            {sending ? "Enviando…" : status === "sent" ? "Enviado" : "Enviar recordatorio"}
          </Button>
        </div>
        {status === "error" && <p className="mt-2 text-xs text-red-700">No se pudo enviar el recordatorio. Inténtalo de nuevo.</p>}
      </Panel>
    </Modal>
  )
}

export function AppointmentCalendar({ appointments, isLoading, onEditAppointment }: AppointmentCalendarProps) {
  const { data: specialtyItems = [] } = useCatalog("medical_specialty")
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [selectedAppt, setSelectedAppt] = useState<MedicalAppointment | null>(null)

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1))
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1))
  const todayMonth = () => setCurrentDate(new Date())

  const firstDayIndex = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const appointmentsByDate = appointments.reduce<Record<string, MedicalAppointment[]>>((acc, appt) => {
    const dateStr = dateKeyOf(appt.appointmentDate)
    if (!dateStr) return acc
    if (!acc[dateStr]) acc[dateStr] = []
    acc[dateStr].push(appt)
    return acc
  }, {})

  const unscheduledCount = appointments.filter((appt) => !dateKeyOf(appt.appointmentDate)).length

  const daysArray: (number | null)[] = []
  for (let i = 0; i < firstDayIndex; i++) daysArray.push(null)
  for (let day = 1; day <= daysInMonth; day++) daysArray.push(day)

  const todayKey = toLocalDateKey()
  const dateKeyOfDay = (dayNum: number) => toLocalDateKey(new Date(year, month, dayNum))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-zinc-900">
          {MONTH_NAMES[month]} {year}
        </h2>

        <div className="flex items-center gap-2">
          {unscheduledCount > 0 && (
            <span className="text-[13px] text-zinc-500">
              {unscheduledCount} {unscheduledCount === 1 ? "cita por confirmar" : "citas por confirmar"} (ver tabla)
            </span>
          )}
          <Button onClick={todayMonth}>Hoy</Button>
          <div className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Mes anterior" onClick={prevMonth} />
            <IconButton icon={ChevronRight} label="Mes siguiente" onClick={nextMonth} />
          </div>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-[480px] w-full rounded-[20px] bg-zinc-100" />
      ) : (
        <div className="overflow-hidden rounded-[20px] border border-zinc-200 bg-white">
          <div className="grid grid-cols-7 border-b border-zinc-200 py-2.5 text-center text-[13px] font-medium text-zinc-500">
            {DAY_NAMES.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid auto-rows-fr grid-cols-7 divide-x divide-y divide-zinc-100 text-sm">
            {daysArray.map((dayNum, idx) => {
              if (dayNum === null) return <div key={`empty-${idx}`} className="min-h-[120px] bg-zinc-50/60" />

              const dayAppts = appointmentsByDate[dateKeyOfDay(dayNum)] ?? []
              const isCurrentDay = dateKeyOfDay(dayNum) === todayKey

              return (
                <div key={`day-${dayNum}`} className="flex min-h-[120px] flex-col p-1.5">
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full text-[13px] tabular-nums",
                        isCurrentDay ? "bg-red-700 font-semibold text-white" : "text-zinc-700",
                      )}
                    >
                      {dayNum}
                    </span>
                    {dayAppts.length > 0 && (
                      <span className="text-xs text-zinc-500 tabular-nums">
                        {dayAppts.length} {dayAppts.length === 1 ? "cita" : "citas"}
                      </span>
                    )}
                  </div>

                  <div className="max-h-[95px] flex-1 space-y-1 overflow-y-auto">
                    {dayAppts.map((appt) => {
                      const timeRange = formatAppointmentTimeRange(appt.appointmentTime)
                      return (
                        <div key={appt.id} className="group relative rounded-lg bg-sky-50 p-1.5 text-xs text-sky-900 transition-colors hover:bg-sky-100 motion-reduce:transition-none">
                          <button
                            type="button"
                            onClick={() => setSelectedAppt(appt)}
                            aria-label={`Ver cita de ${appt.patientFullName || "paciente"}`}
                            className="absolute inset-0 cursor-pointer rounded-lg"
                          />
                          <div className="flex items-center justify-between gap-1">
                            <span className="flex min-w-0 items-center gap-1 font-medium">
                              <User className="size-3 shrink-0" />
                              <span className="truncate">{appt.patientFullName || "Paciente sin nombre"}</span>
                            </span>
                            {onEditAppointment && (
                              <button
                                type="button"
                                onClick={() => onEditAppointment(appt)}
                                aria-label="Editar cita médica"
                                title="Editar cita médica"
                                className="relative z-10 shrink-0 cursor-pointer rounded p-0.5 text-sky-700 hover:bg-white"
                              >
                                <Pencil className="size-3" />
                              </button>
                            )}
                          </div>
                          {timeRange && (
                            <p className="mt-0.5 flex items-center gap-1 text-sky-700 tabular-nums">
                              <Clock className="size-3 shrink-0" />
                              {timeRange}
                            </p>
                          )}
                          {appt.specialty && (
                            <p className="mt-0.5 flex items-center gap-1 truncate text-sky-700">
                              <Stethoscope className="size-3 shrink-0" />
                              {specialtyLabel(specialtyItems, appt.specialty)}
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {selectedAppt && <ReminderModal appt={selectedAppt} onClose={() => setSelectedAppt(null)} onEdit={onEditAppointment} />}
    </div>
  )
}
