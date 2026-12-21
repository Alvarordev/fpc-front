import type { EnrollmentContactSource } from "@/types"
import type { CompanionDraft, EnrollmentDraft } from "../_store/enrollment-store"


const PATIENT = "PATIENT"
export const CALLER = "CALLER"
export const NEW_PERSON = "NEW"
const PERSON = "person:"

export const personValue = (index: number) => `${PERSON}${index}`
const personIndex = (value: string | null | undefined) =>
  value?.startsWith(PERSON) ? Number(value.slice(PERSON.length)) : null

function personReady(person: CompanionDraft) {
  return Boolean(person.fullName.trim() && person.primaryPhone.trim() && person.relationship?.trim())
}

export function primaryValue(draft: EnrollmentDraft, minor: boolean, callerReady: boolean): string | null {
  const source = draft.primaryContactSource ?? (minor && callerReady ? CALLER : undefined)
  if (source === PATIENT || source === CALLER) return source
  const index = draft.contactPeople.findIndex((person) => person.isPrimaryContact)
  return index >= 0 ? personValue(index) : null
}

export function primaryOptions(draft: EnrollmentDraft, minor: boolean, callerReady: boolean) {
  return [
    ...(minor ? [] : [{ value: PATIENT, label: "El paciente" }]),
    ...(callerReady ? [{ value: CALLER, label: `${draft.companion.fullName.trim()} (quien llama)` }] : []),
    ...draft.contactPeople.map((person, index) => ({ value: personValue(index), label: person.fullName.trim() || `Acompañante ${index + 1}` })),
    { value: NEW_PERSON, label: "Otra persona" },
  ]
}

export function choosePrimary(draft: EnrollmentDraft, value: string | null): Partial<EnrollmentDraft> {
  const index = personIndex(value)
  return {
    primaryContactSource: (index !== null ? NEW_PERSON : value || undefined) as EnrollmentContactSource | undefined,
    companion: value === CALLER ? { ...draft.companion, isSecondaryContact: false } : draft.companion,
    contactPeople: draft.contactPeople.map((person, i) => ({
      ...person,
      isPrimaryContact: i === index,
      isSecondaryContact: i === index ? false : person.isSecondaryContact,
    })),
  }
}

export function secondaryCandidates(draft: EnrollmentDraft, callerReady: boolean) {
  return [
    ...(callerReady && draft.primaryContactSource !== CALLER
      ? [{ key: CALLER, person: draft.companion, caller: true }]
      : []),
    ...draft.contactPeople
      .map((person, index) => ({ key: personValue(index), person, caller: false }))
      .filter((item) => !item.person.isPrimaryContact),
  ]
}

function secondaryCount(draft: EnrollmentDraft, callerReady: boolean) {
  return secondaryCandidates(draft, callerReady).filter((item) => item.person.isSecondaryContact).length
}

export function toggleSecondary(draft: EnrollmentDraft, key: string, on: boolean): Partial<EnrollmentDraft> {
  if (key === CALLER) return { companion: { ...draft.companion, isSecondaryContact: on } }
  const index = personIndex(key)
  return { contactPeople: draft.contactPeople.map((person, i) => (i === index ? { ...person, isSecondaryContact: on } : person)) }
}

export function toggleCaregiver(draft: EnrollmentDraft, key: string, on: boolean): Partial<EnrollmentDraft> {
  const index = personIndex(key)
  return {
    companion: { ...draft.companion, isCaregiver: key === CALLER ? on : on ? false : draft.companion.isCaregiver },
    contactPeople: draft.contactPeople.map((person, i) => ({ ...person, isCaregiver: i === index ? on : on ? false : person.isCaregiver })),
  }
}

export function contactsError(draft: EnrollmentDraft, minor: boolean, callerReady: boolean, patientPhone: string): string | null {
  const primary = primaryValue(draft, minor, callerReady)
  if (!primary) return "Elige el contacto principal"
  if (primary === PATIENT && minor) return "Un paciente menor debe tener un acompañante como contacto principal"
  if (primary === PATIENT && !patientPhone.trim()) return "Completa el teléfono principal del paciente"
  if (primary === CALLER && !callerReady) return "Completa primero los datos de quien llama"
  const incomplete = draft.contactPeople.find((person) => !personReady(person))
  if (incomplete) return `Completa nombre, parentesco y teléfono de ${incomplete.fullName.trim() || "un acompañante"}`
  if (draft.secondaryContactEnabled && secondaryCount(draft, callerReady) === 0) {
    return secondaryCandidates(draft, callerReady).length
      ? "Marca al menos un acompañante como contacto secundario"
      : "Agrega un acompañante para tenerlo como contacto secundario"
  }
  return null
}

type ContactPayload = { role: "PRIMARY" | "SECONDARY"; source: EnrollmentContactSource; person?: CompanionDraft }

export function enrollmentContacts(draft: EnrollmentDraft, primarySource: EnrollmentContactSource, callerReady: boolean) {
  const contacts: ContactPayload[] = []
  const primaryPerson = draft.contactPeople.find((person) => person.isPrimaryContact)
  if (primarySource === NEW_PERSON && !primaryPerson) throw new Error("Elige el contacto principal")
  contacts.push({ role: "PRIMARY", source: primarySource, ...(primarySource === NEW_PERSON ? { person: primaryPerson } : {}) })
  const secondaries = draft.secondaryContactEnabled ? secondaryCandidates(draft, callerReady).filter((item) => item.person.isSecondaryContact) : []
  for (const item of secondaries) {
    contacts.push(item.caller ? { role: "SECONDARY", source: CALLER } : { role: "SECONDARY", source: NEW_PERSON, person: item.person })
  }
  const linked = new Set(contacts.map((contact) => contact.person).filter(Boolean))
  const unlinkedPeople = draft.contactPeople.filter((person) => !linked.has(person))
  return { contacts, unlinkedPeople, callerIsContact: contacts.some((contact) => contact.source === CALLER) }
}

export function unlinkedPeople(draft: EnrollmentDraft) {
  return draft.contactPeople.filter((person) => !person.isPrimaryContact && !(draft.secondaryContactEnabled && person.isSecondaryContact))
}
