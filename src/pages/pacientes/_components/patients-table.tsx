import { useState } from "react"
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Header,
  type SortingState,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ds/button"
import { EmptyState } from "@/components/ds/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { PatientListItem } from "@/api/patients"

interface PatientsPagination {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

interface PatientsTableProps {
  data: PatientListItem[]
  columns: ColumnDef<PatientListItem, unknown>[]
  pagination: PatientsPagination
  isLoading?: boolean
  onRowClick?: (patient: PatientListItem) => void
  emptyTitle?: string
  emptyBody?: string
}

function isRowAction(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("button, a, input, textarea, select, [role='menuitem']"))
}

function ariaSort(sorted: false | "asc" | "desc"): "ascending" | "descending" | "none" {
  if (sorted === "asc") return "ascending"
  if (sorted === "desc") return "descending"
  return "none"
}

export function PatientsTable({
  data,
  columns,
  pagination,
  isLoading,
  onRowClick,
  emptyTitle = "Sin pacientes",
  emptyBody = "No hay pacientes con estos criterios.",
}: PatientsTableProps) {
  "use no memo"
  const [sorting, setSorting] = useState<SortingState>([])
  // eslint-disable-next-line react-hooks/incompatible-library -- useReactTable no se puede memoizar
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    defaultColumn: { enableSorting: false },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  const rows = table.getRowModel().rows

  return (
    <div className="overflow-hidden rounded-[20px] border border-zinc-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-zinc-200">
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort(header.column.getIsSorted())}
                    className="px-4 py-3 text-left text-[13px] font-medium text-zinc-500"
                  >
                    {header.isPlaceholder ? null : <SortHeader header={header} />}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <tr key={`sk-${index}`} className="border-b border-zinc-100 last:border-0">
                  {columns.map((_, cell) => (
                    <td key={`sk-${index}-${cell}`} className="px-4 py-3">
                      <Skeleton className="h-4 w-full max-w-36 rounded-md bg-zinc-100" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-4">
                  <EmptyState title={emptyTitle} body={emptyBody} />
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={cn(
                    "border-b border-zinc-100 transition-colors last:border-0 motion-reduce:transition-none",
                    onRowClick && "cursor-pointer hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900",
                  )}
                  onClick={(event) => {
                    if (!onRowClick || isRowAction(event.target)) return
                    onRowClick(row.original)
                  }}
                  onKeyDown={(event) => {
                    if (!onRowClick || event.target !== event.currentTarget) return
                    if (event.key !== "Enter" && event.key !== " ") return
                    event.preventDefault()
                    onRowClick(row.original)
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-top text-sm text-zinc-900">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isLoading && pagination.total > 0 && <PatientsPager {...pagination} />}
    </div>
  )
}

function PatientsPager({ page, pageSize, total, onPageChange }: PatientsPagination) {
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  return (
    <div className="flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3">
      <p className="text-[13px] text-zinc-500 tabular-nums">
        {first}–{last} de {total}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="size-4" />
          Anterior
        </Button>
        <Button variant="outline" disabled={last >= total} onClick={() => onPageChange(page + 1)}>
          Siguiente
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}

function SortHeader({ header }: { header: Header<PatientListItem, unknown> }) {
  const label = flexRender(header.column.columnDef.header, header.getContext())
  if (!header.column.getCanSort()) return label

  const sorted = header.column.getIsSorted()
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown

  return (
    <button
      type="button"
      onClick={header.column.getToggleSortingHandler()}
      className="inline-flex items-center gap-1 rounded-md text-[13px] font-medium text-zinc-500 transition-colors hover:text-zinc-800 motion-reduce:transition-none"
    >
      {label}
      <Icon className={cn("size-3.5", sorted ? "text-zinc-700" : "text-zinc-300")} />
    </button>
  )
}
