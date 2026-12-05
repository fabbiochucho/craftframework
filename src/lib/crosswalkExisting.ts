// ============================================================================
// Crosswalk for CRAFT's existing questions, and one catalogue of every indicator.
// ----------------------------------------------------------------------------
// The core question bank is mapped by domain, the Capital Readiness Ladder by
// domain, the older CRAFT indices by dimension and ESG by pillar. The four
// v1 (102026) indices carry their own refs per indicator. Every mapping is
// CRAFT's judgement of relevance, reviewed by the founders; it is not an
// endorsement by, or certification against, any framework.
// Self-check: `node src/lib/crosswalkExisting.test.ts`.
// ============================================================================

import { MOCK_QUESTIONS } from './data.ts'
import { LADDER_INDICATORS } from './capitalReadiness.ts'
import { ESG_QUESTIONS } from './esg.ts'
import { applies, FOUNDATION_MODULES, type CrosswalkRef, type ModuleProfile } from './foundationModules.ts'

const refs = (s: string): CrosswalkRef[] => s.split(' ').map((t) => {
  const i = t.indexOf(':')
  return { framework: t.slice(0, i), ref: t.slice(i + 1) }
})
const table = (rows: Record<string, string>): Record<string, CrosswalkRef[]> =>
  Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, refs(v)]))

export const CORE_DOMAIN_REFS = table({
  'Governance & Leadership': 'ifc-cgdf:BOARD ifc-cgdf:COMMIT nccg-2018:BOARD coso-ic:CE mck-ohi:LEADERSHIP iso-37000:MS',
  'Legal & Regulatory': 'nccg-2018:CONDUCT iso-37301:MS coso-ic:RA',
  'Strategy & Planning': 'mck-ohi:DIRECTION mck-7s:STRATEGY star-model:STRATEGY bsc:CASCADE coso-erm:SO pefa:IV',
  'Human Resources': 'mck-7s:STAFF star-model:PEOPLE mck-ohi:CAPABILITIES iso-45001:MS iso-30414:MS afdb-iss:OS2 ifc-ps:PS2',
  'Sustainability & Financing': 'bsc:FINANCIAL coso-erm:SO',
  'Financial Management': 'coso-ic:CA coso-ic:IC pefa:I pefa:VI ifc-cgdf:DISCLOSURE',
  'Procurement & Supply Chain': 'coso-ic:CA iso-37001:MS iso-20400:MS',
  'Risk & Internal Controls': 'coso-ic:RA coso-ic:CA coso-erm:PF iso-31000:6.4 iso-31000:6.5',
  'Audit & Assurance': 'coso-ic:MA coso-ic:P16 nccg-2018:ASSURANCE pefa:VII',
  'Ethics & Anti-Fraud': 'coso-ic:P1 coso-ic:P8 iso-37001:MS iso-37002:MS nccg-2018:CONDUCT',
  'Grant Management': 'coso-ic:CA coso-ic:MA gf-pr:TOOL',
  'Program & Project Mgmt': 'bsc:PROCESS mck-7s:SYSTEMS iso-9001:MS',
  'Monitoring, Evaluation & Learning': 'bsc:LEARNING mck-ohi:INNOVATION iso-9001:MS',
  'Partnerships & Stakeholders': 'mck-ohi:EXTERNAL ifc-cgdf:STAKEHOLDERS afdb-iss:OS10 ifc-ps:PS1',
  'USG Compliance': 'coso-ic:CE coso-ic:CA coso-ic:MA iso-37301:MS',
  'International Donor Compliance': 'coso-ic:CE coso-ic:CA coso-ic:MA iso-37301:MS gf-pr:TOOL',
  'Digital Systems & Cyber': 'iso-27001:MS iso-27701:MS nist-csf-2:GV nist-csf-2:ID nist-csf-2:PR nist-csf-2:DE nist-csf-2:RS nist-csf-2:RC',
  'Emergency Preparedness': 'iso-22301:MS iso-22395:MS nist-csf-2:RC',
  'Research & Innovation': 'mck-ohi:INNOVATION bsc:LEARNING',
  'PMO & Delivery': 'bsc:PROCESS mck-ohi:COORDINATION iso-9001:MS',
  'Mandate & Operating Context': 'coso-ic:CE coso-ic:RA coso-erm:SO mck-ohi:DIRECTION',
  'Organisational Structure & Roles': 'mck-7s:STRUCTURE star-model:STRUCTURE coso-ic:CE',
  'Operations & Service Delivery': 'iso-9001:MS bsc:PROCESS mck-7s:SYSTEMS',
  'Data Governance & Information Management': 'iso-27701:MS coso-ic:IC nist-csf-2:GV',
  'Business Continuity & Resilience': 'iso-22301:MS iso-22395:MS nist-csf-2:RC',
  'Funding Modalities & Disbursement Readiness': 'coso-ic:CA coso-ic:IC pefa:I pefa:VI gf-pr:TOOL',
  'Climate Governance': 'ifrs-s2:GOV ifrs-s2:STRAT ifrs-s2:RISK',
  'Env. & Social Safeguards': 'afdb-iss:OS1 ifc-ps:PS1 afdb-iss:OS2 ifc-ps:PS2 afdb-iss:OS4 ifc-ps:PS4 afdb-iss:OS10 iso-14001:MS tnfd:RIM',
  'Climate Finance Access': 'ifrs-s2:STRAT ifrs-s1:STRAT',
  'MRV & Article 6': 'ifrs-s2:METRICS iso-14064-1:MS',
})

