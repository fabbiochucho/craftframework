// IFC Performance Standards readiness: a self-check against the topics of the eight IFC Performance Standards on
// Environmental and Social Sustainability (2012). Standard numbers and titles are IFC's; every requirement line is
// CRAFT's own short wording, not IFC text. PS1 and PS2 apply to everyone; PS3 to PS8 apply when the organisation's
// activities trigger them. "In place" needs a note of the evidence seen, otherwise it counts as partly in place.
// CRAFT shows readiness only: this is not an IFC appraisal and IFC has not reviewed or endorsed it.
// Self-check: `node src/lib/ifcPs.test.ts`. Stored per tenant under `ifc-ps:assessment`.
import { toCsv } from './networkExchange.ts'

export const IFC_PS_KEY = 'ifc-ps:assessment'
export const IFC_PS_SOURCE = 'https://www.ifc.org/en/insights-reports/2012/ifc-performance-standards'
export type PsId = 'PS1' | 'PS2' | 'PS3' | 'PS4' | 'PS5' | 'PS6' | 'PS7' | 'PS8'
export type IfcStatus = 'no' | 'partial' | 'yes'
export const STATUS_LABEL: Record<IfcStatus, string> = { no: 'Not in place', partial: 'Partly in place', yes: 'In place' }

export interface IfcStandard {
  id: PsId
  name: string
  /** Empty for PS1 and PS2, which always apply; otherwise the question that decides whether the standard applies. */
  trigger: string
  items: string[]
}

export const IFC_STANDARDS: IfcStandard[] = [
  { id: 'PS1', name: 'Assessment and Management of Environmental and Social Risks and Impacts', trigger: '', items: [
    'Senior management has approved an environmental and social policy that states what the organisation commits to.',
    'There is a process to identify the environmental and social risks and impacts of each activity, in proportion to its scale.',
    'Action plans exist to avoid harm first, then reduce it, then compensate for what remains.',
    'Named people have the responsibility, authority, training and budget to manage environmental and social matters.',
    'There is an emergency preparedness and response plan, and it has been tested.',
    'Affected communities and other stakeholders are identified, given information they can understand, and consulted.',
    'Affected communities can raise a complaint easily and without fear, and complaints are answered.',
    'Performance is monitored, reported to senior management, and reported back to affected communities.',
  ] },
  { id: 'PS2', name: 'Labor and Working Conditions', trigger: '', items: [
    'Workers receive written terms of employment and human resources policies in a language they understand.',
    'Hiring, pay and promotion are based on the job, without discrimination.',
    'Workers are free to form or join organisations of their choice and to bargain collectively.',
    'No child labour and no forced labour is used, and workers\' ages are checked.',
    'Workers can raise a complaint and get an answer without retaliation.',
    'Workplace hazards are identified, workers are trained, and accidents and incidents are recorded.',
    'Contractors and main suppliers are checked for child labour, forced labour and serious safety risks.',
    'Where many jobs are to be cut, there is a plan that looks at alternatives and treats workers fairly.',
  ] },
  { id: 'PS3', name: 'Resource Efficiency and Pollution Prevention', trigger: 'Do your activities use significant energy, water or materials, or produce emissions, waste or hazardous substances?', items: [
    'Measures are in place to use energy, water and materials more efficiently.',
    'Greenhouse gas emissions are estimated each year, and options to reduce them have been considered.',
    'Releases to air, water and land are avoided or controlled.',
    'Waste is avoided, reduced or recovered, and hazardous waste goes only to licensed handlers.',
    'Hazardous materials and pesticides are stored, used and disposed of safely, and banned substances are not used.',
  ] },
  { id: 'PS4', name: 'Community Health, Safety, and Security', trigger: 'Could your activities, equipment, buildings or security arrangements affect the health or safety of nearby communities?', items: [
    'Risks to the health and safety of nearby communities have been assessed.',
    'Buildings, equipment and infrastructure are designed and run to recognised safety practice.',
    'Community exposure to hazardous materials and to disease linked to the activity is kept to a minimum.',
    'Emergency plans are shared with the community and local authorities.',
    'Security staff are screened and trained, use force only in proportion, and the community can complain about them.',
  ] },
  { id: 'PS5', name: 'Land Acquisition and Involuntary Resettlement', trigger: 'Do your activities take land or restrict its use, so that people lose their homes, land or income?', items: [
    'Other designs or sites were considered to avoid or reduce displacement.',
    'People are compensated at full replacement cost before their land or assets are taken.',
    'There is a resettlement plan or a livelihood restoration plan.',
    'Displaced people are consulted, take part in decisions, and can raise complaints.',
    'Livelihoods are followed up afterwards until they are at least as good as before.',
  ] },
  { id: 'PS6', name: 'Biodiversity Conservation and Sustainable Management of Living Natural Resources', trigger: 'Could your activities affect natural habitats or ecosystem services, or do you farm, fish or harvest forests?', items: [
    'The habitats affected have been identified and classed as modified, natural or critical.',
    'Natural habitat is protected so there is no overall loss, and critical habitat is left better off.',
    'The ecosystem services that communities rely on have been identified with them and protected.',
    'Farming, fishing or forestry follows recognised sustainable management practice.',
    'Main suppliers are checked so that purchases do not drive the conversion of natural or critical habitat.',
  ] },
  { id: 'PS7', name: 'Indigenous Peoples', trigger: 'Are Indigenous Peoples affected by your activities, or are their lands or resources used?', items: [
    'Indigenous Peoples who may be affected have been identified.',
    'Harm to them is avoided, and any unavoidable harm is addressed in a way that fits their culture.',
    'They are consulted in good time, in their own decision-making ways, with information they can use.',
    'Their free, prior and informed consent is obtained where their land, resources or critical heritage are affected, or they would be relocated.',
    'Agreed benefits and commitments are written down and kept.',
  ] },
  { id: 'PS8', name: 'Cultural Heritage', trigger: 'Could your activities disturb sites, objects or traditions of cultural value?', items: [
    'Cultural heritage that could be affected has been identified.',
    'There is a procedure for what to do when something is found by chance during work.',
    'Communities and the responsible authorities are consulted about heritage.',
    'Communities keep access to heritage sites they use.',
    'Critical heritage is not removed or damaged, and any commercial use is agreed with the community and shares benefits fairly.',
  ] },
]

