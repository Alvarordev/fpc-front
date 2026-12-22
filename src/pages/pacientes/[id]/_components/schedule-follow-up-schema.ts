import { z } from "zod"

export const followUpTypes = ["CALL", "WHATSAPP", "VIDEO_CALL", "EMAIL", "IN_PERSON", "FACEBOOK"] as const
export const followUpPurposes = ["FIRST_CONTACT", "ENROLLMENT", "FOLLOW_UP", "PSYCHOONCOLOGY_REFERRAL", "REENROLLMENT", "OTHER"] as const

export type ScheduleFollowUpFormValues = {
  type: (typeof followUpTypes)[number]
  purpose: (typeof followUpPurposes)[number]
  date: string
  time: string
  notes?: string
  agentId?: string
}

const required = (message: string) => z.string({ error: message }).min(1, message)

export const scheduleFollowUpSchema = z
  .object({
    date: required("Elige la fecha"),
    time: required("Elige la hora"),
    type: z.enum(followUpTypes, { error: "Elige el canal y el motivo" }),
    purpose: z.enum(followUpPurposes, { error: "Elige el canal y el motivo" }),
    notes: z.string().nullish(),
    agentId: z.string().nullish(),
  })
  .superRefine((value, context) => {
    const at = new Date(`${value.date}T${value.time}:00`)
    if (Number.isNaN(at.valueOf()) || at <= new Date()) {
      context.addIssue({ code: "custom", path: ["date"], message: "La fecha y hora deben ser futuras" })
    }
  })

export function validateScheduleFollowUp(values: Record<string, string | null | undefined>): string | undefined {
  const normalized = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value ?? undefined]))
  const result = scheduleFollowUpSchema.safeParse(normalized)
  return result.success ? undefined : result.error.issues[0]?.message
}

