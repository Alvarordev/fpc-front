import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { EyeOff, History, Loader2, PencilLine, Plus, ClipboardList } from "lucide-react"
import { toast } from "sonner"
import { surveysApi, type Survey, type SurveyHistoryEntry, type SurveyType } from "@/api/surveys"
import { RegisterSurveyDialog } from "@/components/register-survey-dialog"
import { Chip, Status } from "@/components/ds/badge"
import { Button } from "@/components/ds/button"
import { FormModal } from "@/components/ds/form-modal"
import { Modal } from "@/components/ds/modal"
import { RowMenu, type RowMenuItem } from "@/components/ds/row-menu"
import {
  SURVEY_CHANNEL_LABELS,
  SURVEY_NAVIGATION_LABELS,
  SURVEY_TYPE_DESCRIPTIONS,
  SURVEY_TYPE_LABELS,
  surveyAnswerLabel,
  surveyAnswerTone,
  surveyRatingLabel,
} from "@/lib/survey-labels"
import { cn } from "@/lib/utils"

const dateFormat = new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" })
const dateTimeFormat = new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })

const formatDate = (value: string) => dateFormat.format(new Date(value))
const formatDateTime = (value: string) => dateTimeFormat.format(new Date(value))

const who = (email: string | null) => email ?? "usuario desconocido"

const FIELD_LABELS: Record<string, string> = {
  rating: "Calificación",
  navigation_answer: "Respuesta",
  comment: "Comentario",
  channel: "Canal",
  answered_at: "Fecha de aplicación",
  hidden_at: "Ocultada",
  hidden_reason: "Motivo para ocultar",
}

function readableValue(field: string, value: unknown): string {
  if (value == null || value === "") return "vacío"
  if (field === "rating") return surveyRatingLabel(Number(value))
  if (field === "navigation_answer") return SURVEY_NAVIGATION_LABELS[value as keyof typeof SURVEY_NAVIGATION_LABELS] ?? String(value)
  if (field === "channel") return SURVEY_CHANNEL_LABELS[value as keyof typeof SURVEY_CHANNEL_LABELS] ?? String(value)
  if (field === "answered_at") return formatDate(String(value))
  if (field === "hidden_at") return formatDateTime(String(value))
  return String(value)
}

function ChangeLine({ entry }: { entry: SurveyHistoryEntry }) {
  const when = formatDateTime(entry.changedAt)
  if (entry.operation !== "UPDATE" || !entry.field) {
    return (
      <li className="text-zinc-600">
        <span className="text-zinc-400 tabular-nums">{when}</span> · {entry.operation === "INSERT" ? "Registrada" : "Eliminada"} por {who(entry.actorEmail)}
      </li>
    )
  }
  const label = FIELD_LABELS[entry.field] ?? entry.field
  return (
    <li className="text-zinc-600">
      <span className="text-zinc-400 tabular-nums">{when}</span> · {who(entry.actorEmail)} cambió <span className="font-medium text-zinc-800">{label}</span>
      {entry.field !== "hidden_at" && (
        <>
          : <span className="line-through decoration-zinc-400">{readableValue(entry.field, entry.oldValue)}</span> → {readableValue(entry.field, entry.newValue)}
        </>
      )}
    </li>
  )
}

function SurveyChanges({ surveyId }: { surveyId: string }) {
  const query = useQuery({
    queryKey: ["surveys", "history", surveyId],
    queryFn: () => surveysApi.history(surveyId),
  })
  if (query.isLoading)
    return (
      <p className="flex items-center gap-2 text-zinc-500">
        <Loader2 className="size-3.5 animate-spin" />
        Cargando cambios...
      </p>
    )
  if (query.isError) return <p className="text-zinc-500">No se pudieron cargar los cambios.</p>
  return <ul className="space-y-1">{(query.data ?? []).map((entry, index) => <ChangeLine key={index} entry={entry} />)}</ul>
}

function SurveyEntry({
  survey,
  canManage,
  onEdit,
  onHide,
}: {
  survey: Survey
  canManage: boolean
  onEdit: () => void
  onHide: () => void
}) {
  const [showChanges, setShowChanges] = useState(false)
  const hidden = Boolean(survey.hiddenAt)
  const items: RowMenuItem[] = [
    ...(canManage && !hidden ? [{ label: "Corregir", icon: PencilLine, onSelect: onEdit }] : []),
    { label: showChanges ? "Ocultar cambios" : "Ver cambios", icon: History, onSelect: () => setShowChanges((value) => !value) },
    ...(canManage && !hidden ? [{ label: "Ocultar encuesta", icon: EyeOff, destructive: true, onSelect: onHide }] : []),
  ]

  return (
    <li className="rounded-[16px] bg-white p-4 ring-1 ring-zinc-200/70">
      <div className="flex items-start gap-3">
        <div className={cn("min-w-0 flex-1", hidden && "opacity-60")}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("text-sm font-medium tabular-nums text-zinc-900", hidden && "line-through decoration-zinc-400")}>
              {formatDate(survey.answeredAt)}
            </span>
            {hidden ? <Chip>Oculta</Chip> : <Status tone={surveyAnswerTone(survey)}>{surveyAnswerLabel(survey)}</Status>}
            {hidden && <span className="text-[13px] text-zinc-500">{surveyAnswerLabel(survey)}</span>}
          </div>
          <p className="mt-0.5 text-[13px] text-zinc-500">
            {SURVEY_CHANNEL_LABELS[survey.channel]} · Registrada por {who(survey.actorEmail)}
          </p>
          {survey.comment && <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-700">{survey.comment}</p>}
        </div>
        <RowMenu label="Acciones de la encuesta" items={items} />
      </div>
      {(survey.updatedByEmail || hidden) && (
        <div className="mt-2.5 space-y-0.5 border-t border-zinc-100 pt-2.5 text-[13px] text-zinc-500">
          {survey.updatedByEmail && (
            <p>
              Corregida por {who(survey.updatedByEmail)} · {formatDateTime(survey.updatedAt)}
            </p>
          )}
          {hidden && (
            <p>
              Ocultada por {who(survey.hiddenByEmail)} · {formatDateTime(survey.hiddenAt!)}
              {survey.hiddenReason && <span className="text-zinc-700"> — {survey.hiddenReason}</span>}
            </p>
          )}
        </div>
      )}
      {showChanges && (
        <div className="mt-2.5 border-t border-zinc-100 pt-2.5 text-[13px] animate-in fade-in-0 duration-150 motion-reduce:animate-none">
          <SurveyChanges surveyId={survey.id} />
        </div>
      )}
    </li>
  )
}

