import { useId } from "react"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { toLocalDateKey } from "@/lib/local-date"
import { statuses } from "./labels"

export function Choice({
  label,
  name,
  options,
  value,
  onChange,
  placeholder,
  required = false,
}: {
  label: string
  name: string
  options: Record<string, string>
  value?: string
  onChange?: (v: string) => void
  placeholder?: string
  required?: boolean
}) {
  const id = useId()
  const items = Object.entries(options).map(([value, label]) => ({
    value,
    label,
  }))
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="text-xs font-medium text-zinc-600">
        {label}
      </label>
      <Select
        name={name}
        items={items}
        required={required}
        value={value === undefined ? undefined : value || null}
        onValueChange={(v) => onChange?.(v ?? "")}
      >
        <SelectTrigger id={id} className="w-full bg-white">
          <SelectValue placeholder={placeholder ?? "Seleccionar"} />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
export function Field({
  label,
  ...props
}: React.ComponentProps<typeof Input> & { label: string }) {
  return (
    <label className="block min-w-0 space-y-1.5 text-xs font-medium text-zinc-600">
      <span>{label}</span>
      <Input
        {...props}
        className="bg-white text-sm font-normal text-zinc-900"
      />
    </label>
  )
}
export function Note({
  label,
  name,
  required = false,
}: {
  label: string
  name: string
  required?: boolean
}) {
  return (
    <label className="block space-y-1.5 text-xs font-medium text-zinc-600">
      <span>{label}</span>
      <Textarea
        name={name}
        required={required}
        maxLength={4000}
        className="min-h-20 bg-white text-sm font-normal text-zinc-900"
      />
    </label>
  )
}
export function Status({ status }: { status: string }) {
  const color =
    status === "ENROLLED"
      ? "bg-emerald-50 text-emerald-800"
      : status === "IN_CONTACT"
        ? "bg-blue-50 text-blue-800"
        : status === "RECEIVED"
          ? "bg-violet-50 text-violet-800"
          : "bg-zinc-100 text-zinc-700"
  return (
    <span
      className={
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap " +
        color
      }
    >
      {statuses[status]}
    </span>
  )
}
export function OriginFields({ blocked = false }: { blocked?: boolean }) {
  const id = useId()
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="entryDate"
          label="Fecha de ingreso"
          type="date"
          required
          defaultValue={toLocalDateKey()}
        />
        <Field
          name="source"
          label="Punto de ingreso"
          list={id}
          placeholder="Selecciona o escribe"
          maxLength={150}
          required
        />
        <datalist id={id}>
          {[
            "WhatsApp",
            "Llamada directa",
            "Referido por paciente",
            "Referido por voluntario",
            "Redes sociales de FPC",
            "Campaña de prevención",
            "Centro de salud u hospital",
            "FPC",
          ].map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <Note name="notes" label="Nota de ingreso" />
      {!blocked && (
        <Field
          label="Próxima llamada · hora de Lima (opcional)"
          name="scheduledAt"
          type="datetime-local"
        />
      )}
    </>
  )
}