export const LADDER_DOMAIN_REFS = table({
  'Legal Structure & Registration': 'coso-ic:P3 iso-37301:MS',
  'Basic Financial Controls': 'coso-ic:CA coso-ic:P10',
  'Core Governance & Leadership': 'ifc-cgdf:BOARD nccg-2018:BOARD',
  'Auditable Financial Records': 'coso-ic:IC pefa:VI nccg-2018:ASSURANCE',
  'Transparent Governance & Reporting': 'ifc-cgdf:DISCLOSURE nccg-2018:TRANSPARENCY',
  'Evidence of Delivery': 'bsc:CUSTOMER bsc:PROCESS',
  'Financial Resilience & Reserves': 'bsc:FINANCIAL coso-erm:PF',
  'Receivables & Payment Cycle': 'bsc:FINANCIAL coso-ic:CA',
  'Operational & Crisis Continuity': 'iso-22301:MS',
  'Leadership Succession Planning': 'mck-7s:STAFF ifc-cgdf:BOARD',
  'Environmental & Resource Performance': 'iso-14001:MS iso-50001:MS afdb-iss:OS3 ifc-ps:PS3',
  'Social Value & Human Capital': 'afdb-iss:OS2 ifc-ps:PS2 iso-30414:MS',
  'Community Legitimacy': 'afdb-iss:OS4 ifc-ps:PS4 afdb-iss:OS10 ifc-ps:PS1 iso-10002:MS',
  'Investment Case & Revenue Model': 'bsc:FINANCIAL gfa:TOOL',
  'Cash-Flow Visibility & Bankability': 'bsc:FINANCIAL gfa:TOOL',
  'Investor Protections & Regulatory Certainty': 'ifc-cgdf:SHAREHOLDERS nccg-2018:SHAREHOLDERS',
  'Funding Ask, Use of Funds & Milestones': 'bsc:FINANCIAL gfa:TOOL',
  'Diligence Readiness & Disclosure': 'ifc-cgdf:DISCLOSURE coso-erm:PF',
  'Unit Economics & Revenue Quality': 'bsc:FINANCIAL gfa:TOOL',
  'Institutional Depth & Systems': 'mck-7s:SYSTEMS star-model:PROCESSES',
  'Data & Controls Maturity': 'coso-ic:IC iso-27001:MS',
  'Replicability & Partnerships': 'mck-ohi:EXTERNAL',
  'Development Finance / DFI Readiness': 'ifc-cgdf:COMMIT afdb-iss:OS1 ifc-ps:PS1',
  'Capital Markets & Credit Readiness': 'ifc-cgdf:DISCLOSURE nccg-2018:TRANSPARENCY',
  'Sustainability-Linked / Green Finance Readiness': 'ifrs-s1:METRICS ifrs-s2:METRICS',
})

