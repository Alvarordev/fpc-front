import type { Survey, SurveyChannel, SurveyNavigationAnswer, SurveyType } from "@/api/surveys"

export const SURVEY_TYPE_LABELS: Record<SurveyType, string> = {
  ENROLLMENT: "Enrolamiento",
  THREE_MONTHS: "A los 3 meses",
  PSYCHOONCOLOGY: "Psicooncología",
  TALK: "Charla",
  SEPA_NAVIGATION: "Navegación SEPA",
}

/** Qué mide cada encuesta, para el historial. */
export const SURVEY_TYPE_DESCRIPTIONS: Record<SurveyType, string> = {
  ENROLLMENT: "Satisfacción con la llamada de enrolamiento",
  THREE_MONTHS: "Satisfacción con el programa a los 3 meses",
  PSYCHOONCOLOGY: "Satisfacción con las sesiones de psicooncología",
  TALK: "Satisfacción con la charla de FPC",
  SEPA_NAVIGATION: "Contribución de SEPA a la navegación en salud (indicador AT-007)",
}

export const SURVEY_TYPE_ITEMS = (
  Object.entries(SURVEY_TYPE_LABELS) as [SurveyType, string][]
).map(([value, label]) => ({ value, label }))

export const SURVEY_CHANNEL_LABELS: Record<SurveyChannel, string> = {
  CALL: "Llamada",
  WHATSAPP: "WhatsApp",
  VIDEO_CALL: "Videollamada",
  EMAIL: "Correo",
  IN_PERSON: "Presencial",
  FORM: "Formulario",
}

export const SURVEY_CHANNEL_ITEMS = (
  Object.entries(SURVEY_CHANNEL_LABELS) as [SurveyChannel, string][]
).map(([value, label]) => ({ value, label }))

export const SURVEY_RATING_ITEMS = [
  { value: "1", label: "1 — Muy mala" },
  { value: "2", label: "2 — Mala" },
  { value: "3", label: "3 — Regular" },
  { value: "4", label: "4 — Buena" },
  { value: "5", label: "5 — Muy buena" },
  // 0 = el paciente no dio calificación; no cuenta en promedios.
  { value: "0", label: "No indica" },
]

export const SURVEY_NAVIGATION_QUESTION =
  "¿Las orientaciones y el seguimiento de SEPA le han ayudado a saber mejor qué hacer para recibir o continuar su atención médica?"

export const SURVEY_NAVIGATION_LABELS: Record<SurveyNavigationAnswer, string> = {
  MUCH: "Sí, mucho",
  A_LITTLE: "Sí, un poco",
  NO: "No",
}

export const SURVEY_NAVIGATION_ITEMS = (
  Object.entries(SURVEY_NAVIGATION_LABELS) as [SurveyNavigationAnswer, string][]
).map(([value, label]) => ({ value, label }))

export function surveyRatingLabel(rating: number) {
  return SURVEY_RATING_ITEMS.find((option) => option.value === String(rating))?.label ?? String(rating)
}

/** La respuesta de una encuesta como texto: calificación o respuesta de navegación. */
export function surveyAnswerLabel(survey: Pick<Survey, "rating" | "navigationAnswer">) {
  if (survey.navigationAnswer) return SURVEY_NAVIGATION_LABELS[survey.navigationAnswer]
  return survey.rating == null ? "Sin respuesta" : surveyRatingLabel(survey.rating)
}

/** Verde si es buena o afirmativa, ámbar si es regular, rojo si es mala o "No". */
export function surveyAnswerTone(survey: Pick<Survey, "rating" | "navigationAnswer">): "green" | "amber" | "red" | "gray" {
  if (survey.navigationAnswer) return survey.navigationAnswer === "NO" ? "red" : "green"
  if (!survey.rating) return "gray"
  return survey.rating >= 4 ? "green" : survey.rating === 3 ? "amber" : "red"
}
