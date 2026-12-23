import type { PatientDetailsResponse } from "@/api/patients"
import { QuestionForm } from "@/components/ds/question-form"
import { is, multiValues, yes, type Group, type Values } from "@/components/ds/questions"
import { compact, fromBool, text, toBool, useAnswers } from "./answers"
import { SepaWorkshopFields } from "./sepa-workshop-fields"
import type { BenefitsDraft } from "../clinical-drafts"
import type { SheetTabProps } from "./sheet-types"

const gamOptions = [
  { value: "AURORA" as const, label: "GAM Aurora" },
  { value: "CEREZOS" as const, label: "GAM Cerezos" },
]
const channelOptions = [
  { value: "COMUNIDAD_SEPA" as const, label: "Comunidad SEPA" },
  { value: "SEPA_PREVENIMOS" as const, label: "SEPA Prevenimos" },
]

const serviceGroups: Group[] = [
  {
    title: "Transporte",
    questions: [
      { id: "transport", label: "¿Accedió al beneficio de traslado por gestión de SEPA?", type: "yesno", wide: true },
      { id: "transportProvider", label: "Proveedor de traslado", type: "select", catalog: "sepa_transport", showIf: yes("transport") },
      { id: "transportOther", label: "Otro proveedor de traslado", type: "text", showIf: (v) => yes("transport")(v) && is("transportProvider", "OTHER")(v) },
    ],
  },
  {
    title: "Albergue o alojamiento",
    questions: [
      { id: "shelter", label: "¿Accedió a un albergue por orientación de SEPA?", type: "yesno", wide: true },
      { id: "shelterProvider", label: "Albergue", type: "select", catalog: "sepa_shelter", showIf: yes("shelter") },
      { id: "shelterOther", label: "Otro albergue", type: "text", showIf: (v) => yes("shelter")(v) && is("shelterProvider", "OTHER")(v) },
    ],
  },
  {
    title: "Nutrición",
    questions: [
      { id: "guide", label: "¿Recibió guía alimentaria?", type: "yesno" },
      { id: "counseling", label: "¿Recibió asesoría nutricional?", type: "yesno" },
    ],
  },
]

const supportGroups: Group[] = [{
  title: "",
  questions: [{ id: "gam", label: "¿En qué GAM participa?", type: "multi", options: gamOptions, wide: true }],
}]

const whatsAppGroups: Group[] = [{
  title: "",
  questions: [
    { id: "joinedWhatsApp", label: "¿Se unió a nuestros canales de WhatsApp?", type: "yesno", wide: true },
    { id: "channels", label: "Canales de WhatsApp del paciente", type: "multi", options: channelOptions, showIf: yes("joinedWhatsApp"), wide: true },
    {
      id: "prevenimos",
      label: "¿Asistió a alguna campaña gratuita de prevención de cáncer o charla educativa compartida en SEPA Prevenimos?",
      type: "yesno",
      wide: true,
    },
  ],
}]

function initialValues(draft: BenefitsDraft | undefined, details: PatientDetailsResponse["details"]): Values {
  const channels = draft?.sepaWhatsAppChannels ?? details?.sepaWhatsAppChannels
  return compact({
    transport: fromBool(draft?.transportationViaSepa ?? details?.transportationViaSepa),
    transportProvider: draft?.transportationSepaProvider ?? details?.transportationSepaProvider,
    transportOther: draft?.transportationSepaProviderOther ?? details?.transportationSepaProviderOther,
    shelter: fromBool(draft?.shelterViaSepa ?? details?.shelterViaSepa),
    shelterProvider: draft?.shelterSepaProvider ?? details?.shelterSepaProvider,
    shelterOther: draft?.shelterSepaProviderOther ?? details?.shelterSepaProviderOther,
    guide: fromBool(draft?.receivedNutritionGuide ?? details?.receivedNutritionGuide),
    counseling: fromBool(draft?.receivedNutritionCounseling ?? details?.receivedNutritionCounseling),
    gam: (draft?.sepaSupportGroups ?? details?.sepaSupportGroups)?.join(","),
    joinedWhatsApp: draft?.sepaWhatsAppChannelsPending ? "yes" : channels ? fromBool(channels.length > 0) : null,
    channels: channels?.join(","),
    prevenimos: fromBool(draft?.attendedSepaPrevenimosActivity ?? details?.attendedSepaPrevenimosActivity),
  })
}

