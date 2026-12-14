import { useAuthStore } from "@/store/auth-store"
import { usePatient } from "./use-patient"

/**
 * Si el usuario puede hacer cambios en el paciente. Un agente solo edita los
 * pacientes que enroló (o le asignaron en la carga histórica); el backend lo
 * decide y lo devuelve en `canEdit`. Fundación y admin editan todos.
 */
export function useCanEditPatient(patientId: string) {
  const role = useAuthStore((state) => state.user?.role)
  const { data } = usePatient(patientId)
  const writesPatients = role === "ADMIN" || role === "FOUNDATION" || role === "AGENT"
  return writesPatients && data?.canEdit === true
}

/** Nombre del agente responsable, para explicar por qué no se puede editar. */
export function useResponsibleAgentName(patientId: string) {
  return usePatient(patientId).data?.responsibleAgent?.fullName ?? null
}
