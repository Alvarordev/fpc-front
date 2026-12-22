export const ALERT_TITLE_MIN_LENGTH = 3
export const ALERT_DESCRIPTION_MIN_LENGTH = 5

export function alertTextError(title: string | null | undefined, description: string | null | undefined): string | null {
  if ((title ?? "").trim().length < ALERT_TITLE_MIN_LENGTH) return "Escribe un título más claro"
  if ((description ?? "").trim().length < ALERT_DESCRIPTION_MIN_LENGTH) return "Detalla un poco más el problema"
  return null
}
