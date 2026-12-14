export const statuses: Record<string, string> = {
  RECEIVED: "Recibido",
  IN_CONTACT: "En contacto",
  NOT_ENROLLED: "No enrolado",
  ENROLLED: "Enrolado",
  CANCELLED: "Anulado",
  ALREADY_ENROLLED: "Ya enrolado",
}
export const outcomes: Record<string, string> = {
  CONTACTED: "Contacto efectivo",
  ORIENTATION: "Orientación",
  NO_ANSWER: "No contestó",
  DO_NOT_CALL: "No llamar",
  WRONG_NUMBER: "Número incorrecto",
  CALL_BACK: "Volver a llamar",
  REJECTED: "Rechazó el enrolamiento",
}
export const reasons: Record<string, string> = {
  DECLINED: "Rechazó el enrolamiento",
  UNREACHABLE: "No se logró contactar",
  INVALID_DATA: "Datos incorrectos",
  NOT_ELIGIBLE: "No cumple los criterios",
  ORIENTATION_ONLY: "Solo requería orientación",
  DO_NOT_CONTACT: "Solicitó no recibir llamadas",
  REFERRED_ELSEWHERE: "Derivado a otra institución",
  OTHER: "Otro",
}
export const channels: Record<string, string> = {
  CALL: "Llamada",
  WHATSAPP: "WhatsApp",
  VIDEO_CALL: "Videollamada",
  EMAIL: "Correo electrónico",
  IN_PERSON: "Presencial",
  FACEBOOK: "Facebook",
}
export const actions: Record<string, string> = {
  CREATE: "Nuevo ingreso",
  IMPORT: "Registro anterior",
  INTERACTION: "Registrar comunicación",
  ADD_CONTACT: "Agregar contacto",
  CONTACT: "Editar contacto",
  SCHEDULE: "Programar llamada",
  CLOSE: "Cerrar sin enrolar",
  CANCEL: "Anular derivación",
  REOPEN: "Reabrir gestión",
  ASSIGN: "Asignar agente",
  ENROLL: "Enrolamiento",
  REFERRAL: "Agregar ingreso",
}
export const limaNow = () =>
  new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 16)
export const stamp = (s: string) =>
  s ? new Date(s + ":00-05:00").toISOString() : undefined
export function display(s?: string | null) {
  if (!s) return "—"
  if (s.length === 10) return s.split("-").reverse().join("/")
  return new Date(s).toLocaleString("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Lima",
  })
}
