const HISTORICAL_UI: "legacy" | "new" =
  import.meta.env.VITE_HISTORICAL_UI === "new" ? "new" : "legacy"

export const isLegacyHistoricalUi = HISTORICAL_UI === "legacy"
