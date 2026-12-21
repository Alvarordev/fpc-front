import { toLocalDateKey } from "@/lib/local-date"
export type ScheduleFollowUpFormValues = {
  type: "CALL" | "WHATSAPP" | "VIDEO_CALL" | "EMAIL" | "IN_PERSON" | "FACEBOOK"
  purpose:
    | "FIRST_CONTACT"
    | "ENROLLMENT"
    | "FOLLOW_UP"
    | "PSYCHOONCOLOGY_REFERRAL"
    | "REENROLLMENT"
    | "OTHER"
  date: string
  time: string
  notes?: string
  agentId?: string
}

export function getLocalDateValue() {
  return toLocalDateKey()
}
