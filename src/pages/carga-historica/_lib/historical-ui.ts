import { isLegacyHistoricalUi } from "@/lib/feature-flags"
import { EnrollmentShell as LegacyEnrollmentShell } from "@/legacy/enrolamiento/_components/enrollment-shell"
import { useEnrollmentStore as useLegacyEnrollmentStore } from "@/legacy/enrolamiento/_store/enrollment-store"
import { ClinicalDataTabs as LegacyClinicalSheet } from "@/legacy/ficha/clinical-data-tabs"
import { EnrollmentShell } from "@/pages/enrolamiento/_components/enrollment-shell"
import {
  useEnrollmentStore,
  type EnrollmentMode,
} from "@/pages/enrolamiento/_store/enrollment-store"
import { ClinicalSheet } from "@/pages/pacientes/[id]/seguimientos/_components/ficha/clinical-sheet"


export const HistoricalEnrollmentShell = isLegacyHistoricalUi
  ? LegacyEnrollmentShell
  : EnrollmentShell

export const HistoricalClinicalSheet = isLegacyHistoricalUi
  ? LegacyClinicalSheet
  : ClinicalSheet

type HistoricalEnrollmentStore = {
  resetEnrollment: () => void
  setEnrollmentMode: (mode: EnrollmentMode) => void
}

export const useHistoricalEnrollmentStore: <T>(
  selector: (state: HistoricalEnrollmentStore) => T,
) => T = isLegacyHistoricalUi ? useLegacyEnrollmentStore : useEnrollmentStore
