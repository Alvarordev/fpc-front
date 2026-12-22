import { CheckCircle2, PhoneOff, XCircle, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ds/button"
import { Panel } from "@/components/ds/card"
import { CheckList } from "@/components/ds/check-list"
import { Modal } from "@/components/ds/modal"


export type FollowUpStatusAction = "COMPLETED" | "NO_ANSWER" | "CANCELLED"
export type FollowUpStatusSource = "open" | "edit"

type ActionCopy = { title: string; description: string; confirm: string; icon: LucideIcon }

const OPEN_ACTIONS: Record<"COMPLETED" | "CANCELLED", ActionCopy> = {
  COMPLETED: { title: "Completar seguimiento", description: "Se guardará todo lo registrado en este contacto:", confirm: "Completar", icon: CheckCircle2 },
  CANCELLED: { title: "Cancelar seguimiento", description: "Se guarda la nota. Los cambios de la ficha y las acciones en borrador se descartan.", confirm: "Cancelar seguimiento", icon: XCircle },
}

const EDIT_ACTIONS: Record<FollowUpStatusAction, ActionCopy & { body: string }> = {
  COMPLETED: { title: "Corregir estado a completado", description: "Solo cambia el estado del seguimiento y su nota.", confirm: "Guardar corrección", icon: CheckCircle2, body: "No se modifica la ficha clínica ni se crean acciones nuevas. Queda registrada la fecha de cierre." },
  NO_ANSWER: { title: "Corregir estado a no contestó", description: "Solo cambia el estado del seguimiento y su nota.", confirm: "Guardar corrección", icon: PhoneOff, body: "No se modifica la ficha clínica ni los intentos ya registrados." },
  CANCELLED: { title: "Corregir estado a cancelado", description: "Solo cambia el estado del seguimiento y su nota.", confirm: "Guardar corrección", icon: XCircle, body: "No se modifica la ficha clínica ni lo que ya se guardó en este contacto." },
}

export function FollowUpStatusConfirmationDialog({
  action,
  source,
  pending,
  isPending,
  onClose,
  onConfirm,
}: {
  action: FollowUpStatusAction | null
  source: FollowUpStatusSource
  pending: string[]
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  if (!action) return null
  const editing = source === "edit"
  const a = editing ? EDIT_ACTIONS[action] : OPEN_ACTIONS[action as "COMPLETED" | "CANCELLED"]
  if (!a) return null
  const completing = action === "COMPLETED" && !editing
  return (
    <Modal
      open
      onClose={() => !isPending && onClose()}
      icon={a.icon}
      title={a.title}
      description={a.description}
      footer={
        <>
          <Button onClick={onClose} disabled={isPending}>
            Volver
          </Button>
          <Button variant={completing ? "brand" : "dark"} onClick={onConfirm} disabled={isPending}>
            {isPending ? "Guardando…" : a.confirm}
          </Button>
        </>
      }
    >
      <Panel>
        {editing ? (
          <p className="text-sm text-zinc-600">{EDIT_ACTIONS[action].body}</p>
        ) : completing ? (
          <CheckList items={pending} empty="Solo se guardará el intento de contacto." />
        ) : (
          <p className="text-sm text-zinc-600">
            {pending.length ? `Se descartarán ${pending.length} ${pending.length === 1 ? "elemento" : "elementos"} en borrador.` : "No hay borradores que descartar."}
          </p>
        )}
      </Panel>
    </Modal>
  )
}
