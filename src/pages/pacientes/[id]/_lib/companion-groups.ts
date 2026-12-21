import type { CompanionPatient } from "@/api/patients"

export function isPrimaryContactLink(link: CompanionPatient) {
  return link.contactRole === "PRIMARY" || link.isPrimaryContact
}

export function hasPrimaryContact(companions: CompanionPatient[]) {
  return companions.some(
    (link) => link.contactRole === "PRIMARY" || link.isPrimaryContact,
  )
}
