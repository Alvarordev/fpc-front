import type { Group, Option, Values } from "@/components/ds/questions"

export function categoriaGroups(options: Option[]): Group[] {
  return [
    {
      title: "Perfil clínico",
      questions: [
        {
          id: "categoria",
          label: "Categorización",
          type: "select",
          required: true,
          wide: true,
          placeholder: "Seleccionar...",
          options: options.filter((option) => option.value !== "ANNUAL_CHECKUP"),
          hint: "La subcategoría se calcula con los tratamientos y con la respuesta a «Actualmente, ¿está recibiendo algún tratamiento médico?»: si es Sí, queda en tratamiento activo. Si no coincide con el caso, cámbiala después en Editar perfil.",
        },
      ],
    },
  ]
}

export function validateCategoria(values: Values): string | null {
  return values.categoria ? null : "Selecciona una categoría clínica."
}
