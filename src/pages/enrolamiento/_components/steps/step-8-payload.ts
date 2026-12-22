import type { CreateEnrollmentInput } from "@/api/enrollments"
import type { CreateHistoricalEnrollmentInput } from "@/api/historical-records"
import {
  getEnrollmentComments,
  type CompanionDraft,
  type CategoriaClinica,
  type EnrollmentDraft,
} from "../../_store/enrollment-store"
import { UNKNOWN_BIRTH_DEPARTMENT } from "@/types"
import { getAge } from "@/lib/patient-age"
import { toDurationInput } from "@/types/duration"
import { fixedWaitTime } from "@/types/wait-time-recall"
import { housingPayloadFields } from "../../_utils/address-housing"
import type { EnrollmentContactSource } from "@/types"
import { enrollmentContacts } from "../../_utils/contacts"
import { firstTreatmentPayload } from "../../_utils/first-treatment"
import { toLocalDateKey } from "@/lib/local-date"
import { validateAtencion } from "./atencion/validate"
import { endsBeforeStart } from "./cierre/config"

interface BaseBuildEnrollmentPayloadOptions {
  draft: EnrollmentDraft
  agentId: string
  categoriaClinica: CategoriaClinica
  today?: string
}

interface OperationalBuildEnrollmentPayloadOptions extends BaseBuildEnrollmentPayloadOptions {
  historical?: false
}

interface HistoricalBuildEnrollmentPayloadOptions extends BaseBuildEnrollmentPayloadOptions {
  historical: true
  historicalEnrollmentDate: string
  historicalFollowUpStatus?: CreateHistoricalEnrollmentInput["followUp"]["status"]
}

interface BuildEnrollmentPayloadOptions extends BaseBuildEnrollmentPayloadOptions {
  historical?: boolean
  historicalEnrollmentDate?: string
  historicalFollowUpStatus?: CreateHistoricalEnrollmentInput["followUp"]["status"]
}

function value(value: string | null | undefined) {
  return value?.trim() || undefined
}

function localDateTime(
  date: string,
  time: string | undefined,
  historical = false,
) {
  if (!time) return undefined
  const normalizedTime = time.length === 5 ? `${time}:00` : time
  return new Date(
    historical
      ? `${date}T${normalizedTime}-05:00`
      : `${date}T${normalizedTime}`,
  ).toISOString()
}

function duration(value: Parameters<typeof toDurationInput>[0], field: string) {
  if (!value || Object.keys(value).length === 0 || value.valueMin === undefined)
    return undefined
  const result = toDurationInput(value)
  if (!result) throw new Error(`Completa correctamente: ${field}`)
  return result
}

export function contactPerson(person: CompanionDraft) {
  const fullName = value(person.fullName)
  const primaryPhone = value(person.primaryPhone)
  const relationship = value(person.relationship)
  if (!fullName || !primaryPhone || !relationship)
    throw new Error("Completa nombre, parentesco y teléfono del contacto")
  return {
    fullName,
    primaryPhone,
    secondaryPhone: value(person.secondaryPhone),
    dni: value(person.dni),
    birthDate: value(person.birthDate),
    gender: value(person.gender),
    hasWhatsapp: person.hasWhatsapp,
    relationship,
    isCaregiver: person.isCaregiver === true,
  }
}

