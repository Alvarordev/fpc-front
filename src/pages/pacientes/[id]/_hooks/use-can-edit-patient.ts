import { useAuthStore } from "@/store/auth-store"
import { usePatient } from "./use-patient"

export function useCanEditPatient(patientId: string) {
  const role = useAuthStore((state) => state.user?.role)
  const { data } = usePatient(patientId)
  const writesPatients = role === "ADMIN" || role === "FOUNDATION" || role === "AGENT"
  return writesPatients && data?.canEdit === true
}
