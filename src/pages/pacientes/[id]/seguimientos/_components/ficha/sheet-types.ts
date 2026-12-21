import type { ClinicalDrafts } from "../clinical-drafts"

export type SheetTabProps = {
  drafts: ClinicalDrafts
  onDraftsChange: (updater: (prev: ClinicalDrafts) => ClinicalDrafts) => void
}
