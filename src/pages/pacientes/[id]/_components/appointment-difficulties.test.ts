import { expect, it } from "vitest"
import type { CatalogItem } from "@/api/catalogs"
import { difficultiesText } from "./appointment-difficulties"

const barriers = [
  { code: "FORGOT_APPOINTMENT", label: "Olvidó que tenía programada la cita" },
  { code: "NO_MONEY_TO_TRAVEL", label: "No pudo viajar por falta de dinero" },
  { code: "OTHER", label: "Otra" },
] as CatalogItem[]

it("guarda los nombres de las barreras marcadas", () => {
  expect(difficultiesText({ difficulties: "FORGOT_APPOINTMENT,NO_MONEY_TO_TRAVEL" }, barriers)).toBe(
    "Olvidó que tenía programada la cita; No pudo viajar por falta de dinero",
  )
})

it("reemplaza «Otra» por el detalle escrito", () => {
  expect(difficultiesText({ difficulties: "OTHER,FORGOT_APPOINTMENT", otherDifficulty: " Paro de transportistas " }, barriers)).toBe(
    "Paro de transportistas; Olvidó que tenía programada la cita",
  )
})

it("no envía dificultades si no se marcó ninguna", () => {
  expect(difficultiesText({}, barriers)).toBeUndefined()
})
