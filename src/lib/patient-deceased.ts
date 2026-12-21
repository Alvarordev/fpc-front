export function isDeceased(patient: { deactivationReason?: string | null; deceasedAt?: string | null }) {
  return patient.deactivationReason === "DECEASED" || Boolean(patient.deceasedAt)
}