export const itemId = (ps: PsId, i: number) => `${ps}.${i + 1}`
export type IfcAnswer = { status: IfcStatus; evidence: string }
export type IfcAssessment = { applies: Partial<Record<PsId, boolean>>; answers: Record<string, IfcAnswer> }
export const emptyIfc = (): IfcAssessment => ({ applies: {}, answers: {} })
/** Saved state as read back: anything that is not an assessment counts as not started. */
export const asIfc = (saved: unknown): IfcAssessment => ({ ...emptyIfc(), ...(saved && typeof saved === 'object' ? saved : {}) })

/** PS1 and PS2 always apply; the rest once the organisation has answered the trigger question with yes. */
export const applies = (a: IfcAssessment, s: IfcStandard) => !s.trigger || a.applies[s.id] === true
/** Whether the organisation has decided if the standard applies. */
export const decided = (a: IfcAssessment, s: IfcStandard) => !s.trigger || a.applies[s.id] !== undefined

/** "In place" with no evidence noted counts as partly in place. */
export function counted(ans: IfcAnswer | undefined): IfcStatus | null {
  if (!ans) return null
  return ans.status === 'yes' && !ans.evidence.trim() ? 'partial' : ans.status
}
const POINTS: Record<IfcStatus, number> = { no: 0, partial: 0.5, yes: 1 }

export type Gap = { ps: PsId; id: string; text: string; status: IfcStatus | null; needsEvidence: boolean }
export type StandardResult = { id: PsId; applies: boolean; decided: boolean; answered: number; total: number; score: number | null; gaps: Gap[] }

export function standardResult(a: IfcAssessment, s: IfcStandard): StandardResult {
  if (!applies(a, s)) return { id: s.id, applies: false, decided: decided(a, s), answered: 0, total: 0, score: null, gaps: [] }
  let points = 0, answered = 0
  const gaps: Gap[] = []
  s.items.forEach((text, i) => {
    const id = itemId(s.id, i)
    const status = counted(a.answers[id])
    if (status) { answered++; points += POINTS[status] }
    if (status !== 'yes') gaps.push({ ps: s.id, id, text, status, needsEvidence: a.answers[id]?.status === 'yes' })
  })
  // The score covers every requirement, so an unanswered line counts as not in place.
  return { id: s.id, applies: true, decided: true, answered, total: s.items.length, score: Math.round((points / s.items.length) * 100), gaps }
}

/** Whether the organisation has begun: any answer, or any decision on whether a standard applies. */
export const ifcStarted = (a: IfcAssessment) => Object.keys(a.answers).length > 0 || Object.keys(a.applies).length > 0

export const BANDS = [
  { min: 90, label: 'In place' }, { min: 70, label: 'Largely in place' }, { min: 40, label: 'Developing' }, { min: 0, label: 'Early' },
] as const
export const band = (score: number) => BANDS.find((b) => score >= b.min)!.label

export function ifcResult(a: IfcAssessment) {
  const standards = IFC_STANDARDS.map((s) => standardResult(a, s))
  const live = standards.filter((s) => s.applies)
  const answered = live.reduce((n, s) => n + s.answered, 0)
  const total = live.reduce((n, s) => n + s.total, 0)
  // Equal weight per applicable standard, so a long standard does not outweigh a short one.
  const score = Math.round(live.reduce((n, s) => n + (s.score ?? 0), 0) / live.length)
  return {
    standards, answered, total, score, band: band(score),
    undecided: standards.filter((s) => !s.decided).map((s) => s.id),
    complete: answered === total && standards.every((s) => s.decided),
    gaps: live.flatMap((s) => s.gaps),
  }
}

/** What a report records: the result without the answers or evidence notes. Null until the organisation has begun. */
export function ifcSnapshot(saved: unknown) {
  const a = asIfc(saved)
  if (!ifcStarted(a)) return null
  const r = ifcResult(a)
  return {
    note: 'Self-check of readiness against the IFC Performance Standards (2012). Not an IFC appraisal.',
    score_percent: r.score, band: r.band, requirements_answered: r.answered, requirements_total: r.total, gaps: r.gaps.length,
    standards_not_yet_decided: r.undecided,
    score_percent_by_standard: Object.fromEntries(r.standards.filter((s) => s.applies).map((s) => [s.id, s.score])),
  }
}

/** The gaps as an action plan to fill in: one row per requirement not yet fully in place. */
export function actionPlanCsv(a: IfcAssessment): string {
  const name = Object.fromEntries(IFC_STANDARDS.map((s) => [s.id, s.name]))
  return toCsv([
    ['Standard', 'Title', 'Requirement (CRAFT wording)', 'Current status', 'Action', 'Owner', 'Due date'],
    ...ifcResult(a).gaps.map((g) => [g.ps, name[g.ps], g.text, g.needsEvidence ? 'In place, evidence not recorded' : g.status ? STATUS_LABEL[g.status] : 'Not answered', '', '', '']),
  ])
}
