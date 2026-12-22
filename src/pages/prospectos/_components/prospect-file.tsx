import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, Phone, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ds/button"
import { SlidingTabs } from "@/components/ds/sliding-tabs"
import { prospectsApi, type Prospect, type Referral } from "@/api/prospects"
import { useAuthStore } from "@/store/auth-store"
import { patientsApi } from "@/api/patients"
import { useDiscardDraftGuard } from "@/pages/enrolamiento/_components/use-discard-draft-guard"
import {
  hasEnrollmentDraftData,
  useEnrollmentStore,
} from "@/pages/enrolamiento/_store/enrollment-store"
import { buildEnrollmentPrefill } from "@/pages/pacientes/[id]/_utils/build-enrollment-prefill"
import type { IdentityDocumentType } from "@/types/identity-document"
import {
  actions,
  channels,
  display,
  outcomes,
  reasons,
  statuses,
} from "./labels"
import { Status, Choice } from "./fields"
import { ManagementDialog, type Operation } from "./management-dialog"
import { canAccess } from "@/lib/permissions"

const panel =
  "min-w-0 space-y-4 rounded-2xl border border-zinc-200 bg-white p-5"
const open = (r: Referral) => ["RECEIVED", "IN_CONTACT"].includes(r.status)
const title = (r: Referral) =>
  (r.campaign_name || r.source) + " · " + display(r.entry_date)
