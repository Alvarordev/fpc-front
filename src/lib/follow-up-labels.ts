import type { FollowUp } from "@/api/follow-ups"

export const followUpTypeLabels: Record<FollowUp["type"], string> = {
  CALL: "Llamada",
  WHATSAPP: "WhatsApp",
  VIDEO_CALL: "Videollamada",
  EMAIL: "Correo electrónico",
  IN_PERSON: "Presencial",
  FACEBOOK: "Facebook",
}

export const followUpPurposeLabels: Record<FollowUp["purpose"], string> = {
  FIRST_CONTACT: "Primer contacto",
  ENROLLMENT: "Enrolamiento",
  FOLLOW_UP: "Seguimiento",
  PSYCHOONCOLOGY_REFERRAL: "Derivación a psicooncología",
  REENROLLMENT: "Reenrolamiento",
  OTHER: "Otro",
}

export const followUpStatusLabels: Record<FollowUp["status"], string> = {
  SCHEDULED: "Agendado",
  COMPLETED: "Completado",
  CANCELLED: "Cancelado",
  NO_ANSWER: "No contestó",
  OVERDUE: "Vencido",
}

export function formatFollowUpTitle(
  type: FollowUp["type"],
  purpose: FollowUp["purpose"],
) {
  const channel = followUpTypeLabels[type]
  const purposeLabel = followUpPurposeLabels[purpose]

  return purpose === "FOLLOW_UP"
    ? `${channel} de seguimiento`
    : `${channel} · ${purposeLabel}`
}
