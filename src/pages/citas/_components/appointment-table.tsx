import { useMemo, useState } from "react"
import { Check, Copy, Pencil } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"
import type { MedicalAppointment } from "@/api/medical-appointments"
import { Chip, MetaTag } from "@/components/ds/badge"
import { IconButton } from "@/components/ds/button"
import { DataTable } from "@/components/ds/data-table"
import { TextInput } from "@/components/ds/form"
import { formatAppointmentTimeRange } from "@/lib/calendar-helpers"
import { compareDateValues } from "@/lib/local-date"
import { useCatalog } from "@/hooks/use-catalog"
import { formatDate } from "@/pages/pacientes/[id]/_lib/ficha-format"
import { specialtyLabel } from "../_lib/appointment-format"

interface AppointmentTableProps {
  appointments: MedicalAppointment[]
  isLoading?: boolean
  onEditAppointment?: (appt: MedicalAppointment) => void
  onCreateAppointment?: () => void
}

export function AppointmentTable({ appointments, isLoading, onEditAppointment, onCreateAppointment }: AppointmentTableProps) {
  const { data: specialtyItems = [] } = useCatalog("medical_specialty")
  const [searchTerm, setSearchTerm] = useState("")
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const term = searchTerm.toLowerCase().trim()
  const visible = appointments.filter((appt) => {
    if (!term) return true
    const specialtyText = specialtyLabel(specialtyItems, appt.specialty).toLowerCase()
    return (
      appt.patientFullName?.toLowerCase().includes(term) ||
      appt.patientDni?.toLowerCase().includes(term) ||
      appt.healthCenterName?.toLowerCase().includes(term) ||
      appt.specialty?.toLowerCase().includes(term) ||
      specialtyText.includes(term)
    )
  })

  const columns = useMemo<ColumnDef<MedicalAppointment, unknown>[]>(() => {
    function copyDetails(appt: MedicalAppointment) {
      const timeText = formatAppointmentTimeRange(appt.appointmentTime) || "Por confirmar"
      const text = `📋 *Recordatorio de Cita Médica - FPC*\n\n👤 *Paciente:* ${appt.patientFullName || "N/A"}\n🪪 *DNI:* ${appt.patientDni || "N/A"}\n🏥 *Hospital:* ${appt.healthCenterName || "N/A"}\n🩺 *Especialidad:* ${specialtyLabel(specialtyItems, appt.specialty)}\n📅 *Fecha:* ${formatDate(appt.appointmentDate) ?? "Por confirmar"}\n⏰ *Horario (30 min):* ${timeText}\n📄 *Hoja Referencia:* ${appt.hasReferralSheet ? "Sí cuenta" : "Pendiente"}`
      void navigator.clipboard.writeText(text)
      setCopiedId(appt.id)
      setTimeout(() => setCopiedId(null), 2000)
    }

    return [
      {
        id: "patient",
        header: "Paciente",
        accessorFn: (row) => row.patientFullName,
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium text-zinc-900">{row.original.patientFullName || "Paciente sin nombre"}</p>
            {row.original.patientDni && <p className="text-[13px] text-zinc-500 tabular-nums">DNI {row.original.patientDni}</p>}
          </div>
        ),
      },
      {
        id: "hospital",
        header: "Establecimiento",
        accessorFn: (row) => row.healthCenterName ?? "",
        enableSorting: true,
        cell: ({ row }) => <span className="text-zinc-800">{row.original.healthCenterName || "No asignado"}</span>,
      },
      {
        id: "specialty",
        header: "Especialidad",
        accessorFn: (row) => specialtyLabel(specialtyItems, row.specialty),
        enableSorting: true,
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-zinc-800">{specialtyLabel(specialtyItems, row.original.specialty)}</span>
            {row.original.isFirstConsultation && <Chip tone="violet">Primera consulta</Chip>}
          </div>
        ),
      },
      {
        id: "date",
        header: "Fecha y horario",
        accessorFn: (row) => row.appointmentDate ?? "",
        sortingFn: (a, b) => compareDateValues(a.original.appointmentDate, b.original.appointmentDate),
        enableSorting: true,
        cell: ({ row }) => {
          const timeRange = formatAppointmentTimeRange(row.original.appointmentTime)
          return (
            <div>
              <p className="font-medium text-zinc-900">{formatDate(row.original.appointmentDate) ?? "Por confirmar"}</p>
              <p className="text-[13px] text-zinc-500 tabular-nums">{timeRange ?? "Hora sin asignar"}</p>
            </div>
          )
        },
      },
      {
        id: "referral",
        header: "Hoja de referencia",
        cell: ({ row }) =>
          row.original.hasReferralSheet ? <Chip tone="green">Sí cuenta</Chip> : <Chip tone="amber">Pendiente</Chip>,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Acciones</span>,
        meta: { align: "right" },
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            {onEditAppointment && <IconButton icon={Pencil} label="Editar cita médica" onClick={() => onEditAppointment(row.original)} />}
            <IconButton
              icon={copiedId === row.original.id ? Check : Copy}
              label={copiedId === row.original.id ? "Copiado" : "Copiar detalles para WhatsApp"}
              onClick={() => copyDetails(row.original)}
            />
          </div>
        ),
      },
    ]
  }, [specialtyItems, copiedId, onEditAppointment])

  const empty = appointments.length === 0

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full max-w-sm">
          <TextInput
            type="search"
            aria-label="Buscar citas"
            placeholder="Buscar por paciente, DNI, hospital o especialidad"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {term && <MetaTag>{visible.length} resultados</MetaTag>}
      </div>
      <DataTable
        data={visible}
        columns={columns}
        isLoading={isLoading}
        emptyTitle={empty ? "Todavía no hay citas" : "Ninguna cita coincide"}
        emptyBody={empty ? "Agenda la primera cita médica de un paciente." : "Prueba con otro nombre, DNI, hospital o especialidad."}
        emptyAction={empty && onCreateAppointment ? "Agendar cita" : undefined}
        onEmptyAction={empty ? onCreateAppointment : undefined}
      />
    </div>
  )
}
