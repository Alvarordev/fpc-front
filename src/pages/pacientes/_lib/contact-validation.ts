const PHONE_CHARACTERS = /^[\d\s+\-()]+$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const PHONE_MIN_DIGITS = 6
export const PHONE_MAX_DIGITS = 15

export function isValidPhone(value: string | null | undefined): boolean {
  const phone = value?.trim() ?? ""
  if (!PHONE_CHARACTERS.test(phone)) return false
  const digits = phone.replace(/\D/g, "").length
  return digits >= PHONE_MIN_DIGITS && digits <= PHONE_MAX_DIGITS
}

export function phoneError(value: string | null | undefined, label: string): string | null {
  if (!value?.trim()) return null
  return isValidPhone(value) ? null : `${label} no es válido. Usa entre ${PHONE_MIN_DIGITS} y ${PHONE_MAX_DIGITS} dígitos; se aceptan espacios, +, - y paréntesis`
}

export function isValidEmail(value: string | null | undefined): boolean {
  return EMAIL.test(value?.trim() ?? "")
}

export function emailError(value: string | null | undefined): string | null {
  if (!value?.trim()) return null
  return isValidEmail(value) ? null : "El correo no es válido. Revisa que tenga @ y dominio."
}
