import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ds/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  prospectsApi,
  type Action,
  type Prospect,
  type Referral,
} from "@/api/prospects"
import { localDateTimeToIso, toLocalDateTimeInput } from "@/lib/local-date"
import { actions, channels, outcomes, reasons } from "./labels"
import { Choice, Field, Note, OriginFields } from "./fields"
import { useAgentNames } from "./use-agent-names"

export type Operation = Action["action"] | "REFERRAL"
function Guide() {
  return (
    <details className="rounded-xl bg-zinc-50 p-3 text-sm leading-relaxed">
      <summary className="cursor-pointer font-medium">
        Recomendaciones para una llamada activa
      </summary>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-zinc-700">
        <li>
          Confirma el nombre del paciente, DNI, edad, teléfono, seguro, centro
          de atención y número de historia clínica.
        </li>
        <li>
          Pregunta por el diagnóstico, tratamiento y frecuencia de controles.
          ¿Cómo se encuentra? ¿Cuál fue su último acto médico y qué citas tiene
          programadas?
        </li>
        <li>
          Consulta si necesita albergue, transporte (ruta de viaje) o apoyo para
          comprar medicamentos. Anota sus nombres.
        </li>
        <li>
          Si el seguro no cubre el tratamiento, pide el nombre del tratamiento y
          del medicamento. Ayúdale a encontrar esa información. Pregunta qué
          médico lo indicó y quién le informó que no había otras alternativas.
        </li>
      </ol>
    </details>
  )
}
function Communication({ p, r }: { p: Prospect; r: Referral }) {
  const inbound = p.do_not_contact || r.status === "NOT_ENROLLED"
  const [direction, setDirection] = useState(inbound ? "INBOUND" : "OUTBOUND")
  const [outcome, setOutcome] = useState("")
  const [channel, setChannel] = useState("CALL")
  const [contact, setContact] = useState(r.contact_id ?? p.contacts[0]?.id ?? "")
  return (
    <>
      <Guide />
      <Choice
        label="Persona de contacto"
        name="prospectContactId"
        value={contact}
        onChange={setContact}
        options={Object.fromEntries(
          p.contacts.map((c) => [
            c.id,
            [c.full_name, c.phone].filter(Boolean).join(" · "),
          ]),
        )}
      />
      <div className="grid grid-cols-2 gap-4">
        <Choice
          label="Dirección"
          name="direction"
          options={
            inbound
              ? { INBOUND: "Entrante" }
              : { INBOUND: "Entrante", OUTBOUND: "Saliente" }
          }
          value={direction}
          onChange={setDirection}
        />
        <Choice
          label="Canal"
          name="channel"
          options={channels}
          value={channel}
          onChange={setChannel}
        />
      </div>
      <Field
        type="datetime-local"
        label="Fecha y hora de Lima"
        name="occurredAt"
        required
        defaultValue={toLocalDateTimeInput()}
        max={toLocalDateTimeInput()}
      />
      <Note label="Información de la comunicación" name="notes" required />
      <Note
        label="Orientación brindada"
        name="guidance"
        required={outcome === "ORIENTATION"}
      />
      <Choice
        name="outcome"
        label="Resultado"
        value={outcome}
        onChange={setOutcome}
        options={
          inbound
            ? Object.fromEntries(
                Object.entries(outcomes).filter(
                  ([key]) =>
                    !["CALL_BACK", "NO_ANSWER", "WRONG_NUMBER"].includes(key),
                ),
              )
            : outcomes
        }
        required
      />
      {outcome === "DO_NOT_CALL" ? (
        <p className="text-red-700">
          Se cancelarán todas las llamadas pendientes de este prospecto. Podrás
          registrar atención entrante.
        </p>
      ) : (
        !inbound && (
          <Field
            type="datetime-local"
            name="scheduledAt"
            label="Próxima llamada (opcional)"
            required={outcome === "CALL_BACK"}
          />
        )
      )}
      <p className="text-xs text-zinc-500">
        El resultado «Enrolado» se confirma al completar el enrolamiento desde
        la ficha.
      </p>
    </>
  )
}
export function ManagementDialog({
  p,
  r,
  op,
  close,
  editId,
}: {
  p: Prospect
  r: Referral
  op: Operation
  close: () => void
  editId?: string
}) {
  const agents = useAgentNames()
  const client = useQueryClient()
  const [reason, setReason] = useState("")
  const [agent, setAgent] = useState(p.agent_id ?? "")
  const contact = p.contacts.find((c) => c.id === editId)
  const missingContact = op === "INTERACTION" && p.contacts.length === 0
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const data = Object.fromEntries(form) as Record<string, string>
      const scheduledAt = localDateTimeToIso(data.scheduledAt)
      if (op === "REFERRAL")
        return prospectsApi.add(p.id, {
          version: p.version,
          entryDate: data.entryDate,
          source: data.source,
          notes: data.notes,
          scheduledAt,
        })
      const action: Action = {
        ...data,
        action: op,
        version: p.version,
        referralId: r.id,
        scheduledAt,
        occurredAt: localDateTimeToIso(data.occurredAt),
        prospectContactId: editId ?? data.prospectContactId,
      }
      return prospectsApi.act(p.id, action)
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["prospects"] })
      void client.invalidateQueries({ queryKey: ["dashboard"] })
      toast.success("Cambios guardados")
      close()
    },
  })
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !save.isPending) close()
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{actions[op]}</DialogTitle>
          <p className="text-sm text-zinc-500">
            {p.full_name} · {r.campaign_name ?? r.source}
          </p>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate(new FormData(e.currentTarget))
          }}
        >
          {op === "INTERACTION" && <Communication p={p} r={r} />}
          {op === "REFERRAL" && <OriginFields blocked={p.do_not_contact} />}
          {op === "ASSIGN" && (
            <Choice
              name="agentId"
              label="Agente responsable"
              options={agents}
              value={agent}
              onChange={setAgent}
              required
            />
          )}
          {op === "SCHEDULE" && (
            <>
              <Field
                type="datetime-local"
                name="scheduledAt"
                label="Próxima llamada · hora de Lima"
                required={!r.scheduled_at}
                defaultValue={
                  r.scheduled_at
                    ? toLocalDateTimeInput(new Date(r.scheduled_at))
                    : ""
                }
              />
              {r.scheduled_at && (
                <p>Deja la fecha vacía para retirar la llamada de la agenda.</p>
              )}
            </>
          )}
          {(op === "CONTACT" || op === "ADD_CONTACT") && (
            <>
              <Field
                label="Nombre completo"
                name="fullName"
                required
                defaultValue={contact?.full_name}
              />
              <Field
                label="Celular"
                name="phone"
                type="tel"
                required
                defaultValue={contact?.phone ?? ""}
              />
              <Field
                label="Relación con el paciente"
                name="relationship"
                defaultValue={contact?.relationship ?? ""}
              />
              <Field
                label="Institución"
                name="institution"
                defaultValue={contact?.institution ?? ""}
              />
            </>
          )}
          {op === "CLOSE" && (
            <>
              <Choice
                name="reason"
                label="Motivo de cierre"
                options={reasons}
                value={reason}
                onChange={setReason}
                required
              />
              {reason === "DO_NOT_CONTACT" && (
                <p className="text-red-700">
                  Se bloqueará el contacto saliente y se cancelarán las llamadas
                  pendientes.
                </p>
              )}
              <Note
                name="notes"
                label="Detalle"
                required={reason === "OTHER"}
              />
            </>
          )}
          {(op === "REOPEN" || op === "CANCEL") && (
            <Note name="notes" label="Motivo" required />
          )}
          {missingContact && (
            <p role="alert" className="text-red-700">
              Este prospecto no tiene personas de contacto. Agrega un contacto
              antes de registrar una comunicación.
            </p>
          )}
          {save.error && (
            <p role="alert" className="text-red-700">
              {save.error.message}
            </p>
          )}
          <DialogFooter>
            <Button disabled={save.isPending} onClick={close}>
              Cancelar
            </Button>
            <Button
              variant={op === "CANCEL" ? "brand" : "dark"}
              disabled={save.isPending || missingContact}
              type="submit"
            >
              {save.isPending
                ? "Guardando…"
                : op === "CANCEL"
                  ? "Anular derivación"
                  : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
