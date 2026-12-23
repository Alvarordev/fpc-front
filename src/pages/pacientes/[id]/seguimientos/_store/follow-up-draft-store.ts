import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { CreateFollowUpAttemptInput } from "@/api/follow-ups"
import type { CreatePsychooncologyAppointmentInput } from "@/api/psychooncology-appointments"
import type { ScheduleFollowUpFormValues } from "../../_components/schedule-follow-up-schema"
import type { ClinicalDrafts, NonOncologicalFollowUpDraft } from "../_components/clinical-drafts"
import type { NewPatientIncident, PatientIncidentComment } from "@/api/patient-incidents"
import type { ReminderKind } from "@/api/reminders"

interface CreateAlertFormValues {
  healthCenterId: string
  title: string
  description: string
  severity: "HIGH" | "MEDIUM" | "LOW"
  category: string
  patientContext?: string
}

interface ReminderDraft {
  kind: ReminderKind
  description: string
  dueAt: string
  medicalAppointment?: {
    specialty: string
    healthCenterId?: string
    isFirstConsultation?: boolean
  }
}

interface ContactDraft {
  channel: CreateFollowUpAttemptInput["channel"]
  notes?: string
}

export function followUpNotesKey(
  userId: string | undefined,
  followUpId: string,
) {
  return `${userId ?? "anonymous"}:${followUpId}`
}

interface FollowUpDraftState {
  followUpId: string | null
  notesDrafts: Record<string, string>
  clinical: ClinicalDrafts
  nonOncologicalBaseline: NonOncologicalFollowUpDraft | null
  psico: CreatePsychooncologyAppointmentInput | null
  psicoSummary: string | null
  alert: CreateAlertFormValues | null
  patientIncident: NewPatientIncident | null
  patientIncidentComment: PatientIncidentComment | null
  nextFollowUp: ScheduleFollowUpFormValues | null
  reminders: ReminderDraft[]
  contact: ContactDraft | null
  interlocutorId: string | null

  ensureFollowUp: (followUpId: string) => void
  setNotes: (key: string, value: string) => void
  clearNotes: (key: string) => void
  updateClinical: (updater: (prev: ClinicalDrafts) => ClinicalDrafts) => void
  preloadNonOncological: (followUpId: string, record: NonOncologicalFollowUpDraft) => void
  setPsico: (value: CreatePsychooncologyAppointmentInput, summary?: string) => void
  clearPsico: () => void
  setAlert: (value: CreateAlertFormValues) => void
  clearAlert: () => void
  setPatientIncident: (value: NewPatientIncident | null) => void
  setPatientIncidentComment: (value: PatientIncidentComment | null) => void
  setNextFollowUp: (value: ScheduleFollowUpFormValues) => void
  clearNextFollowUp: () => void
  addReminder: (reminder: ReminderDraft) => void
  removeReminder: (index: number) => void
  setContact: (value: ContactDraft | null) => void
  setInterlocutor: (value: string) => void
  reset: (notesKey?: string) => void
}

const EMPTY_DRAFT = {
  clinical: {} as ClinicalDrafts,
  nonOncologicalBaseline: null as NonOncologicalFollowUpDraft | null,
  psico: null,
  psicoSummary: null as string | null,
  alert: null,
  patientIncident: null,
  patientIncidentComment: null,
  nextFollowUp: null,
  reminders: [] as ReminderDraft[],
  contact: null as ContactDraft | null,
  interlocutorId: null as string | null,
}

export const useFollowUpDraftStore = create<FollowUpDraftState>()(
  persist(
    (set, get) => ({
      followUpId: null,
      notesDrafts: {},
      ...EMPTY_DRAFT,

      ensureFollowUp: (followUpId) => {
        if (get().followUpId !== followUpId) {
          set({ followUpId, ...EMPTY_DRAFT })
        }
      },

      setNotes: (key, value) =>
        set((state) => ({
          notesDrafts: { ...state.notesDrafts, [key]: value },
        })),
      clearNotes: (key) =>
        set((state) => {
          const notesDrafts = { ...state.notesDrafts }
          delete notesDrafts[key]
          return { notesDrafts }
        }),

      updateClinical: (updater) =>
        set((s) => ({ clinical: updater(s.clinical) })),

      preloadNonOncological: (followUpId, record) =>
        set((s) => {
          if (s.followUpId !== followUpId || s.clinical.nonOncologicalFollowUp?.id === record.id) return s
          return { clinical: { ...s.clinical, nonOncologicalFollowUp: record }, nonOncologicalBaseline: record }
        }),

      setPsico: (value, summary) => set({ psico: value, psicoSummary: summary ?? null }),
      clearPsico: () => set({ psico: null, psicoSummary: null }),

      setAlert: (value) => set({ alert: value }),
      clearAlert: () => set({ alert: null }),
      setPatientIncident: (value) => set({ patientIncident: value }),
      setPatientIncidentComment: (value) => set({ patientIncidentComment: value }),

      setNextFollowUp: (value) => set({ nextFollowUp: value }),
      clearNextFollowUp: () => set({ nextFollowUp: null }),

      addReminder: (reminder) =>
        set((s) => ({ reminders: [...s.reminders, reminder] })),
      removeReminder: (index) =>
        set((s) => ({ reminders: s.reminders.filter((_, i) => i !== index) })),

      setContact: (value) => set({ contact: value }),
      setInterlocutor: (value) => set({ interlocutorId: value }),

      reset: (notesKey) =>
        set((state) => {
          if (!notesKey) {
            return { followUpId: null, notesDrafts: {}, ...EMPTY_DRAFT }
          }
          const notesDrafts = { ...state.notesDrafts }
          delete notesDrafts[notesKey]
          return { followUpId: null, notesDrafts, ...EMPTY_DRAFT }
        }),
    }),
    {
      name: "fpc-follow-up-notes",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ notesDrafts: state.notesDrafts }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        notesDrafts:
          (persistedState as Partial<FollowUpDraftState> | undefined)
            ?.notesDrafts ?? currentState.notesDrafts,
      }),
    },
  ),
)
