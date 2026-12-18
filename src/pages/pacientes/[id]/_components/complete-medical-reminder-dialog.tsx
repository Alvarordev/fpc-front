import { Stethoscope } from "lucide-react"
import type { CompleteReminderInput, Reminder } from "@/api/reminders"
import { FormModal } from "@/components/ds/form-modal"
import type { Group } from "@/components/ds/questions"
import { catalogLabel, useCatalog } from "@/hooks/use-catalog"
import { difficultiesText, otherBarrierMarked } from "./appointment-difficulties"

type AppointmentOutcomeStatus = "COMPLETED" | "NO_ANSWER" | "CANCELLED"

interface CompleteMedicalReminderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  reminder: Reminder | null
  isPending: boolean
  onConfirm: (input: CompleteReminderInput) => void
}

// Ticket #51: al completar la cita solo se registra qué pasó y las barreras de
// acceso. La referencia y la próxima cita no siempre se dan después de una
// cita, así que se dejaron de preguntar aquí.
const groups: Group[] = [
  {
    title: "Resultado",
    questions: [
      {
        id: "status",
        label: "¿Qué pasó con la cita?",
        type: "choice",
        required: true,
        wide: true,
        options: [
          { value: "COMPLETED", label: "Asistió" },
          { value: "NO_ANSWER", label: "No asistió" },
          { value: "CANCELLED", label: "Se canceló" },
        ],
      },
      { id: "difficulties", label: "Dificultades", type: "multi", catalog: "access_barrier", placeholder: "Barreras de acceso", wide: true },
      { id: "otherDifficulty", label: "¿Cuál otra dificultad?", type: "text", required: true, wide: true, showIf: otherBarrierMarked },
      { id: "changeReason", label: "Motivo del registro", type: "text", required: true, placeholder: "Ej: confirmado con el paciente", wide: true },
    ],
  },
]

export function CompleteMedicalReminderDialog({ open, onOpenChange, reminder, isPending, onConfirm }: CompleteMedicalReminderDialogProps) {
  const { data: specialties = [] } = useCatalog("medical_specialty")
  const { data: barriers = [] } = useCatalog("access_barrier")
  if (!open || !reminder) return null
  const specialty = reminder.medicalAppointment?.specialty
  return (
    <FormModal
      key={reminder.id}
      icon={Stethoscope}
      title="Completar cita médica"
      description={specialty ? `Resultado de la cita de ${catalogLabel(specialties, specialty).toLowerCase()}` : "Resultado de la cita médica"}
      groups={groups}
      submitLabel="Completar cita"
      pending={isPending}
      onClose={() => onOpenChange(false)}
      onSubmit={(v) => {
        onConfirm({
          medicalAppointment: {
            status: v.status as AppointmentOutcomeStatus,
            changeReason: v.changeReason!.trim(),
            difficulties: difficultiesText(v, barriers),
          },
        })
      }}
    />
  )
}
