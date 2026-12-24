import { describe, expect, it } from "vitest"
import type { PatientHealthBackgroundAssessment } from "@/api/patients"
import { collectActiveComorbidities } from "../../_lib/active-comorbidities"
import { assessmentDraft } from "./health-background-draft"

function record(id: string, day: number, values: Partial<PatientHealthBackgroundAssessment>): PatientHealthBackgroundAssessment {
  return {
    id,
    createdAt: `2026-12-0${day}T12:00:00Z`,
    patientId: "patient",
    followUpId: `follow-up-${id}`,
    isSnapshot: false,
    hasPsychiatry: null,
    activeComorbidities: [],
    limitations: [],
    familyCancerHistory: [],
    ...values,
  }
}

const first = record("a", 1, {
  hasPsychiatry: false,
  activeComorbidities: [{ id: "co1", conditionName: "Asma", treatmentDescription: null, followUpSpecialty: null }],
  familyCancerHistory: [{ id: "family1", relationship: "Madre", cancerType: null }],
})
const second = record("b", 2, {
  limitations: [{ id: "l1", description: "Movilidad reducida", cause: "DIAGNOSIS" }],
})
const correction = record("c", 3, {
  isSnapshot: true,
  hasPsychiatry: false,
  activeComorbidities: [{ id: "co2", conditionName: "Asma leve", treatmentDescription: "Inhalador", followUpSpecialty: "Neumología" }],
  limitations: [{ id: "l2", description: "Dolor al caminar", cause: "TREATMENT" }],
  familyCancerHistory: [{ id: "family2", relationship: "Hermana", cancerType: "Mama" }],
})

describe("antecedentes del seguimiento", () => {
  it("reúne registros parciales anteriores sin reutilizar los identificadores de sus filas", () => {
    expect(assessmentDraft([first, second], false)).toEqual({
      baseAssessmentId: second.id,
      hasPsychiatry: false,
      activeComorbidities: [{ conditionName: "Asma" }],
      limitations: [{ description: "Movilidad reducida", cause: "DIAGNOSIS" }],
      familyCancerHistory: [{ relationship: "Madre" }],
    })
  })

  it("muestra la versión corregida en la ficha y en el resumen sin reactivar el nombre anterior", () => {
    const records = [first, correction, second]
    const draft = assessmentDraft(records, false)
    expect(draft.baseAssessmentId).toBe(correction.id)
    expect(draft.activeComorbidities).toEqual([{ conditionName: "Asma leve", treatmentDescription: "Inhalador", followUpSpecialty: "Neumología" }])
    expect(draft.limitations).toEqual([{ description: "Dolor al caminar", cause: "TREATMENT" }])
    expect(draft.familyCancerHistory).toEqual([{ relationship: "Hermana", cancerType: "Mama" }])
    expect(collectActiveComorbidities(records)).toEqual(correction.activeComorbidities)
  })

  it("conserva los registros parciales que llegaron después de la corrección", () => {
    const addition = record("d", 4, { familyCancerHistory: [{ id: "family3", relationship: "Padre", cancerType: "Próstata" }] })
    expect(assessmentDraft([first, second, correction, addition], false).familyCancerHistory).toEqual([
      { relationship: "Padre", cancerType: "Próstata" },
      { relationship: "Hermana", cancerType: "Mama" },
    ])
  })

  it("mantiene cada corrección en su fila aunque el servidor reordene las respuestas", () => {
    const siblings = [
      { id: "f2", relationship: "Hermano", cancerType: "Tiroides" },
      { id: "f1", relationship: "Hermano", cancerType: "Mama" },
    ]
    const a = record("v", 5, { familyCancerHistory: siblings })
    const b = record("v", 5, { familyCancerHistory: [...siblings].reverse() })
    expect(assessmentDraft([a], false)).toEqual(assessmentDraft([b], false))
    expect(assessmentDraft([a], false).familyCancerHistory).toHaveLength(2)
  })

  it("en carga histórica solo toma la evaluación del seguimiento seleccionado", () => {
    const draft = assessmentDraft([first], true)
    expect(draft.baseAssessmentId).toBeUndefined()
    expect(draft.familyCancerHistory).toEqual([{ relationship: "Madre" }])
  })
})