function HideSurveyDialog({ survey, onClose }: { survey: Survey; onClose: () => void }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (reason: string) => surveysApi.hide(survey.id, reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["surveys"] })
      toast.success("Encuesta ocultada")
      onClose()
    },
    onError: (error: Error) => toast.error("No se pudo ocultar la encuesta", { description: error.message }),
  })
  return (
    <FormModal
      icon={EyeOff}
      title="Ocultar encuesta"
      description={`${SURVEY_TYPE_LABELS[survey.type]} del ${formatDate(survey.answeredAt)}: ${surveyAnswerLabel(survey)}`}
      groups={[
        {
          title: "Motivo",
          questions: [
            {
              id: "reason",
              label: "¿Por qué se oculta?",
              type: "textarea",
              required: true,
              placeholder: "Por ejemplo: se registró en el paciente equivocado",
            },
          ],
        },
      ]}
      submitLabel="Ocultar encuesta"
      footnote="Deja de contar en pendientes, dashboard y Excel. Sigue visible en este historial con tu usuario y el motivo."
      pending={mutation.isPending}
      onClose={onClose}
      onSubmit={(values) => mutation.mutate(values.reason!.trim())}
    />
  )
}

type Dialog = { kind: "edit" | "hide"; survey: Survey } | { kind: "create" } | null

/** Historial de un tipo de encuesta del paciente, con corrección y ocultamiento. */
export function SurveyHistoryModal({
  open,
  onClose,
  patientId,
  type,
  canManage,
}: {
  open: boolean
  onClose: () => void
  patientId: string
  type: SurveyType
  canManage: boolean
}) {
  const [dialog, setDialog] = useState<Dialog>(null)
  const query = useQuery({
    queryKey: ["surveys", patientId, "history-list", type],
    queryFn: () => surveysApi.list({ patientId, type, includeHidden: true }),
    enabled: open,
  })
  const surveys = (query.data ?? []).slice().sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
  const visible = surveys.filter((survey) => !survey.hiddenAt).length
  const hiddenCount = surveys.length - visible

  return (
    <>
      <Modal
        open={open && dialog === null}
        onClose={onClose}
        icon={ClipboardList}
        title={`Historial · ${SURVEY_TYPE_LABELS[type]}`}
        description={SURVEY_TYPE_DESCRIPTIONS[type]}
        tags={
          query.data && (
            <>
              <Chip>{visible === 1 ? "1 respuesta" : `${visible} respuestas`}</Chip>
              {hiddenCount > 0 && <Chip>{hiddenCount === 1 ? "1 oculta" : `${hiddenCount} ocultas`}</Chip>}
            </>
          )
        }
        footer={
          <>
            <Button onClick={onClose}>Cerrar</Button>
            {canManage && (
              <Button variant="dark" icon={Plus} onClick={() => setDialog({ kind: "create" })}>
                Registrar respuesta
              </Button>
            )}
          </>
        }
      >
        {query.isLoading ? (
          <p className="flex items-center gap-2 p-1 text-[13px] text-zinc-500">
            <Loader2 className="size-3.5 animate-spin" />
            Cargando historial...
          </p>
        ) : query.isError ? (
          <p className="p-1 text-[13px] text-zinc-500">No se pudo cargar el historial.</p>
        ) : surveys.length === 0 ? (
          <p className="p-1 text-[13px] text-zinc-500">Todavía no hay respuestas de esta encuesta.</p>
        ) : (
          <ul className="space-y-2.5">
            {surveys.map((survey) => (
              <SurveyEntry
                key={survey.id}
                survey={survey}
                canManage={canManage}
                onEdit={() => setDialog({ kind: "edit", survey })}
                onHide={() => setDialog({ kind: "hide", survey })}
              />
            ))}
          </ul>
        )}
      </Modal>
      {dialog?.kind === "edit" && (
        <RegisterSurveyDialog open onOpenChange={(next) => !next && setDialog(null)} survey={dialog.survey} />
      )}
      {dialog?.kind === "create" && (
        <RegisterSurveyDialog open onOpenChange={(next) => !next && setDialog(null)} patientId={patientId} defaultType={type} lockType />
      )}
      {dialog?.kind === "hide" && <HideSurveyDialog survey={dialog.survey} onClose={() => setDialog(null)} />}
    </>
  )
}
