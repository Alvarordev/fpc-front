import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { enrollmentsApi } from "@/api/enrollments"
import { surveysApi, type Survey, type SurveyType } from "@/api/surveys"
import { CopySurveyScript } from "@/components/copy-survey-script"
import { RegisterSurveyDialog } from "@/components/register-survey-dialog"
import { Button } from "@/components/ds/button"
import { Card, Item } from "@/components/ds/card"
import { Chip, Status } from "@/components/ds/badge"
import {
  SURVEY_CHANNEL_LABELS,
  SURVEY_TYPE_LABELS,
  surveyAnswerLabel,
  surveyAnswerTone,
  surveyRatingLabel,
} from "@/lib/survey-labels"
import { useCanEditPatient } from "../_hooks/use-can-edit-patient"
import { SurveyHistoryModal } from "./survey-history-modal"
import { compareDateValues } from "@/lib/local-date"

const SURVEY_ORDER: SurveyType[] = ["ENROLLMENT", "THREE_MONTHS", "SEPA_NAVIGATION", "PSYCHOONCOLOGY", "TALK"]

const formatDate = (value: string) => new Date(value).toLocaleDateString("es-PE")

export function PatientSurveysSection({
  patientId,
  enabled = true,
}: {
  patientId: string
  enabled?: boolean
}) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [historyType, setHistoryType] = useState<SurveyType | null>(null)
  const canManage = useCanEditPatient(patientId)
  const surveysQuery = useQuery({
    queryKey: ["surveys", patientId],
    queryFn: () => surveysApi.list({ patientId }),
    enabled,
    staleTime: 30_000,
  })
  const pendingQuery = useQuery({
    queryKey: ["surveys", "pending", "patient", patientId],
    queryFn: () => surveysApi.pendingForPatient(patientId),
    enabled: enabled && canManage,
    staleTime: 30_000,
  })
  const enrollmentQuery = useQuery({
    queryKey: ["patient-enrollments", patientId],
    queryFn: () => enrollmentsApi.listByPatient(patientId),
    enabled,
    staleTime: 30_000,
  })
  const surveys = surveysQuery.data ?? []
  const pending = pendingQuery.data ?? []
  const legacyRating = enrollmentQuery.data?.[0]?.followUpQualityRating ?? null

  const byType = new Map<SurveyType, Survey[]>()
  for (const survey of surveys) byType.set(survey.type, [...(byType.get(survey.type) ?? []), survey])
  const rows = SURVEY_ORDER.map((type) => {
    const answers = (byType.get(type) ?? []).slice().sort((a, b) => compareDateValues(b.answeredAt, a.answeredAt))
    return { type, latest: answers[0], count: answers.length, due: pending.find((item) => item.type === type) }
  }).filter((row) => row.latest || row.due)

  if (!enabled) return null

  return (
    <Card title="Encuestas" action={canManage ? <Button onClick={() => setDialogOpen(true)}>Registrar encuesta</Button> : undefined}>
      {surveysQuery.isLoading ? (
        <p className="flex items-center gap-2 text-[13px] text-zinc-500">
          <Loader2 className="size-3.5 animate-spin" />
          Cargando encuestas...
        </p>
      ) : surveysQuery.isError ? (
        <p className="text-[13px] text-zinc-500">No se pudieron cargar las encuestas.</p>
      ) : (
        <div className="space-y-2 text-[13px]">
          {rows.length === 0 ? (
            <p className="text-zinc-500">Todavía no hay encuestas registradas.</p>
          ) : (
            rows.map(({ type, latest, count, due }) => (
              <Item
                key={type}
                title={SURVEY_TYPE_LABELS[type]}
                openLabel={`Ver historial de ${SURVEY_TYPE_LABELS[type]}`}
                onOpen={() => setHistoryType(type)}
                tags={
                  <>
                    {latest && <Status tone={surveyAnswerTone(latest)}>{surveyAnswerLabel(latest)}</Status>}
                    {due && <Chip tone="amber">{latest ? "Toca aplicarla" : "Pendiente"}</Chip>}
                  </>
                }
                meta={
                  latest
                    ? `${SURVEY_CHANNEL_LABELS[latest.channel]}, ${formatDate(latest.answeredAt)}${count > 1 ? ` · ${count} respuestas` : ""}`
                    : type === "ENROLLMENT" && legacyRating != null
                      ? `Anterior: ${surveyRatingLabel(legacyRating)}. Regístrala como encuesta para que cuente en el dashboard.`
                      : due?.detail
                }
              />
            ))
          )}
          {canManage && (
            <div className="pt-2">
              <CopySurveyScript type="ENROLLMENT" patientId={patientId} />
            </div>
          )}
        </div>
      )}
      {canManage && (
        <RegisterSurveyDialog key={`${dialogOpen}`} open={dialogOpen} onOpenChange={setDialogOpen} patientId={patientId} defaultType="ENROLLMENT" />
      )}
      {historyType && (
        <SurveyHistoryModal
          open
          onClose={() => setHistoryType(null)}
          patientId={patientId}
          type={historyType}
          canManage={canManage}
        />
      )}
    </Card>
  )
}