export function buildEnrollmentPayload(
  options: HistoricalBuildEnrollmentPayloadOptions,
): CreateHistoricalEnrollmentInput
export function buildEnrollmentPayload(
  options: OperationalBuildEnrollmentPayloadOptions,
): CreateEnrollmentInput
export function buildEnrollmentPayload({
  draft,
  agentId,
  categoriaClinica,
  today = toLocalDateKey(),
  historical = false,
  historicalEnrollmentDate,
  historicalFollowUpStatus,
}: BuildEnrollmentPayloadOptions):
  | CreateEnrollmentInput
  | CreateHistoricalEnrollmentInput {
  const meta = draft.enrollmentMetadata
  const comments = getEnrollmentComments(meta)
  const healthPhase = categoriaClinica
  if (!healthPhase) {
    throw new Error("Selecciona una categoría clínica")
  }
  const effectiveHistoricalDate = historical
    ? historicalEnrollmentDate
    : undefined
  if (historical && !effectiveHistoricalDate) {
    throw new Error("Indica la fecha del enrolamiento histórico")
  }
  if (historical && effectiveHistoricalDate! > today) {
    throw new Error("La fecha real de enrolamiento no puede ser futura")
  }
  if (endsBeforeStart(meta.startTime, meta.endTime)) {
    throw new Error("La hora de fin debe ser posterior a la hora de inicio")
  }
  const effectiveEventDate = effectiveHistoricalDate ?? today
  const isFamily = meta.affiliationType === "FAMILY"
  const patientAge = getAge(
    draft.patientData.birthDate,
    new Date(`${today}T12:00:00`),
  )
  const isMinorPatient = patientAge !== null && patientAge < 18
  const callerIsComplete = Boolean(
    value(draft.companion.fullName) &&
    value(draft.companion.primaryPhone) &&
    value(draft.companion.relationship),
  )
  const primaryContactSource =
    draft.primaryContactSource ??
    (isMinorPatient
      ? callerIsComplete
        ? "CALLER"
        : undefined
      : isFamily && callerIsComplete
        ? "CALLER"
        : "PATIENT")
  if (!primaryContactSource) {
    throw new Error("Selecciona un contacto principal")
  }
  if (
    primaryContactSource === "PATIENT" &&
    !value(draft.patientData.primaryPhone)
  ) {
    throw new Error("Completa el teléfono principal del paciente")
  }
  if (isMinorPatient && primaryContactSource === "PATIENT") {
    throw new Error(
      "Un paciente menor debe tener un acompañante como contacto principal",
    )
  }
  if (primaryContactSource === "CALLER" && !callerIsComplete) {
    throw new Error("Completa los datos de quien llama")
  }
  const atencionError = validateAtencion(draft, healthPhase)
  if (atencionError) throw new Error(atencionError)
  const diagnosisDrafts =
    healthPhase === "CANCER_DIAGNOSIS" ? draft.diagnoses : []
  const diagnosisPayloads = diagnosisDrafts.map((diagnosis, index) => {
    return {
      clientRef: diagnosis.draftId,
      attendingConsultations: diagnosis.attendingConsultations,
      notAttendingConsultationsNote:
        diagnosis.attendingConsultations === false
          ? value(diagnosis.notAttendingConsultationsNote)
          : undefined,
      mode: "PARALLEL" as const,
      diagnosis: diagnosis.diagnosis.trim(),
      specificDiagnosis: value(diagnosis.specificDiagnosis),
      cancerStage: diagnosis.cancerStage ?? undefined,
      diagnosisDate: value(diagnosis.diagnosisDate),
      firstSymptomsDate: value(diagnosis.firstSymptomsDate),
      healthCenterId: value(diagnosis.healthCenterId),
      referredHealthCenterId: value(diagnosis.referredHealthCenterId),
      hasReferral: diagnosis.hasReferral ?? undefined,
      currentCareHealthCenterId: value(diagnosis.currentCareHealthCenterId),
      ...(diagnosis.hasReferral === true ? {
        referralDate: value(diagnosis.referralDate),
        referralOriginHealthCenterId: value(diagnosis.referralOriginHealthCenterId),
      } : {}),
      ...(diagnosis.hasReferral === false ? {
        noReferralNote: value(diagnosis.noReferralNote),
      } : {}),
      diagnosisSpecialty: value(diagnosis.diagnosisSpecialty),
      symptomLeadingToCheckup: value(diagnosis.symptomLeadingToCheckup),
      diseaseEvolution: value(diagnosis.diseaseEvolution),
      waitTimeForDiagnosis:
        (diagnosis.remembersWaitTimeForDiagnosis ?? true) === false
          ? fixedWaitTime(diagnosis.waitTimeRecall)
          : diagnosis.waitTimeForDiagnosisManuallyEdited
            ? duration(
                diagnosis.waitTimeForDiagnosis,
                `tiempo de espera para el diagnóstico ${index + 1}`,
              )
            : diagnosis.firstSymptomsDate && diagnosis.diagnosisDate
              ? undefined
              : duration(
                  diagnosis.waitTimeForDiagnosis,
                  `tiempo de espera para el diagnóstico ${index + 1}`,
                ),
      hasMedicalReport: diagnosis.hasMedicalReport ?? undefined,
    }
  })
  const treatmentDrafts =
    healthPhase === "CANCER_DIAGNOSIS" &&
    meta.currentlyReceivingTreatment !== false
      ? draft.treatments
      : []
  const treatmentPayloads = treatmentDrafts.map((treatment, index) => {
    const treatmentType = value(treatment.treatmentType)!
    const isSurgery = treatmentType === "CIRUGIA"
    const isChemotherapy = treatmentType === "QUIMIOTERAPIA"
    const treatmentStartDate = value(treatment.startDate)
    const treatmentEndDate = value(treatment.endDate)
    const isReferred = treatment.isReferred ?? false
    const medications = (treatment.medications ?? []).map(
      (medication, medicationIndex) => {
        return {
          name: value(medication.name)!,
          doseAmount: medication.doseAmount,
          doseUnit: medication.doseUnit,
          doseDescription: value(medication.doseDescription),
          route: medication.route,
          frequency: duration(
            medication.frequency,
            `frecuencia del medicamento ${medicationIndex + 1} del tratamiento ${index + 1}`,
          ),
          startDate: value(medication.startDate),
          endDate: value(medication.endDate),
          isActive: medication.isActive,
          notes: value(medication.notes),
        }
      },
    )
    return {
      diagnosisRef: treatment.diagnosisRef,
      treatmentType,
      treatmentFrequency: duration(
        treatment.treatmentFrequency,
        `frecuencia del tratamiento ${index + 1}`,
      ),
      isReferred,
      sourceHealthCenterId: treatment.sourceHealthCenterId,
      receivingHealthCenterId: treatment.receivingHealthCenterId,
      startDate: treatmentStartDate,
      endDate: treatmentEndDate,
      notReceivingReason: value(treatment.notReceivingReason),
      ...(isSurgery ? { operationName: value(treatment.operationName) } : {}),
      ...(isChemotherapy
        ? { chemotherapyRoute: value(treatment.chemotherapyRoute) }
        : {}),
      treatmentSituation: treatment.treatmentSituation ?? undefined,
      ...(treatment.treatmentSituation === "ABANDONADO"
        ? {
            treatmentAbandonmentReason: value(
              treatment.treatmentAbandonmentReason,
            ),
          }
        : {}),
      ...(treatment.treatmentSituation === "SUSPENDIDO"
        ? {
            interruptionReason: treatment.interruptionReason,
            ...(treatment.interruptionReason === "OTHER"
              ? {
                  interruptionReasonOther: value(
                    treatment.interruptionReasonOther,
                  ),
                }
              : {}),
          }
        : {}),
      hasLatestPrescription: treatment.hasLatestPrescription,
      latestPrescriptionDate: value(treatment.latestPrescriptionDate),
      ...(medications.length ? { medications } : {}),
    }
  })
  const hasDiagnosis = diagnosisPayloads.length > 0
  const hasTreatment = treatmentPayloads.length > 0
  const consultationStatus = draft.symptomReport.consultationStatus ?? undefined
  const symptom = draft.symptomReport
  const nonOncologicalDiagnosis = value(symptom.nonOncologicalDiagnosis)
    ?? (symptom.isNonOncologicalDiagnosis ? value(symptom.reportedDiagnosis) : undefined)
  const suspectedDiagnosis = value(symptom.suspectedDiagnosis)
  const nonOncologicalDiagnosisDate = nonOncologicalDiagnosis ? value(symptom.nonOncologicalDiagnosisDate) : undefined
  const suspectedDiagnosisDate = suspectedDiagnosis ? value(symptom.suspectedDiagnosisDate) : undefined
  const reportedDiagnosis = symptom.isNonOncologicalDiagnosis
    ? undefined
    : value(symptom.reportedDiagnosis)
  const consultations = diagnosisDrafts.map((diagnosis) => {
    if (!diagnosis.attendingConsultations) return undefined
    const appointment = draft.medicalAppointments.find(
      (item) => item.diagnosisRef === diagnosis.draftId,
    )
    return { diagnosisRef: diagnosis.draftId, appointment: appointment! }
  })
  const appointments = consultations.filter(
    (item): item is NonNullable<typeof item> => Boolean(item),
  )
  if (
    healthPhase === "SIGNS_AND_SYMPTOMS" &&
    symptom.hasMedicalConsultation === true &&
    symptom.diagnosisSearchDuration?.valueMin !== undefined &&
    !duration(
      symptom.diagnosisSearchDuration,
      "tiempo de espera o búsqueda del diagnóstico",
    )
  )
    throw new Error(
      "Completa correctamente el tiempo de espera o búsqueda del diagnóstico",
    )
  const addresses = draft.addresses
    .map((address) => {
      const { asksAddress, fields } = housingPayloadFields(address)
      return {
        type: address.type,
        isPrimary: address.isPrimary ?? true,
        address: asksAddress ? value(address.address) : undefined,
        district: asksAddress ? value(address.district) : undefined,
        province: asksAddress ? value(address.province) : undefined,
        department: asksAddress ? address.department : undefined,
        ...fields,
        dniMatchesAddress: address.dniMatchesAddress,
        validFrom: value(address.validFrom),
        validTo: value(address.validTo),
      }
    })
    .filter(
      (address) =>
        address.address ||
        address.district ||
        address.province ||
        address.department ||
        address.locationUrl ||
        address.locationShareStatus ||
        address.housingType ||
        address.dniMatchesAddress !== undefined,
    )
  const talks = draft.familyPreventionTalkInterests
    .filter((item) => value(item.talk) && value(item.familyMemberName))
    .map((item) => ({
      talk: item.talk.trim(),
      familyMemberName: item.familyMemberName.trim(),
      familyMemberPhone: value(item.familyMemberPhone),
      familyMemberEmail: value(item.familyMemberEmail),
    }))
  const psychooncologySupport = draft.psychooncologySupportAssessment
  const hasPsychooncologySupportResponse =
    (meta.affiliationType === "PATIENT" || historical) &&
    healthPhase === "CANCER_DIAGNOSIS" &&
    (typeof psychooncologySupport.excessiveWorry === "boolean" ||
      psychooncologySupport.emotionalDistressScore !== undefined ||
      psychooncologySupport.preferredModality !== undefined)
  const linked = enrollmentContacts(
    draft,
    primaryContactSource as EnrollmentContactSource,
    callerIsComplete,
  )
  const contacts = linked.contacts.map((contact) =>
    contact.person
      ? { ...contact, person: contactPerson(contact.person) }
      : contact,
  )
  const hasCaller =
    isFamily ||
    linked.callerIsContact ||
    (callerIsComplete && draft.companion.isCaregiver === true)
  if (hasCaller && !callerIsComplete)
    throw new Error("Completa los datos de quien llama")

  const payload = {
    ...(draft.patientId ? { patientId: draft.patientId } : {}),
    ...(!historical && draft.prospectReferralId ? { prospectReferralId: draft.prospectReferralId } : {}),
    patient: {
      fullName: draft.patientData.fullName.trim(),
      ...(value(draft.patientData.primaryPhone)
        ? { primaryPhone: value(draft.patientData.primaryPhone) }
        : {}),
      secondaryPhone: value(draft.patientData.secondaryPhone),
      email: value(draft.patientData.email),
      ...(value(draft.patientData.dni)
        ? {
            documentType: draft.patientData.documentType ?? "DNI",
            dni: value(draft.patientData.dni),
          }
        : {}),
      birthDate: value(draft.patientData.birthDate),
      gender: value(draft.patientData.gender),
      hasWhatsapp: draft.patientData.hasWhatsapp,
    },
    followUp: {
      type: "CALL",
      agentId,
      notes: comments,
      completedAt: localDateTime(effectiveEventDate, meta.endTime, historical),
      ...(historical
        ? {
            status: historicalFollowUpStatus ?? "COMPLETED",
            scheduledOn: effectiveHistoricalDate,
            completedOn: effectiveHistoricalDate,
          }
        : {}),
    },
    affiliationType: isFamily ? "FAMILY_FRIEND" : "SELF",
    healthPhase,
    ...(hasCaller
      ? {
          companion: {
            fullName: draft.companion.fullName.trim(),
            primaryPhone: draft.companion.primaryPhone.trim(),
            secondaryPhone: value(draft.companion.secondaryPhone),
            dni: value(draft.companion.dni),
            birthDate: value(draft.companion.birthDate),
            gender: value(draft.companion.gender),
            hasWhatsapp: draft.companion.hasWhatsapp,
            relationship: value(draft.companion.relationship),
            isPrimaryInformant: isFamily,
            isPrimaryContact: false,
            isCaregiver: draft.companion.isCaregiver === true,
          },
        }
      : {}),
    contacts,
    details: {
      birthDepartment:
        draft.details.birthCountry ||
        draft.details.birthDepartment === UNKNOWN_BIRTH_DEPARTMENT
          ? undefined
          : value(draft.details.birthDepartment),
      birthCountry: value(draft.details.birthCountry),
      primaryHealthCenterId: value(draft.details.primaryHealthCenterId),
      travelTimeToHospital: duration(
        draft.details.travelTimeToHospital,
        "tiempo de viaje al hospital",
      ),
      zoneType: value(draft.details.zoneType),
      educationLevel: draft.details.educationLevel ?? undefined,
      nativeLanguage: value(draft.details.nativeLanguage),
      requiresTranslation: draft.details.requiresTranslation ?? undefined,
      isWorking: draft.details.isWorking ?? undefined,
    },
    ...(draft.insurance.insuranceType &&
    draft.insurance.insuranceType !== "NONE"
      ? {
          insurance: {
            insuranceType: draft.insurance.insuranceType,
            epsProvider: draft.insurance.epsProvider ?? undefined,
          },
        }
      : {}),
    ...(draft.insurance.insuranceType === "NONE" &&
    draft.sisAffiliation.canAffiliate !== undefined
      ? {
          sisAffiliation: {
            canAffiliate: draft.sisAffiliation.canAffiliate,
            expectedDate: value(draft.sisAffiliation.expectedDate),
            cantAffiliateReason: value(
              draft.sisAffiliation.cantAffiliateReason,
            ),
          },
        }
      : {}),
    ...(hasDiagnosis ? { diagnoses: diagnosisPayloads } : {}),
    ...(hasTreatment ? { treatments: treatmentPayloads } : {}),
    ...(addresses.length ? { addresses } : {}),
    ...(appointments.length
      ? {
          medicalAppointments: appointments.map(
            ({ diagnosisRef, appointment: appointmentToSend }) => ({
              diagnosisRef,
              specialty: value(appointmentToSend.specialty)!,
              healthCenterId: value(appointmentToSend.healthCenterId),
              appointmentDate: value(appointmentToSend.appointmentDate),
              nextAppointmentDate: value(appointmentToSend.nextAppointmentDate),
              nextAppointmentSpecialty: value(
                appointmentToSend.nextAppointmentSpecialty,
              ),
              ...(consultationStatus === "ATTENDED"
                ? {
                    hasReferralSheet:
                      appointmentToSend.hasReferralSheet ?? undefined,
                    referredTo: value(appointmentToSend.referredTo),
                    referralNotProvidedReason: value(
                      appointmentToSend.referralNotProvidedReason,
                    ),
                  }
                : {}),
              difficulties: value(appointmentToSend.difficulties),
              isFirstConsultation:
                consultationStatus === "ATTENDED"
                  ? true
                  : consultationStatus === "SCHEDULED"
                    ? false
                    : (appointmentToSend.isFirstConsultation ?? undefined),
            }),
          ),
        }
      : {}),
    ...(healthPhase === "SIGNS_AND_SYMPTOMS" &&
    draft.symptomReport.hasDiscomfort !== undefined
      ? {
          symptomReport: {
            hasDiscomfort: symptom.hasDiscomfort,
            ...(symptom.hasDiscomfort === false
              ? {
                  checkupMotivation: value(symptom.checkupMotivation)!,
                }
              : {}),
            ...(symptom.hasDiscomfort === true &&
            value(symptom.signsAndSymptoms)
              ? {
                  signsAndSymptoms: value(symptom.signsAndSymptoms)!,
                }
              : {}),
            hasMedicalConsultation: symptom.hasMedicalConsultation,
            ...(symptom.hasMedicalConsultation === false
              ? {
                  noMedicalConsultationReason: value(
                    symptom.noMedicalConsultationReason,
                  )!,
                }
              : {
                  healthCenterId: value(symptom.healthCenterId)!,
                  specialty: value(symptom.specialty)!,
                  ...(value(symptom.firstConsultationDate)
                    ? {
                        firstConsultationDate: value(
                          symptom.firstConsultationDate,
                        )!,
                      }
                    : {}),
                  appointmentGranted: symptom.appointmentGranted!,
                  ...(symptom.appointmentGranted === true
                    ? {
                        grantedAppointmentDate: value(
                          symptom.grantedAppointmentDate,
                        )!,
                      }
                    : {
                        appointmentNotGrantedReason: value(
                          symptom.appointmentNotGrantedReason,
                        )!,
                      }),
                  ...(symptom.diagnosisSearchDuration?.valueMin !== undefined
                    ? {
                        diagnosisSearchDuration: duration(
                          symptom.diagnosisSearchDuration,
                          "tiempo de espera o búsqueda del diagnóstico",
                        ),
                      }
                    : {}),
                  hasReferral: symptom.hasReferral,
                  ...(symptom.hasReferral === true
                    ? {
                        referredHealthCenterId: value(
                          symptom.referredHealthCenterId,
                        )!,
                      }
                    : symptom.hasReferral === false
                      ? {
                          referralNotProvidedReason: value(
                            symptom.referralNotProvidedReason,
                          )!,
                        }
                      : {}),
                  hasReceivedDiagnosis: symptom.hasReceivedDiagnosis,
                  ...(symptom.hasReceivedDiagnosis === true
                    ? {
                        ...(reportedDiagnosis ? { reportedDiagnosis } : {}),
                        ...(nonOncologicalDiagnosis ? { nonOncologicalDiagnosis, nonOncologicalDiagnosisDate } : {}),
                        ...(suspectedDiagnosis ? { suspectedDiagnosis, suspectedDiagnosisDate } : {}),
                      }
                    : {}),
                  ...(value(symptom.nextConsultationDate)
                    ? {
                        nextConsultationDate: value(
                          symptom.nextConsultationDate,
                        )!,
                        nextConsultationSpecialty: value(
                          symptom.nextConsultationSpecialty,
                        )!,
                        ...(value(symptom.nextConsultationNote)
                          ? {
                              nextConsultationNote: value(
                                symptom.nextConsultationNote,
                              )!,
                            }
                          : {}),
                      }
                    : {}),
                }),
            ...(typeof symptom.isReceivingReportedTreatment === "boolean"
              ? {
                  isReceivingReportedTreatment:
                    symptom.isReceivingReportedTreatment,
                  ...(symptom.isReceivingReportedTreatment === true
                    ? {
                        reportedTreatment: value(symptom.reportedTreatment)!,
                        reportedTreatmentFrequency: duration(
                          symptom.reportedTreatmentFrequency,
                          "frecuencia del tratamiento informado",
                        ),
                      }
                    : {
                        notReceivingTreatmentReason: value(
                          symptom.notReceivingTreatmentReason,
                        ),
                      }),
                }
              : {}),
          },
        }
      : {}),
    ...(healthPhase === "CANCER_DIAGNOSIS" &&
    typeof meta.currentlyReceivingTreatment === "boolean"
      ? {
          currentlyReceivingTreatment: meta.currentlyReceivingTreatment,
        }
      : {}),
    ...(healthPhase === "CANCER_DIAGNOSIS" &&
    meta.currentlyReceivingTreatment === false
      ? {
          notReceivingTreatmentReason: value(meta.notReceivingTreatmentReason),
        }
      : {}),
    ...(healthPhase === "CANCER_DIAGNOSIS" ? firstTreatmentPayload(meta) : {}),
    entrySource: value(meta.programEntryPoint),
    entrySubSource: value(meta.programEntrySubSource),
    consentToContact: meta.informedConsentAccepted ?? undefined,
    consentToShareData: meta.dataPolicyAccepted ?? undefined,
    isOncologicalPatient: meta.isOncologicalPatient ?? undefined,
    surveyAccepted: meta.surveyAccepted ?? undefined,
    caseComments: comments,
    callStartedAt: localDateTime(
      effectiveEventDate,
      meta.startTime,
      historical,
    ),
    callEndedAt: localDateTime(effectiveEventDate, meta.endTime, historical),
    ...(hasPsychooncologySupportResponse
      ? {
          psychooncologySupportAssessment: {
            excessiveWorry: psychooncologySupport.excessiveWorry,
            emotionalDistressScore:
              psychooncologySupport.emotionalDistressScore,
            preferredModality: psychooncologySupport.preferredModality,
          },
        }
      : {}),
    ...(talks.length ? { familyPreventionTalkInterests: talks } : {}),
  }

  if (historical) {
    return {
      ...payload,
      enrolledOn: effectiveHistoricalDate!,
    } as CreateHistoricalEnrollmentInput
  }

  return payload as CreateEnrollmentInput
}
