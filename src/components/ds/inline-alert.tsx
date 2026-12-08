import { AlertTriangle, Info } from "lucide-react"
import { cn } from "@/lib/utils"

type InlineAlertTone = "danger" | "warning" | "neutral"

const TONES: Record<InlineAlertTone, { box: string; icon: string; aside: string }> = {
  danger: { box: "bg-red-50 text-red-800", icon: "text-red-600", aside: "text-red-700/70" },
  warning: { box: "bg-amber-50 text-amber-900", icon: "text-amber-600", aside: "text-amber-800/70" },
  neutral: { box: "bg-zinc-100 text-zinc-700", icon: "text-zinc-500", aside: "text-zinc-500" },
}

/**
 * Aviso en línea. `danger` para alertas abiertas; `warning` para algo que
 * revisar; `neutral` para un estado definitivo que solo hay que conocer (p. ej.
 * un paciente fallecido).
 */
export function InlineAlert({ tone = "danger", children, aside }: { tone?: InlineAlertTone; children: React.ReactNode; aside?: React.ReactNode }) {
  const t = TONES[tone]
  const Icon = tone === "neutral" ? Info : AlertTriangle
  return (
    <div className={cn("flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px]", t.box)}>
      <Icon className={cn("size-4 shrink-0", t.icon)} />
      <span className="flex-1">{children}</span>
      {aside && <span className={t.aside}>{aside}</span>}
    </div>
  )
}