function benefitPatch(v: Values, changed: string): BenefitsDraft {
  switch (changed) {
    case "transport":
    case "transportProvider":
    case "transportOther":
      return {
        transportationViaSepa: toBool(v.transport),
        transportationSepaProvider: yes("transport")(v) ? text(v.transportProvider) : undefined,
        transportationSepaProviderOther: yes("transport")(v) && v.transportProvider === "OTHER" ? text(v.transportOther) : undefined,
      }
    case "shelter":
    case "shelterProvider":
    case "shelterOther":
      return {
        shelterViaSepa: toBool(v.shelter),
        shelterSepaProvider: yes("shelter")(v) ? text(v.shelterProvider) : undefined,
        shelterSepaProviderOther: yes("shelter")(v) && v.shelterProvider === "OTHER" ? text(v.shelterOther) : undefined,
      }
    case "guide": return { receivedNutritionGuide: toBool(v.guide) }
    case "counseling": return { receivedNutritionCounseling: toBool(v.counseling) }
    case "gam": return { sepaSupportGroups: gamOptions.map(({ value }) => value).filter((value) => multiValues(v.gam).includes(value)) }
    case "joinedWhatsApp":
    case "channels": {
      const channels = channelOptions.map(({ value }) => value).filter((value) => multiValues(v.channels).includes(value))
      const joined = yes("joinedWhatsApp")(v)
      return { sepaWhatsAppChannels: joined ? channels : [], sepaWhatsAppChannelsPending: joined && channels.length === 0 }
    }
    case "prevenimos": return { attendedSepaPrevenimosActivity: toBool(v.prevenimos) }
    default: return {}
  }
}

export function BeneficiosTab({ drafts, onDraftsChange, patient, followUpId, distressScore }: SheetTabProps & {
  patient: PatientDetailsResponse
  followUpId?: string
  distressScore: number | null
}) {
  const details = patient.details
  const responses = patient.sepaWorkshopResponses ?? []
  const { values, answer } = useAnswers(
    () => initialValues(drafts.benefits, details),
    (v, changed) => onDraftsChange((prev) => ({ ...prev, benefits: { ...prev.benefits, ...benefitPatch(v, changed) } })),
  )

  return (
    <div className="space-y-6">
      <QuestionForm groups={serviceGroups} values={values} onChange={answer} />
      <section className="space-y-4 border-t border-zinc-100 pt-5">
        <h4 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Psicooncología</h4>
        <dl>
          <dt className="text-[13px] text-zinc-600">Termómetro de malestar emocional (enrolamiento)</dt>
          <dd className="mt-0.5 text-sm font-medium">{distressScore === null ? "Sin registrar" : `${distressScore} de 10`}</dd>
        </dl>
        <QuestionForm groups={supportGroups} values={values} onChange={answer} />
      </section>
      <SepaWorkshopFields
        saved={responses.find((response) => response.followUpId === followUpId)}
        previous={responses.filter((response) => response.followUpId !== followUpId)}
        draft={drafts.benefits?.sepaWorkshopResponse}
        legacy={{ attended: details?.attendedEducationalTalk, date: details?.attendedEducationalTalkAt }}
        onChange={(response) => onDraftsChange((prev) => ({ ...prev, benefits: { ...prev.benefits, sepaWorkshopResponse: response } }))}
      />
      <section className="space-y-4 border-t border-zinc-100 pt-5">
        <h4 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Canales de WhatsApp</h4>
        <QuestionForm groups={whatsAppGroups} values={values} onChange={answer} />
        {drafts.benefits?.sepaWhatsAppChannelsPending && <p className="text-[13px] text-zinc-600">Selecciona al menos un canal.</p>}
      </section>
    </div>
  )
}
