const months = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat("es-PE", { month: "long" }).format(
    new Date(2026, month, 1),
  ),
)

export function monthName(month: number) {
  return capitalize(months[month - 1])
}

export function periodTitle(
  period: "month" | "year",
  year: number,
  month: number,
) {
  return period === "month" ? `${monthName(month)} de ${year}` : `Año ${year}`
}

const FIRST_DASHBOARD_YEAR = 2015

export function yearOptions(selected: number, today = new Date()) {
  const current = today.getFullYear()
  const years = Array.from(
    { length: Math.max(current - FIRST_DASHBOARD_YEAR + 1, 1) },
    (_, index) => current - index,
  )
  if (!years.includes(selected)) years.push(selected)
  return years.sort((a, b) => b - a)
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
