import { Plus, X } from "lucide-react"
import { SelectField } from "./form"
import { SearchSelect, type SearchOption } from "./search-select"

export function CatalogPicker({
  id,
  value,
  onChange,
  options,
  searchable,
  addLabel,
  onAdd,
  placeholder,
  disabled,
  onQueryChange,
  loading,
  onClear,
}: {
  id?: string
  value: string | null
  onChange: (value: string) => void
  options: SearchOption[]
  searchable?: boolean
  addLabel: string
  onAdd?: () => void
  placeholder?: string
  disabled?: boolean
  onQueryChange?: (query: string) => void
  loading?: boolean
  onClear?: () => void
}) {
  return (
    <div className="flex gap-2">
      <div className="min-w-0 flex-1">
        {searchable ? (
          <SearchSelect id={id} value={value} onChange={onChange} options={options} placeholder={placeholder} disabled={disabled} searchPlaceholder="Buscar" onQueryChange={onQueryChange} loading={loading} />
        ) : (
          <SelectField id={id} value={value} onChange={onChange} options={options} placeholder={placeholder} disabled={disabled} />
        )}
      </div>
      {onClear && value && (
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          aria-label="Quitar selección"
          title="Quitar selección"
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-white text-zinc-500 ring-1 ring-zinc-200 transition-[background-color,color,transform] hover:bg-zinc-50 hover:text-zinc-900 active:scale-[0.95] disabled:pointer-events-none disabled:opacity-50"
        >
          <X className="size-4" />
        </button>
      )}
      {onAdd && (
      <button
        type="button"
        onClick={onAdd}
        disabled={disabled}
        aria-label={addLabel}
        title={addLabel}
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-white text-zinc-600 ring-1 ring-zinc-200 transition-[background-color,color,transform] hover:bg-zinc-50 hover:text-zinc-900 active:scale-[0.95] disabled:pointer-events-none disabled:opacity-50"
      >
        <Plus className="size-4" />
      </button>
      )}
    </div>
  )
}
