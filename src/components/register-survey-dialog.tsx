import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ClipboardCheck, PencilLine } from "lucide-react"
import { toast } from "sonner"
import { surveysApi, type Survey, type SurveyChannel, type SurveyNavigationAnswer, type SurveyType } from "@/api/surveys"
import { FormModal } from "@/components/ds/form-modal"
import { is, type Group, type Values } from "@/components/ds/questions"
import {
  SURVEY_CHANNEL_ITEMS,
  SURVEY_NAVIGATION_ITEMS,
  SURVEY_NAVIGATION_QUESTION,
  SURVEY_RATING_ITEMS,
  SURVEY_TYPE_DESCRIPTIONS,
  SURVEY_TYPE_ITEMS,
  SURVEY_TYPE_LABELS,
} from "@/lib/survey-labels"

/** YYYY-MM-DD en hora local, para el campo de fecha. */
function toDateInput(value: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

/**
 * La fecha elegida como instante. Si es hoy se guarda la hora actual; si no,
 * el mediodía local, para que no cambie de día por la zona horaria.
 */
function toAnsweredAt(date: string) {
  if (date === toDateInput(new Date())) return new Date().toISOString()
  return new Date(`${date}T12:00:00`).toISOString()
}

const isNavigation = is("type", "SEPA_NAVIGATION")

/**
 * Registra una encuesta o, con `survey`, corrige una ya registrada. El tipo y el
 * paciente no cambian al corregir; el backend guarda quién lo hizo.
 */
export function RegisterSurveyDialog({
  open,
  onOpenChange,
  patientId,
  patients = [],
  defaultType = "ENROLLMENT",
  lockType = false,
  survey,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientId?: string
  patients?: { id: string; name: string }[]
  defaultType?: SurveyType
  lockType?: boolean
  /** Encuesta a corregir. */
  survey?: Survey
}) {
  const queryClient = useQueryClient()
  const editing = Boolean(survey)
  const mutation = useMutation({
    mutationFn: (values: Values) => {
      const type = (survey?.type ?? values.type) as SurveyType
      const navigation = type === "SEPA_NAVIGATION"
      const answer = {
        rating: navigation ? undefined : Number(values.rating),
        navigationAnswer: navigation ? (values.navigationAnswer as SurveyNavigationAnswer) : undefined,
        channel: values.channel as SurveyChannel,
      }
      if (survey) {
        const sameDay = values.answeredOn === toDateInput(new Date(survey.answeredAt))
        return surveysApi.update(survey.id, {
          ...answer,
          comment: values.comment?.trim() || null,
          ...(sameDay ? {} : { answeredAt: toAnsweredAt(values.answeredOn!) }),
        })
      }
      return surveysApi.create({
        ...answer,
        patientId: patientId ?? values.patient!,
        type,
        comment: values.comment?.trim() || undefined,
        answeredAt: toAnsweredAt(values.answeredOn!),
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["surveys"] })
      toast.success(editing ? "Encuesta corregida" : "Encuesta registrada")
      onOpenChange(false)
    },
    onError: (error: Error) =>
      toast.error(editing ? "No se pudo corregir la encuesta" : "No se pudo registrar la encuesta", { description: error.message }),
  })

  if (!open) return null

  const type = survey?.type ?? defaultType
  const showType = !survey && !lockType
  const groups: Group[] = [
    {
      title: "Encuesta",
      questions: [
        ...(patientId || survey ? [] : [{ id: "patient", label: "Paciente", type: "select" as const, required: true, wide: true, options: patients.map((p) => ({ value: p.id, label: p.name })) }]),
        ...(showType ? [{ id: "type", label: "Tipo", type: "choice" as const, required: true, wide: true, options: SURVEY_TYPE_ITEMS }] : []),
        { id: "rating", label: "Calificación", type: "choice", required: true, wide: true, options: SURVEY_RATING_ITEMS, showIf: (v) => !isNavigation(v) },
        { id: "navigationAnswer", label: SURVEY_NAVIGATION_QUESTION, type: "choice", required: true, wide: true, options: SURVEY_NAVIGATION_ITEMS, showIf: isNavigation },
        { id: "channel", label: "¿Por dónde respondió?", type: "choice", required: true, wide: true, options: SURVEY_CHANNEL_ITEMS },
        { id: "answeredOn", label: "Fecha de aplicación", type: "date", required: true },
        { id: "comment", label: "Comentario", type: "textarea", placeholder: "Opcional" },
      ],
    },
  ]

  const initial: Values = survey
    ? {
        type: survey.type,
        rating: survey.rating == null ? null : String(survey.rating),
        navigationAnswer: survey.navigationAnswer,
        channel: survey.channel,
        answeredOn: toDateInput(new Date(survey.answeredAt)),
        comment: survey.comment,
      }
    : { type, patient: patientId ?? patients[0]?.id ?? null, answeredOn: toDateInput(new Date()) }

  return (
    <FormModal
      icon={editing ? PencilLine : ClipboardCheck}
      title={editing ? `Corregir encuesta · ${SURVEY_TYPE_LABELS[type]}` : "Registrar encuesta"}
      description={showType ? "Respuesta del paciente" : SURVEY_TYPE_DESCRIPTIONS[type]}
      groups={groups}
      initial={initial}
      derive={(id, next) => (id === "type" ? { ...next, rating: null, navigationAnswer: null } : next)}
      submitLabel={editing ? "Guardar corrección" : "Guardar encuesta"}
      footnote={editing ? "El cambio queda en el historial con tu usuario y la fecha." : undefined}
      pending={mutation.isPending}
      onClose={() => onOpenChange(false)}
      onSubmit={(v) => mutation.mutate(v)}
    />
  )
}
