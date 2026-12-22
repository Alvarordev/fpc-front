import { useEffect, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { TriangleAlert } from "lucide-react"
import { Button } from "@/components/ds/button"
import { Modal } from "@/components/ds/modal"
import {
  describeEnrollmentDraft,
  hasEnrollmentDraftData,
  useEnrollmentStore,
  type EnrollmentMode,
} from "../_store/enrollment-store"
import { resumePath } from "./use-discard-draft-guard"

export function DiscardDraftDialog({
  onDiscard,
  onContinue,
  onClose,
}: {
  onDiscard: () => void
  onContinue: () => void
  onClose: () => void
}) {
  const label = useEnrollmentStore((state) => describeEnrollmentDraft(state.draft))
  const mode = useEnrollmentStore((state) => state.enrollmentMode)
  return (
    <Modal
      open
      onClose={onClose}
      icon={TriangleAlert}
      title="Enrolamiento sin terminar"
      description={`Tienes un enrolamiento ${mode === "HISTORICAL" ? "histórico " : ""}sin terminar${label ? ` de ${label}` : ""}. ¿Descartarlo y empezar uno nuevo?`}
      footer={
        <>
          <Button onClick={onContinue}>Continuar el existente</Button>
          <Button variant="brand" onClick={onDiscard}>
            Descartar y empezar uno nuevo
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-zinc-600">
        Si lo descartas se pierden los datos que ya cargaste en ese borrador.
      </p>
    </Modal>
  )
}

export function EnrollmentModeGate({
  mode,
  children,
}: {
  mode: EnrollmentMode
  children: ReactNode
}) {
  const navigate = useNavigate()
  const setEnrollmentMode = useEnrollmentStore((state) => state.setEnrollmentMode)
  const conflict = useEnrollmentStore(
    (state) => state.enrollmentMode !== mode && hasEnrollmentDraftData(state),
  )

  useEffect(() => {
    if (!conflict) setEnrollmentMode(mode)
  }, [conflict, mode, setEnrollmentMode])

  if (!conflict) return <>{children}</>

  const goToExisting = () =>
    navigate(resumePath(useEnrollmentStore.getState().enrollmentMode), { replace: true })

  return (
    <DiscardDraftDialog
      onClose={goToExisting}
      onContinue={goToExisting}
      onDiscard={() => setEnrollmentMode(mode)}
    />
  )
}
