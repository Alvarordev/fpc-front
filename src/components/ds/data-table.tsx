import { useState } from "react"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Header,
  type SortingState,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { Button } from "./button"
import { EmptyState } from "./empty-state"

const PAGE_SIZE = 25

interface DataTableProps<TData> {
  data: TData[]
  columns: ColumnDef<TData, unknown>[]
  isLoading?: boolean
  manualPagination?: boolean
  onRowClick?: (row: TData) => void
  isRowClickable?: (row: TData) => boolean
  emptyTitle?: string
  emptyBody?: string
  emptyAction?: string
  onEmptyAction?: () => void
}

type ColumnMeta = { align?: "right" }

function columnAlign(column: { columnDef: { meta?: unknown } }) {
  return (column.columnDef.meta as ColumnMeta | undefined)?.align === "right"
}

function isRowAction(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("button, a, input, textarea, select, [role='menuitem']"))
}

export function DataTable<TData>({
  data,
  columns,
  isLoading,
  manualPagination = false,
  onRowClick,
  isRowClickable = () => true,
  emptyTitle = "Sin resultados",
  emptyBody = "No hay registros con estos criterios.",
  emptyAction,
  onEmptyAction,
}: DataTableProps<TData>) {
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
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination,
    initialState: { pagination: { pageSize: PAGE_SIZE } },
  })

  const rows = table.getRowModel().rows
  const total = data.length
  const { pageIndex, pageSize } = table.getState().pagination
  const first = total === 0 ? 0 : pageIndex * pageSize + 1
  const last = Math.min((pageIndex + 1) * pageSize, total)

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
                    className={cn("px-4 py-3 text-[13px] font-medium text-zinc-500", columnAlign(header.column) ? "text-right" : "text-left")}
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
                  <EmptyState title={emptyTitle} body={emptyBody} action={emptyAction} onAction={onEmptyAction} />
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const rowClick = onRowClick && isRowClickable(row.original) ? onRowClick : undefined
                return (
                <tr
                  key={row.id}
                  tabIndex={rowClick ? 0 : undefined}
                  className={cn(
                    "border-b border-zinc-100 transition-colors last:border-0 motion-reduce:transition-none",
                    rowClick && "cursor-pointer hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900",
                  )}
                  onClick={(event) => {
                    if (!rowClick || isRowAction(event.target)) return
                    rowClick(row.original)
                  }}
                  onKeyDown={(event) => {
                    if (!rowClick || event.target !== event.currentTarget) return
                    if (event.key !== "Enter" && event.key !== " ") return
                    event.preventDefault()
                    rowClick(row.original)
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className={cn("px-4 py-3 align-top text-sm text-zinc-900", columnAlign(cell.column) && "text-right")}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {!manualPagination && !isLoading && total > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3">
          <p className="text-[13px] text-zinc-500 tabular-nums">
            {first}–{last} de {total}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
              <ChevronLeft className="size-4" />
              Anterior
            </Button>
            <Button variant="outline" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
              Siguiente
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function ariaSort(sorted: false | "asc" | "desc"): "ascending" | "descending" | "none" | undefined {
  if (sorted === "asc") return "ascending"
  if (sorted === "desc") return "descending"
  return "none"
}

function SortHeader<TData>({ header }: { header: Header<TData, unknown> }) {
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