export function ProspectFile({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["prospects", id],
    queryFn: () => prospectsApi.detail(id),
  })
  return (
    <div className="font-ds space-y-5 text-sm text-zinc-900">
      <Link
        className="inline-flex items-center gap-2 text-zinc-600 hover:underline"
        to="/prospectos"
      >
        <ArrowLeft size={16} />
        Prospectos
      </Link>
      {query.data ? (
        <FileContent p={query.data} />
      ) : query.error ? (
        <Button onClick={() => void query.refetch()}>
          Reintentar · {query.error.message}
        </Button>
      ) : (
        <p>Cargando ficha…</p>
      )}
    </div>
  )
}
function FileContent({ p }: { p: Prospect }) {
  const [tab, setTab] = useState("Resumen")
  const [selected, setSelected] = useState("")
  const [dialog, setDialog] = useState<{
    op: Operation
    editId?: string
    snapshot: Prospect
    origin: Referral
  }>()
  const navigate = useNavigate()
  const { guard, dialog: discardDialog } = useDiscardDraftGuard()
  const role = useAuthStore((s) => s.user?.role)
  const canEnroll = canAccess(role, "enrolamiento")
  const r =
    p.referrals.find((x) => x.id === selected) ??
    p.referrals.find(
      (f) => f.scheduled_at && f.scheduled_at === p.scheduled_at,
    ) ??
    p.referrals.find(open) ??
    p.referrals[0]
  const enrolled = p.status === "ENROLLED"
  const show = (op: Operation, editId?: string) =>
    setDialog({ op, editId, snapshot: p, origin: r })
  const originName = (id: string) =>
    p.referrals.find((f) => f.id === id)?.campaign_name ??
    p.referrals.find((f) => f.id === id)?.source
  async function startEnrollment() {
    try {
      const prefill = p.patient_id
        ? buildEnrollmentPrefill(await patientsApi.getById(p.patient_id))
        : {
            patientData: {
              fullName: p.patient_name ?? "",
              primaryPhone:
                p.contacts.find((c) => c.id === r.contact_id)?.phone ??
                p.primary_phone ??
                "",
              documentType: p.document_type as IdentityDocumentType | null,
              dni: p.document_number,
            },
          }
      const store = useEnrollmentStore.getState()
      store.setEnrollmentMode("OPERATIONAL")
      store.resetEnrollment()
      store.updateDraft({ ...prefill, prospectReferralId: r.id })
      navigate("/enrolamiento")
    } catch {
      toast.error("No se pudo preparar el enrolamiento.")
    }
  }
  function enroll() {
    const state = useEnrollmentStore.getState()
    if (
      state.enrollmentMode === "OPERATIONAL" &&
      state.draft.prospectReferralId === r.id &&
      hasEnrollmentDraftData(state)
    ) {
      navigate("/enrolamiento")
      return
    }
    guard(() => void startEnrollment())
  }
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold">{p.full_name}</h1>
            <Status status={p.status} />
          </div>
          <p className="mt-1 text-zinc-500">
            {p.phone} · {p.agent ?? "Sin agente asignado"} · {p.attempts}{" "}
            {p.attempts === 1 ? "intento" : "intentos"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.patient_id && (
            <Button onClick={() => navigate("/pacientes/" + p.patient_id)}>
              {enrolled ? "Ver paciente" : "Ficha anterior"}
            </Button>
          )}
          {canEnroll && !enrolled && open(r) && (
            <Button icon={UserPlus} onClick={enroll}>
              Enrolar
            </Button>
          )}
          {!enrolled && r.status !== "CANCELLED" && (
            <Button
              icon={Phone}
              variant="dark"
              onClick={() => show("INTERACTION")}
            >
              Registrar comunicación
            </Button>
          )}
        </div>
      </header>
      {p.do_not_contact && (
        <p className="rounded-xl bg-red-50 p-3 font-medium text-red-800">
          No llamar. Solo se permite registrar atención entrante.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SlidingTabs
          label="Ficha de prospecto"
          value={tab}
          onChange={setTab}
          options={[
            "Resumen",
            "Comunicaciones",
            "Derivaciones",
            "Historial",
          ].map((label, i) => ({
            id: label,
            label,
            count: [null, p.interactions.length, p.referrals.length, null][i],
          }))}
        />
        {p.referrals.length > 1 && (
          <Choice
            label="Gestión seleccionada"
            name="origin"
            options={Object.fromEntries(
              p.referrals.map((f, i) => [
                f.id,
                p.referrals.length - i + ". " + title(f),
              ]),
            )}
            value={r.id}
            onChange={setSelected}
          />
        )}
      </div>
      {tab === "Resumen" && (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{title(r)}</h2>
              <Status status={r.status} />
            </div>
            <p className="break-words whitespace-pre-wrap">
              {r.notes || "Sin nota de ingreso."}
            </p>
            {r.screening_type && (
              <p>
                {[
                  r.health_center,
                  r.screening_type,
                  r.screening_result,
                  r.screened_on ? display(r.screened_on) : null,
                  r.priority ? "Prioridad " + r.priority : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {r.closure_reason && (
              <p>Motivo de cierre · {reasons[r.closure_reason]}</p>
            )}
            <div className="border-t pt-4">
              <p className="text-xs text-zinc-500">Próxima llamada · Lima</p>
              <p className="mt-1 font-medium">
                {r.scheduled_at ? display(r.scheduled_at) : "Sin programar"}
              </p>
            </div>
            {!enrolled && (
              <div className="flex flex-wrap gap-2">
                {open(r) && !p.do_not_contact && (
                  <Button onClick={() => show("SCHEDULE")}>
                    {r.scheduled_at ? "Reprogramar" : "Programar llamada"}
                  </Button>
                )}
                {open(r) && (
                  <Button onClick={() => show("ASSIGN")}>Asignar agente</Button>
                )}
                {open(r) && (
                  <Button onClick={() => show("CLOSE")}>
                    Cerrar sin enrolar
                  </Button>
                )}
                {r.status === "NOT_ENROLLED" && !p.do_not_contact && (
                  <Button onClick={() => show("REOPEN")}>
                    Reabrir gestión
                  </Button>
                )}
                {r.status !== "CANCELLED" && (
                  <Button onClick={() => show("CANCEL")}>
                    Anular derivación
                  </Button>
                )}
                <Button onClick={() => show("REFERRAL")}>
                  Agregar ingreso
                </Button>
              </div>
            )}
          </section>
          <section className={panel}>
            {p.patient_name && (
              <div>
                <h2 className="font-semibold">Datos del paciente</h2>
                <p>
                  {p.patient_name}{" "}
                  {p.document_number && "· " + p.document_number}
                </p>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Personas de contacto</h2>
              {!enrolled && (
                <Button onClick={() => show("ADD_CONTACT")}>
                  Agregar contacto
                </Button>
              )}
            </div>
            {p.contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 border-t pt-3"
              >
                <div>
                  <p className="font-medium">{c.full_name}</p>
                  <p>{c.phone}</p>
                  <p className="text-xs text-zinc-500">
                    {[
                      c.is_primary ? "Principal" : null,
                      c.relationship,
                      c.institution,
                      r.contact_id === c.id
                        ? "Contacto de esta derivación"
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {!enrolled && (
                  <Button onClick={() => show("CONTACT", c.id)}>Editar</Button>
                )}
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === "Comunicaciones" && (
        <div className={panel}>
          {!p.interactions.length && (
            <p>Aún no hay comunicaciones registradas en esta ficha.</p>
          )}
          {p.interactions.map((i) => (
            <article
              key={i.id}
              className="space-y-2 border-b pb-4 last:border-0"
            >
              <h3 className="font-semibold">
                {channels[i.channel]} ·{" "}
                {i.direction === "INBOUND" ? "Entrante" : "Saliente"} ·{" "}
                {outcomes[i.outcome]}
              </h3>
              <p className="text-xs text-zinc-500">
                {display(i.occurred_at)} · {i.actor} ·{" "}
                {originName(i.referral_id)} ·{" "}
                {p.contacts.find((c) => c.id === i.contact_id)?.full_name}
              </p>
              <p className="break-words whitespace-pre-wrap">{i.notes}</p>
              {i.guidance && (
                <p className="break-words whitespace-pre-wrap">
                  <strong>Orientación brindada</strong>
                  <br />
                  {i.guidance}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
      {tab === "Derivaciones" && (
        <div className={panel}>
          {p.referrals.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-0"
            >
              <div>
                <h3 className="font-medium">{title(f)}</h3>
                <p className="text-zinc-500">{f.notes}</p>
              </div>
              <Status status={f.status} />
              <Button
                onClick={() => {
                  setSelected(f.id)
                  setTab("Resumen")
                }}
              >
                Ver gestión
              </Button>
            </div>
          ))}
        </div>
      )}
      {tab === "Historial" && (
        <div className={panel}>
          {p.history.map((h) => (
            <div key={h.id} className="border-b pb-3 last:border-0">
              <p className="font-medium">
                {h.action === "INTERACTION"
                  ? "Comunicación registrada"
                  : actions[h.action]}{" "}
                ·{" "}
                {h.previous_status && h.previous_status !== h.status
                  ? statuses[h.previous_status] + " → "
                  : ""}
                {statuses[h.status]}
              </p>
              <p className="text-xs text-zinc-500">
                {display(h.created_at)} · {h.actor ?? "Sistema"} ·{" "}
                {originName(h.referral_id)}
              </p>
              {h.reason && <p>{reasons[h.reason] ?? h.reason}</p>}
            </div>
          ))}
        </div>
      )}
      {discardDialog}
      {dialog && (
        <ManagementDialog
          op={dialog.op}
          editId={dialog.editId}
          p={dialog.snapshot}
          r={dialog.origin}
          close={() => setDialog(undefined)}
        />
      )}
    </>
  )
}