/** Older CRAFT indices, keyed `moduleId:dimension`. The v1 (102026) indices carry refs per indicator. */
export const MODULE_DIMENSION_REFS = table({
  'craft-resilience:financial': 'bsc:FINANCIAL coso-erm:PF',
  'craft-resilience:funding': 'coso-erm:SO',
  'craft-resilience:operational': 'iso-22301:MS',
  'craft-resilience:people': 'mck-7s:STAFF',
  'craft-resilience:digital': 'iso-27001:MS nist-csf-2:RC',
  'craft-resilience:risk': 'coso-erm:PF iso-31000:6.4',
  'craft-transformation:foresight': 'coso-erm:SO burke-litwin:EXTERNAL',
  'craft-transformation:learning': 'mck-ohi:INNOVATION bsc:LEARNING',
  'craft-transformation:innovation': 'mck-ohi:INNOVATION',
  'craft-transformation:change': 'kotter:VISION adkar:AWARENESS burke-litwin:CULTURE',
  'craft-transformation:digital': 'nist-csf-2:GV iso-42001:MS',
  'craft-transformation:model': 'star-model:STRATEGY',
  'craft-legacy:memory': 'mck-ohi:CAPABILITIES',
  'craft-legacy:pipeline': 'mck-7s:STAFF ifc-cgdf:BOARD',
  'craft-legacy:governance': 'ifc-cgdf:BOARD nccg-2018:BOARD',
  'craft-legacy:finance': 'bsc:FINANCIAL',
  'craft-legacy:mission': 'mck-7s:SHARED_VALUES',
  'craft-legacy:stewardship': 'ifrs-s1:STRAT iso-26000:MS',
})

export const ESG_PILLAR_REFS = table({
  Environmental: 'ifrs-s2:METRICS iso-14001:MS afdb-iss:OS3 ifc-ps:PS3',
  Social: 'afdb-iss:OS2 ifc-ps:PS2 afdb-iss:OS4 ifc-ps:PS4 iso-26000:MS',
  Governance: 'ifc-cgdf:BOARD ifrs-s1:GOV nccg-2018:BOARD',
})

/** Question-level links, added to the domain's. Used where only some questions in a domain match an element. */
export const QUESTION_LINKS: Record<string, { refs: string; why: string }> = {
  'SP-04': { refs: 'bsc:FINANCIAL bsc:CUSTOMER bsc:PROCESS bsc:LEARNING', why: 'A results framework links activities to outcomes across every scorecard perspective.' },
  'SP-05': { refs: 'bsc:FINANCIAL bsc:CUSTOMER bsc:PROCESS bsc:LEARNING', why: 'KPIs for every goal and department are the measures each scorecard perspective needs.' },
  'SP-06': { refs: 'bsc:FINANCIAL bsc:CUSTOMER bsc:PROCESS bsc:LEARNING', why: 'A leadership dashboard reports performance across the scorecard perspectives.' },
  'SP-15': { refs: 'bsc:FINANCIAL', why: 'Aligning the budget with strategic priorities is the financial perspective in practice.' },
  'SP-13': { refs: 'bsc:LEARNING', why: 'A performance culture linked to appraisals sits in the learning and growth perspective.' },
  'EPR-02': { refs: 'coso-erm:P13 iso-31000:6.5', why: 'Contingency and response plans are planned responses to identified hazards.' },
  'EPR-08': { refs: 'coso-erm:P13 iso-31000:6.5', why: 'An emergency declaration protocol is a defined response when a risk materialises.' },
  'EPR-13': { refs: 'coso-erm:P13 iso-31000:6.5', why: 'Pre-positioning agreements are a risk treatment put in place before an emergency.' },
  'EPR-20': { refs: 'coso-erm:P13 iso-31000:6.5', why: 'A transition-to-recovery protocol completes the planned response to an emergency.' },
  'EPR-03': { refs: 'coso-erm:P16 coso-erm:P17', why: 'Exercises and after-action reviews test performance and feed improvements back.' },
  'ESG-N1': { refs: 'tnfd:L tnfd:E ifrs-s1:STRAT', why: 'Locating sites against sensitive areas and evaluating dependencies and impacts are the first LEAP phases.' },
  'ESG-N2': { refs: 'tnfd:A tnfd:P tnfd:RIM ifrs-s1:RISK', why: 'Assessing and responding to nature risks is the assess and prepare phases and risk management.' },
  'ESG-N3': { refs: 'tnfd:MT ifrs-s1:METRICS', why: 'Nature metrics and targets are the metrics and targets pillar.' },
  'ESG-G1': { refs: 'tnfd:GOV', why: 'Board oversight of strategy and risk includes nature-related issues.' },
  'ESG-G6': { refs: 'tnfd:GOV tnfd:STRAT ifrs-s1:STRAT', why: 'Building sustainability into strategy with named board oversight.' },
  'ESG-E1': { refs: 'iso-14067:MS', why: 'An emissions inventory is the starting data for a product carbon footprint.' },
  'ESG-E2': { refs: 'iso-14046:MS iso-14040:MS', why: 'Tracking energy, water, materials and waste is the inventory a water footprint or life cycle assessment builds on.' },
  'ESG-S4': { refs: 'iso-10002:MS', why: 'Community and stakeholder engagement includes a way to receive and resolve complaints.' },
  'ESG-V1': { refs: 'iso-20400:MS iso-14040:MS', why: 'Working with suppliers on value-chain impacts is sustainable procurement and needs a life cycle view.' },
  'ESG-E4': { refs: 'tnfd:STRAT', why: 'Climate and nature risk assessment feeds strategy resilience.' },
}

