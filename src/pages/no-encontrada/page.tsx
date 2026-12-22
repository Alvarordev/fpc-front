import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ds/button"

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <main className="font-ds flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-zinc-500 ring-1 ring-zinc-200">
          404
        </span>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            No encontramos esta página
          </h1>
          <p className="text-sm text-zinc-500">
            La dirección no existe o cambió. Vuelve al inicio para seguir
            trabajando.
          </p>
        </div>
        <Button variant="dark" size="md" onClick={() => navigate("/")}>
          Volver al inicio
        </Button>
      </div>
    </main>
  )
}
