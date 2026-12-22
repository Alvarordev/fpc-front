import { useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  hasEnrollmentDraftData,
  useEnrollmentStore,
  type EnrollmentMode,
} from "../_store/enrollment-store"
import { DiscardDraftDialog } from "./discard-draft"

export function resumePath(mode: EnrollmentMode) {
  return mode === "HISTORICAL" ? "/carga-historica/nuevo" : "/enrolamiento"
}

export function useDiscardDraftGuard() {
  const navigate = useNavigate()
  const [pending, setPending] = useState<(() => void) | null>(null)

  function guard(proceed: () => void) {
    if (hasEnrollmentDraftData(useEnrollmentStore.getState())) {
      setPending(() => proceed)
      return
    }
    proceed()
  }

  const dialog = pending ? (
    <DiscardDraftDialog
      onClose={() => setPending(null)}
      onContinue={() => {
        setPending(null)
        navigate(resumePath(useEnrollmentStore.getState().enrollmentMode))
      }}
      onDiscard={() => {
        const proceed = pending
        setPending(null)
        proceed()
      }}
    />
  ) : null

  return { guard, dialog }
}

