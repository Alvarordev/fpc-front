import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ds/button"

export function IncidentPagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (page === 1 && pages === 1) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px] text-zinc-600">
      <span>Página {Math.min(page, pages)} de {pages}</span>
      <div className="flex gap-2">
        <Button icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(Math.min(page - 1, pages))}>Anterior</Button>
        <Button icon={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)}>Siguiente</Button>
      </div>
    </div>
  )
}
