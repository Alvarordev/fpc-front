/** Un paciente fallecido no vuelve al programa: no se le puede reenrolar (ticket 31). */
export function isDeceased(patient: { deactivationReason?: string | null; deceasedAt?: string | null }) {
  return patient.deactivationReason === "DECEASED" || Boolean(patient.deceasedAt)
}
