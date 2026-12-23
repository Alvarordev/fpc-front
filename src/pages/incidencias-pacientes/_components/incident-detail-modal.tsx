import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ClipboardList } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { patientIncidentsApi, type PatientIncidentStatusUpdate } from "@/api/patient-incidents"
import { Button } from "@/components/ds/button"
import { Panel } from "@/components/ds/card"
import { FieldGrid } from "@/components/ds/data"
import { Field, TextArea } from "@/components/ds/form"
import { Modal } from "@/components/ds/modal"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthStore } from "@/store/auth-store"
import { usePatient } from "@/pages/pacientes/[id]/_hooks/use-patient"
import { patientIncidentKeys, usePatientIncident } from "../_hooks/use-patient-incidents"
import { IncidentPatientData } from "./incident-patient-data"
import { IncidentStatus } from "./incident-status"
import { incidentDateTime, incidentStatusLabels } from "../_lib/incident-display"

type CommentAction = { initial?: string; blocked: boolean; onSave: (body: string) => void }

export function IncidentDetailModal({ id, onClose, comment }: { id: string; onClose: () => void; comment?: CommentAction }) {
  const role = useAuthStore((state) => state.user?.role)
  const queryClient = useQueryClient()
  const [body, setBody] = useState(comment?.initial ?? "")
  const [confirmClose, setConfirmClose] = useState(false)
  const incidentQuery = usePatientIncident(id)
  const incident = incidentQuery.data
  const patientQuery = usePatient(incident?.patientId ?? "")
  const changeStatus = useMutation({
    mutationFn: (status: PatientIncidentStatusUpdate) => patientIncidentsApi.updateStatus(id, status),
    onSuccess: async (_result, status) => {
      await queryClient.invalidateQueries({ queryKey: patientIncidentKeys.all })
      setConfirmClose(false)
      toast.success(status === "CLOSED" ? "Incidencia cerrada" : "Incidencia en revisión")
    },
    onError: (error) => toast.error(error.message),
  })
  const canComment = Boolean(comment && !comment.blocked && incident && incident.status !== "CLOSED")
  const canClose = !comment && incident && incident.status !== "CLOSED" && (role === "ADMIN" || role === "FOUNDATION")

  return (
    <Modal
      open
      onClose={onClose}
      icon={ClipboardList}
      title={incident?.patientName ?? "Incidencia del paciente"}
      tags={incident && <IncidentStatus status={incident.status} />}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>Volver</Button>
          {!comment && incident?.status === "REPORTED" && !confirmClose && (
            <Button disabled={changeStatus.isPending} onClick={() => changeStatus.mutate("IN_REVIEW")}>Pasar a revisión</Button>
          )}
          {canClose && !confirmClose && (
            <Button variant="dark" disabled={changeStatus.isPending} onClick={() => setConfirmClose(true)}>Cerrar incidencia</Button>
          )}
          {canClose && confirmClose && (
            <Button variant="dark" disabled={changeStatus.isPending} onClick={() => changeStatus.mutate("CLOSED")}>Confirmar cierre</Button>
          )}
          {canComment && comment && (
            <Button variant="dark" disabled={!body.trim()} onClick={() => comment.onSave(body.trim())}>Guardar comentario</Button>
          )}
        </div>
      }
    >
      {incidentQuery.isLoading && <Skeleton className="h-32 rounded-xl" />}
      {incidentQuery.isError && (
        <div role="alert" className="space-y-2 text-sm">
          <p>{incidentQuery.error.message}</p>
          <Button onClick={() => void incidentQuery.refetch()}>Reintentar</Button>
        </div>
      )}
      {incident && (
        <>
          {confirmClose && canClose && (
            <Panel title="Confirmar cierre">
              <p className="mb-2 text-sm text-zinc-700">El historial seguirá disponible para las reuniones y dejará de recibir comentarios.</p>
              <Button disabled={changeStatus.isPending} onClick={() => setConfirmClose(false)}>Cancelar cierre</Button>
            </Panel>
          )}
          {patientQuery.data && <IncidentPatientData patient={patientQuery.data} />}
          {patientQuery.isLoading && <Skeleton className="h-24 rounded-xl" />}
          {patientQuery.isError && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
              <span>No se pudo cargar la ficha del paciente.</span>
              <Button onClick={() => void patientQuery.refetch()}>Reintentar</Button>
            </div>
          )}
          <Panel title="Detalle de la incidencia">
            <div className="space-y-3 break-words">
              <FieldGrid items={[
                ["Centro de atención", incident.careCenter],
                ["Historia clínica (HC)", incident.medicalRecordNumber],
                ["Estado actual del paciente", incident.patientCondition],
                ["Último acto médico", incident.lastMedicalAction],
              ]} />
              <dl className="space-y-3 text-sm">
                <div><dt className="text-zinc-500">Contexto del paciente</dt><dd className="whitespace-pre-wrap">{incident.context}</dd></div>
                <div><dt className="text-zinc-500">Principales necesidades de apoyo</dt><dd className="whitespace-pre-wrap">{incident.needs}</dd></div>
              </dl>
              {!comment && <Link to={`/pacientes/${incident.patientId}`} className="inline-block text-sm font-medium underline underline-offset-4">Ver ficha del paciente</Link>}
            </div>
          </Panel>
          {comment?.blocked && incident.status !== "CLOSED" && (
            <p className="text-sm text-zinc-700">Quita el comentario pendiente de la otra incidencia para registrar uno aquí.</p>
          )}
          {canComment && (
            <Panel title="Nuevo comentario">
              <Field label="Avance de este seguimiento" hint="El comentario se guardará al completar el seguimiento.">
                {(fieldId) => <TextArea id={fieldId} value={body} maxLength={6000} onChange={(event) => setBody(event.target.value)} />}
              </Field>
            </Panel>
          )}
          <Panel title="Historial">
            <ol className="divide-y divide-zinc-100 break-words">
              {incident.events.map((event) => (
                <li key={event.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                  <p className="text-[13px] text-zinc-600">
                    {incidentDateTime.format(new Date(event.createdAt))} {event.authorEmail && <>· {event.authorEmail}</>}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{event.status ? incidentStatusLabels[event.status] : event.body}</p>
                  {event.followUpId && !comment && (
                    <Link className="text-[13px] font-medium underline underline-offset-4" to={`/pacientes/${incident.patientId}/seguimientos/${event.followUpId}`}>Ver seguimiento</Link>
                  )}
                </li>
              ))}
            </ol>
          </Panel>
        </>
      )}
    </Modal>
  )
}