export type CatalogueSource = 'core' | 'ladder' | 'esg' | 'module'

export interface CatalogueEntry {
  id: string
  source: CatalogueSource
  sourceName: string
  question: string
  refs: CrosswalkRef[]
  applies: (p?: ModuleProfile) => boolean
  /** Why each ref applies, keyed `framework:ref`. Shown in the alignment CSV. */
  rationale: Record<string, string>
  /** Core questions in a thematic lens are asked only when that lens is switched on. */
  lens?: string
}

const why = (rs: CrosswalkRef[], text: string): Record<string, string> => Object.fromEntries(rs.map((r) => [`${r.framework}:${r.ref}`, text]))
const byGroup = (kind: string, name: string, rs: CrosswalkRef[]) => why(rs, `Mapped at ${kind} level: "${name}" as a whole relates to this element.`)

function coreEntry(q: (typeof MOCK_QUESTIONS)[number]): CatalogueEntry {
  const domain = CORE_DOMAIN_REFS[q.domain] ?? []
  const link = QUESTION_LINKS[q.id]
  const extra = link ? refs(link.refs).filter((r) => !domain.some((d) => d.framework === r.framework && d.ref === r.ref)) : []
  return {
    id: q.id, source: 'core', sourceName: 'Core assessment', question: q.question, refs: [...domain, ...extra],
    rationale: { ...byGroup('domain', q.domain, domain), ...(link ? why(extra, link.why) : {}) },
    applies: always, ...(q.lens ? { lens: q.lens } : {}),
  }
}

const always = () => true

/** Every indicator CRAFT asks, with the framework elements it relates to. */
export const INDICATOR_CATALOGUE: CatalogueEntry[] = [
  ...MOCK_QUESTIONS.map(coreEntry),
  ...LADDER_INDICATORS.map((q): CatalogueEntry => {
    const rs = LADDER_DOMAIN_REFS[q.domain] ?? []
    return { id: q.id, source: 'ladder', sourceName: 'Capital Readiness Ladder', question: q.question, refs: rs, rationale: byGroup('domain', q.domain, rs), applies: always }
  }),
  ...ESG_QUESTIONS.map((q): CatalogueEntry => {
    const pillar = ESG_PILLAR_REFS[q.pillar] ?? []
    const link = QUESTION_LINKS[q.id]
    const extra = link ? refs(link.refs).filter((r) => !pillar.some((d) => d.framework === r.framework && d.ref === r.ref)) : []
    return { id: q.id, source: 'esg', sourceName: 'ESG Self-Assessment', question: q.question, refs: [...pillar, ...extra],
      rationale: { ...byGroup('pillar', q.pillar, pillar), ...(link ? why(extra, link.why) : {}) }, applies: always }
  }),
  ...FOUNDATION_MODULES.flatMap((m) => m.indicators.map((i): CatalogueEntry => {
    const own = i.crosswalk
    const rs = own ?? MODULE_DIMENSION_REFS[`${m.id}:${i.dimension}`] ?? []
    return {
      id: i.id, source: 'module', sourceName: m.title, question: i.question, refs: rs,
      rationale: own ? why(rs, 'Question written for this index with this element in view.') : byGroup('dimension', `${m.title}: ${i.dimension}`, rs),
      applies: (p) => applies(i, p),
    }
  })),
]

/** Catalogue entries mapped to a framework (and, when given, one of its elements). */
export function indicatorsFor(framework: string, element?: string): CatalogueEntry[] {
  return INDICATOR_CATALOGUE.filter((e) => e.refs.some((r) => r.framework === framework && (element === undefined || r.ref === element)))
}
