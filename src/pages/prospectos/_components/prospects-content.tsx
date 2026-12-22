import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { AddButton, Button } from "@/components/ds/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { prospectsApi, type Filters, type NewProspect } from "@/api/prospects"
import { localDateTimeToIso } from "@/lib/local-date"
import { display, reasons, statuses } from "./labels"
import { Choice, Field, OriginFields, Status } from "./fields"
import { useAgentNames } from "./use-agent-names"
import { ProspectFile } from "./prospect-file"

function Create({ close }: { close: () => void }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const agents = useAgentNames()
  const save = useMutation({
    mutationFn: prospectsApi.create,
    onSuccess: ({ id }) => {
      void client.invalidateQueries({ queryKey: ["prospects"] })
      toast.success("Prospecto registrado")
      close()
      navigate("/prospectos/" + id)
    },
  })
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) close()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Agregar prospecto</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            const input = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Record<string, string>
            const body: NewProspect = {
              fullName: input.fullName,
              phone: input.phone,
              entryDate: input.entryDate,
              source: input.source,
              notes: input.notes,
              scheduledAt: localDateTimeToIso(input.scheduledAt),
              agentId: input.agentId || undefined,
            }
            save.mutate(body)
          }}
        >
          <h3 className="font-semibold">Datos de la persona de contacto</h3>
          <Field
            label="Nombre completo"
            name="fullName"
            required
            maxLength={255}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Celular"
              type="tel"
              name="phone"
              required
              maxLength={25}
            />
            <Choice
              name="agentId"
              options={agents}
              label="Agente responsable"
              placeholder="Agente actual, si aplica"
            />
          </div>
          <OriginFields />
          {save.error && (
            <p role="alert" className="text-red-700">
              {save.error.message}
            </p>
          )}
          <DialogFooter>
            <Button onClick={close} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button type="submit" variant="dark" disabled={save.isPending}>
              Crear prospecto
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ProspectsContent() {
  const { id } = useParams()
  return id ? <ProspectFile key={id} id={id} /> : <ProspectList />
}

const PROSPECTS_PAGE_SIZE = 30

export function ProspectList({ pending }: { pending?: "mine" | "all" }) {
  const [filters, setFilters] = useState<Filters>({ pending })
  const [resetKey, setResetKey] = useState(0)
  const [create, setCreate] = useState(false)
  const agents = useAgentNames()
  const { data, error, isPending, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["prospects", "list", filters],
    queryFn: () => prospectsApi.list({ ...filters, offset: filters.offset ?? 0, limit: PROSPECTS_PAGE_SIZE }),
  })
  const offset = filters.offset ?? 0
  const total = data?.total ?? 0
  return (
    <section className="font-ds min-w-0 space-y-4 text-sm text-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className={
              pending ? "font-semibold" : "text-xl font-semibold tracking-tight"
            }
          >
            {pending ? "Llamadas a prospectos" : "Prospectos"}
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            {isPending
              ? "Cargando…"
              : pending
                ? total + " con llamada pendiente"
                : total + " registros"}
          </p>
        </div>
        {!pending && (
          <AddButton onClick={() => setCreate(true)}>
            Agregar prospecto
          </AddButton>
        )}
      </div>
      {!pending && (
        <form
          key={resetKey + JSON.stringify(filters)}
          className="grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault()
            const values = Object.fromEntries(
              [...new FormData(e.currentTarget)].filter(
                ([key, v]) => v && (key === "pending" || v !== "all"),
              ),
            )
            setFilters(values as Filters)
          }}
        >
          <Field
            label="Buscar contacto"
            name="search"
            placeholder="Nombre, documento o celular"
            defaultValue={filters.search}
            maxLength={150}
          />
          <Picker
            label="Estado"
            name="status"
            options={Object.fromEntries(Object.entries(statuses).slice(0, 5))}
            initial={filters.status}
          />
          <Field
            label="Origen o campaña"
            name="source"
            defaultValue={filters.source}
          />
          <Picker
            label="Agente"
            name="agentId"
            options={agents}
            initial={filters.agentId}
          />
          <Field
            label="Fecha de ingreso"
            type="date"
            name="date"
            defaultValue={filters.date}
          />
          <Picker
            label="Motivo de cierre"
            name="reason"
            options={reasons}
            initial={filters.reason}
          />
          <label className="flex h-9 items-center gap-2">
            <input
              type="checkbox"
              name="pending"
              value="all"
              defaultChecked={!!filters.pending}
            />
            Llamada pendiente
          </label>
          <div className="flex gap-2">
            <Button variant="dark" type="submit">
              Filtrar
            </Button>
            <Button
              onClick={(e) => {
                e.currentTarget.form?.reset()
                setResetKey((k) => k + 1)
                setFilters({})
              }}
            >
              Limpiar
            </Button>
          </div>
        </form>
      )}
      {error ? (
        <Button onClick={() => void refetch()}>
          Reintentar · {error.message}
        </Button>
      ) : data && total > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-600">
              <tr>
                {[
                  "Contacto",
                  "Origen e ingreso",
                  "Próxima llamada",
                  "Última comunicación",
                  "Intentos",
                  "Agente",
                  "Estado",
                ].map((h) => (
                  <th className="px-4 py-3 font-medium" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {data.items.map((p) => (
                <tr
                  key={p.id}
                  className="hover:bg-zinc-50 [&>td]:px-4 [&>td]:py-3"
                >
                  <td>
                    <Link
                      to={"/prospectos/" + p.id}
                      className="font-semibold hover:underline"
                    >
                      {p.full_name}
                    </Link>
                    <p className="text-xs text-zinc-500">{p.phone}</p>
                    {p.do_not_contact && (
                      <span className="text-xs text-red-700">No llamar</span>
                    )}
                  </td>
                  <td>
                    {p.source}
                    <p className="text-xs text-zinc-500">
                      {display(p.entry_date)}
                    </p>
                  </td>
                  <td
                    className={
                      p.scheduled_at &&
                      Date.parse(p.scheduled_at) < dataUpdatedAt
                        ? "text-amber-800"
                        : ""
                    }
                  >
                    {display(p.scheduled_at)}
                  </td>
                  <td>{display(p.last_contact)}</td>
                  <td>{p.attempts}</td>
                  <td>{p.agent ?? "Sin asignar"}</td>
                  <td>
                    <Status status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !isPending && (
          <p className="rounded-xl border bg-white p-5 text-zinc-500">
            {pending
              ? "Sin llamadas pendientes."
              : "No hay prospectos para esta búsqueda."}
          </p>
        )
      )}
      {(offset > 0 || total > PROSPECTS_PAGE_SIZE) && (
        <div className="flex items-center justify-end gap-3">
          <Button
            disabled={!offset}
            onClick={() => setFilters({ ...filters, offset: offset - PROSPECTS_PAGE_SIZE })}
          >
            Anterior
          </Button>
          {offset + 1}–{Math.min(offset + PROSPECTS_PAGE_SIZE, total)} de {total}
          <Button
            disabled={offset + PROSPECTS_PAGE_SIZE >= total}
            onClick={() => setFilters({ ...filters, offset: offset + PROSPECTS_PAGE_SIZE })}
          >
            Siguiente
          </Button>
        </div>
      )}
      {create && <Create close={() => setCreate(false)} />}
    </section>
  )
}
function Picker({
  initial,
  ...props
}: {
  initial?: string
  label: string
  name: string
  options: Record<string, string>
}) {
  const [value, set] = useState(initial ?? "all")
  return (
    <Choice
      {...props}
      options={{ all: "Todos", ...props.options }}
      value={value}
      onChange={set}
    />
  )
}
