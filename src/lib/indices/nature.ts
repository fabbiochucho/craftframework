// CRAFT Nature and Biodiversity Index · v1 (122026)
// Original CRAFT indicators that follow the eight-stage operating cycle and four pathways of the Nigeria Business
// Action Plan for Biodiversity: Implementation Manual and Corporate Toolkit 2026-2030 (Business Advisory Group, 2026),
// which implements the business side of Nigeria's NBSAP 2025-2030 and the Kunming-Montreal Global Biodiversity
// Framework. Stage names, gates and pathways are the Plan's; the wording of every indicator is CRAFT's own.
// This index is guidance. It is not the Plan, not a regulator's requirement and not a certification.
import type { FoundationModule, ModuleProfile, NaturePathway } from '../foundationModules.ts'
import { id, indicator, V1_BANDS } from './shared.ts'

export const NATURE_V1 = 'v1 (122026)'
const C = 'NAT'
const i = (...a: Parameters<typeof indicator> extends [string, ...infer R] ? R : never) => ({ ...indicator(C, ...a), version: NATURE_V1 })
const P = (...naturePathways: NaturePathway[]) => ({ naturePathways })
const ALL = P('corporate', 'fi', 'project', 'sme')
const FULL = P('corporate', 'fi', 'project')
const FI = P('fi')
const PRJ = P('project')

export const PATHWAY_LABEL: Record<NaturePathway, string> = {
  corporate: 'Full corporate',
  fi: 'Financial institution',
  project: 'Project or lender',
  sme: 'Proportionate SME',
}

/** The quick-start test: who each pathway is for and how deep it goes. */
export const PATHWAYS: Array<{ key: NaturePathway; who: string; depth: string }> = [
  { key: 'corporate', who: 'Public-interest entities, listed and transnational companies, large companies and high-impact operators', depth: 'Assessment of the entity, its sites and its value chain; board-approved targets; yearly disclosure and an assurance plan.' },
  { key: 'fi', who: 'Banks, insurers, pension and investment managers, development finance institutions and capital-market actors', depth: 'Own operations plus portfolio exposure, sector policies, client due diligence, covenants and stewardship.' },
  { key: 'project', who: 'Major infrastructure, extractive, energy, agricultural and industrial projects', depth: 'Built into the environmental and social assessment and management system, with critical-habitat screening, a biodiversity management plan and lender-standard evidence where it applies.' },
  { key: 'sme', who: 'Small and medium enterprises and suppliers with none of the high-risk triggers below', depth: 'Legal check, location and supplier screen, the top three pressures, practical controls and yearly evidence.' },
]

/** Escalation overrides proportionality: any "yes" moves a small business or small project to the enhanced assessment. */
export type NatureTrigger = 'protectedArea' | 'threatenedSpecies' | 'conversion' | 'wildlifeGenetic' | 'alienSpecies' | 'majorPollution' | 'communityAccess'
export const ESCALATION_TRIGGERS: Array<[NatureTrigger, string]> = [
  ['protectedArea', 'We operate in or near a protected or internationally recognised area'],
  ['threatenedSpecies', 'Our activities could affect threatened species or critical habitat'],
  ['conversion', 'We convert natural ecosystems (forest, wetland, mangrove, savanna) to other uses'],
  ['wildlifeGenetic', 'We handle wildlife or genetic resources'],
  ['alienSpecies', 'We introduce or could release non-native species'],
  ['majorPollution', 'Our activities create a risk of major pollution'],
  ['communityAccess', "We may significantly affect a community's access to water, land, fish, forest or other natural resources"],
]

export type NatureScreeningAnswers = { pathway: NaturePathway; triggers: Partial<Record<NatureTrigger, boolean>> }

/** The pathway that actually applies: an escalated small business is assessed at full depth. */
export function natureScreening(a: NatureScreeningAnswers): { pathway: NaturePathway; escalated: boolean } {
  return { pathway: a.pathway, escalated: ESCALATION_TRIGGERS.some(([k]) => a.triggers[k]) }
}
export const effectivePathway = (p?: ModuleProfile): NaturePathway | undefined =>
  p?.naturePathway === 'sme' && p.natureEscalated ? 'corporate' : p?.naturePathway

export const NATURE: FoundationModule = {
  id: 'craft-nature',
  no: '21',
  version: NATURE_V1,
  preview: true,
  // A high score cannot make up for an open breach of law, an unaddressed no-go trigger, a rights violation or a misleading claim.
  bandCap: (p) => p?.natureOpenBreach
    ? { maxBandIndex: 1, reason: 'An unresolved legal breach, no-go trigger, rights violation or misleading claim has to be put right before this index can score above Developing.' }
    : null,
  title: 'Nature and Biodiversity Index',
  question: 'Does the organisation know where it touches nature, reduce the harm it causes, and show evidence that stands up?',
  intro:
    "Indicators across the eight stages of the Nigeria Business Action Plan for Biodiversity: govern, scope and screen, locate, evaluate, assess, commit and plan, act, and track, assure and disclose. A quick-start test chooses one of four pathways (full corporate, financial institution, project or lender, proportionate SME) so a small supplier is not asked for what a listed company must show. A small business near a protected area, affecting threatened species or risking major pollution is moved to the full assessment whatever its size. Avoiding harm comes first; offsets count only for what remains after avoiding, reducing and restoring. This index is guidance. Where a law, permit, loan covenant or contract applies, that requirement comes first.",
  lensTitle: 'Nature lenses',
  lensBlurb: 'Three views across the stages: whether harm is avoided before it is offset, whether the people who depend on nature are protected, and whether the evidence could be checked by someone independent.',
  dimensions: [
    { key: 'govern', name: 'Stage 0: Govern', question: 'Who owns decisions about nature?' },
    { key: 'scope', name: 'Stage 1: Scope and screen', question: 'What is in scope and what needs escalation?' },
    { key: 'locate', name: 'Stage 2: Locate', question: 'Where does the organisation touch nature and the people who depend on it?' },
    { key: 'evaluate', name: 'Stage 3: Evaluate', question: 'What does the organisation depend on, and what does it affect?' },
    { key: 'assess', name: 'Stage 4: Assess', question: 'Which risks and opportunities matter, and to whom?' },
    { key: 'commit', name: 'Stage 5: Commit and plan', question: 'What outcomes, by when, and with what money?' },
    { key: 'act', name: 'Stage 6: Act', question: 'Are controls and investments reducing pressure on nature?' },
    { key: 'track', name: 'Stage 7: Track, assure and disclose', question: 'What changed, how sure are we, and what must improve?' },
  ],
  indicators: [
    // ---- Stage 0: Govern (gate G0) ----
    i(1, 'govern', 'Oversight and Policy', 'Is there an approved nature policy with a named person accountable for it?', [
      'Nature is not on anyone\'s agenda.',
      'It is raised now and then, with no policy and no owner.',
      'A person is named as responsible and a draft policy exists.',
      'The board or owner has approved a nature policy with a named accountable executive and resources.',
      'Roles are set across operations, risk, legal, buying and community teams, and the board reviews progress.',
      'Oversight is routine: the board challenges results and claims, and competence in nature is assessed and built.',
    ], 'Approved nature policy, board or owner minutes, named sponsor and lead, budget, role descriptions.',
    'Have the board or owner approve a short nature policy, name an accountable executive and set a budget.',
    'Without an owner and a mandate, every later stage depends on goodwill and stops when priorities shift.', 'policy', 6, 'ng-bap:S0 gbf:T14 tnfd:GOV ifrs-s1:GOV', ALL),
    i(2, 'govern', 'Built into Decisions', 'Is nature built into strategy, risk appetite, investment or lending decisions, and pay?', [
      'Nature plays no part in business decisions.',
      'It is treated as charity or public relations, separate from the business.',
      'It is discussed in strategy and risk, without rules for decisions.',
      'A stated risk appetite and a documented nature check apply to major investment, lending and buying decisions.',
      'Decisions have been changed or refused because of the check, and executive pay reflects nature targets where material.',
      'Nature is part of how capital is allocated and performance is judged across the organisation.',
    ], 'Risk appetite statement, investment or credit gate records, examples of changed decisions, remuneration terms.',
    'Add a documented nature check to your investment, lending and procurement approval gates and state your risk appetite.',
    'Outcomes for nature are decided at the moment money is committed, not in the sustainability report.', 'process', 12, 'ng-bap:S0 gbf:T14 tnfd:STRAT ifrs-s1:STRAT', FULL),
    i(3, 'govern', 'Legal Register', 'Is there a current register of the laws, permits, licences and contract terms on nature that apply?', [
      'Nobody knows which requirements apply.',
      'Permits are held, but there is no list and some may have lapsed.',
      'A list of applicable laws and permits exists.',
      'The register is current, covers each site and activity, and incidents and corrective actions are tracked.',
      'It also covers loan covenants, buyer and market rules, and is checked on a calendar.',
      'Legal advice is taken when things change and no requirement has lapsed or been breached in the past year.',
    ], 'Legal and permit register by site, environmental impact approvals, inspection reports, incident and corrective-action log.',
    'Build one register of the environmental laws, permits, licences and contract terms that apply to each site and keep it current.',
    'Legality comes before everything else: no score, plan or offset can make up for an unlawful activity.', 'process', 6, 'ng-bap:S0 ifc-ps:PS1', ALL),
    i(4, 'govern', 'Sector Policies', 'Does the institution set which activities it will not finance and the minimum standards for high-impact sectors?', [
      'Any lawful activity may be financed.',
      'Concerns are handled case by case.',
      'A draft list of prohibited and restricted activities exists.',
      'Approved sector policies set exclusions, escalation triggers and minimum standards for agriculture, extractives, infrastructure and fisheries.',
      'The policies are applied to every relevant transaction and exceptions need senior approval and are recorded.',
      'Policies are reviewed against results, published, and breaches lead to action.',
    ], 'Sector policies and exclusion list, credit policy, exception register, transaction samples showing the policy applied.',
    'Approve sector policies that name prohibited and restricted activities and the triggers for escalation.',
    'A financial institution\'s largest effect on nature runs through what it chooses to finance.', 'policy', 12, 'ng-bap:FI gbf:T15 tnfd:GOV', FI),
    // ---- Stage 1: Scope and screen (gates G0/G1) ----
    i(5, 'scope', 'Boundary', 'Is it written down which entities, sites, products, suppliers and financed activities are in scope?', [
      'Scope has never been defined.',
      'It is assumed to be head office only.',
      'Sites and main products are listed.',
      'The boundary covers controlled entities, owned and leased sites, key products and the most important suppliers or clients, with a baseline year.',
      'Exclusions are stated with reasons and a plan to widen coverage.',
      'The boundary is reviewed yearly and after acquisitions, new projects and closures.',
    ], 'Boundary note, list of entities and sites, key raw materials and suppliers or portfolio segments, stated exclusions.',
    'List your sites, products, key raw materials and most important suppliers or clients, and write down what is excluded and why.',
    'What is left out of scope is usually where the largest effects are.', 'process', 4, 'ng-bap:S1 tnfd:L', ALL),
    i(6, 'scope', 'Initial Screen', 'Has each site and supply source been screened and sorted into red, amber or green?', [
      'No screening has been done.',
      'Sites are assumed to be low risk.',
      'Some sites have been screened informally.',
      'Every site and main supply source is screened for legality, sensitive locations, pressures, people and rights, and sorted red, amber or green.',
      'The reasons and evidence for each result are recorded and the screen is repeated when things change.',
      'Screening happens before sites are bought or suppliers appointed, and has changed decisions.',
    ], 'Screening register with red, amber or green result for each site and source, evidence and date for each.',
    'Screen every site and main supply source and record a red, amber or green result with the reason.',
    'Screening is how limited effort is sent to the places where harm is most likely.', 'process', 6, 'ng-bap:S1 tnfd:L ifc-ps:PS6', ALL),
    i(7, 'scope', 'Escalation', 'Are no-go and escalation triggers acted on, with specialist study and a senior decision where they arise?', [
      'Triggers are not recognised.',
      'They are noticed but work carries on.',
      'Triggers are defined and reported to management.',
      'Any trigger stops approval until a qualified specialist has assessed it and a senior person has decided.',
      'Alternatives are examined first, the regulator or lender is engaged, and the decision record is kept.',
      'Projects and suppliers have been redesigned or refused because of a trigger.',
    ], 'List of triggers, escalation procedure, specialist reports, board or investment committee decisions.',
    'Define your no-go and escalation triggers and require a specialist assessment and a senior decision before work continues.',
    'Critical habitat, protected areas and community rights are where irreversible harm and the largest liabilities arise.', 'process', 6, 'ng-bap:S1 ifc-ps:PS6 gbf:T15', ALL),
    i(8, 'scope', 'Portfolio Screening', 'Is the portfolio screened by sector, commodity and place for sensitivity, dependency and impact?', [
      'The portfolio has not been looked at for nature.',
      'A few large clients have been reviewed.',
      'Sectors have been ranked by likely impact.',
      'Exposure is screened by sector, commodity and geography and priority exposures are identified.',
      'Results set where enhanced due diligence applies, and data quality is stated.',
      'Screening covers the great majority of exposure and feeds concentration limits and strategy.',
    ], 'Portfolio screening results, share of exposure screened, priority exposure list, data-quality statement.',
    'Screen your portfolio by sector, commodity and location and name the priority exposures.',
    'A lender or investor cannot manage a nature risk it has not located in its own book.', 'process', 12, 'ng-bap:FI tnfd:L gbf:T15', FI),
    i(9, 'scope', 'Project Assessment', 'Is nature assessed within the environmental and social impact assessment before site, design and licence commitments?', [
      'The project was committed before any assessment.',
      'An assessment was done to obtain the permit only.',
      'An impact assessment covers biodiversity in general terms.',
      'Alternatives and critical-habitat and protected-area screening are completed before site and design are fixed.',
      'Cumulative and induced effects are assessed and lender standards are applied where finance requires them.',
      'The assessment has changed the location, footprint or design, and its findings run through the management system.',
    ], 'Impact assessment with alternatives analysis, critical-habitat screening, lender standard gap analysis, design change records.',
    'Complete alternatives analysis and critical-habitat screening before the site and design are locked in.',
    'Once a site is committed, avoiding harm is no longer possible and only costlier remedies remain.', 'assurance', 12, 'ng-bap:PRJ ifc-ps:PS6 ifc-ps:PS1', PRJ),
    // ---- Stage 2: Locate (gate G1) ----
    i(10, 'locate', 'Location Register', 'Is there a register of sites, routes and sourcing areas with map coordinates?', [
      'Locations are known only by address.',
      'Some sites are mapped.',
      'Every owned site has coordinates.',
      'Sites, routes and main sourcing areas are recorded as points or boundaries, with district, river basin and habitat type.',
      'Each entry states the source, date and accuracy of the data and is kept under version control.',
      'The register covers high-risk suppliers down to farm or plot and is updated as operations change.',
    ], 'Location register with coordinates or boundary files, basin and habitat fields, data source and date.',
    'Record map coordinates for every site and main sourcing area in one register.',
    'Effects on nature depend on place: the same activity is harmless in one location and serious in another.', 'system', 6, 'ng-bap:S2 tnfd:L', ALL),
    i(11, 'locate', 'Sensitive Places', 'Are locations checked against protected areas, key habitats, threatened species and stressed river basins?', [
      'No check has been made.',
      'Staff rely on local knowledge only.',
      'Locations have been compared with a protected-area map.',
      'Each location is checked against authoritative maps of protected and conserved areas, key habitats, threatened species and water stress.',
      'Map results are confirmed on the ground by competent people where a decision depends on them.',
      'Seasonal surveys are done where needed and sensitive species locations are kept confidential.',
    ], 'Overlay maps or screening tool output, field verification reports, survey reports, data-protection rule for sensitive records.',
    'Check every location against maps of protected areas, key habitats, threatened species and water stress, and verify on the ground.',
    'Desk maps point to where to look; only field checking shows what is actually there.', 'assurance', 8, 'ng-bap:S2 tnfd:L ifc-ps:PS6', FULL),
    i(12, 'locate', 'Priority Locations', 'Are priority locations chosen for stated reasons, including the people who use the same natural resources?', [
      'No location is treated as a priority.',
      'Priorities follow whoever complains loudest.',
      'A few sites are named as priorities.',
      'Priorities are chosen on ecological sensitivity, dependence, size of impact, people and equity, business exposure and uncertainty, each recorded separately.',
      'Local users of water, land, fish and forest are identified and consulted for each priority location.',
      'The board confirms the priority list and it is reviewed as evidence improves.',
    ], 'Priority-location list with scoring by dimension, stakeholder map, consultation records, board confirmation.',
    'Choose priority locations using recorded criteria and identify the people who depend on the same natural resources.',
    'A single combined score hides the one factor, such as a community\'s water, that should decide the matter.', 'process', 8, 'ng-bap:S2 tnfd:L gbf:T14', FULL),
    // ---- Stage 3: Evaluate (gates G1/G2) ----
    i(13, 'evaluate', 'Dependencies', 'Does the organisation know which natural services it relies on, and what would happen if they failed?', [
      'Dependence on nature has not been considered.',
      'It is acknowledged in general terms.',
      'The main dependencies (such as water, soil, pollination, flood protection) are listed.',
      'Each is rated for how replaceable it is, how soon failure would bite, and who else relies on it.',
      'The top three are owned by named people and monitored.',
      'Dependencies are reassessed yearly against the condition of the ecosystem and feed continuity planning.',
    ], 'Dependency list with ratings, owner for each of the top three, monitoring data, continuity plan references.',
    'List what your business relies on from nature, choose the top three and give each an owner.',
    'A business that loses its water, soil or flood protection loses production, whatever its intentions.', 'process', 6, 'ng-bap:S3 tnfd:E gbf:T15', ALL),
    i(14, 'evaluate', 'Impacts', 'Are effects on nature assessed across the five direct drivers, without netting gains against losses?', [
      'Impacts have not been assessed.',
      'Only incidents that drew complaints are known.',
      'Main impacts are listed.',
      'Impacts are assessed for land and sea-use change, direct exploitation, climate change, pollution and invasive species, by size, duration and reversibility.',
      'Direct, indirect and cumulative impacts through suppliers or clients are included, and positive actions are not netted against unrelated harm.',
      'The assessment is refreshed as operations change and drives the action plan.',
    ], 'Impact register by driver and location, significance ratings, value-chain or portfolio coverage, review dates.',
    'Assess your impacts under each of the five drivers and name the top three pressures.',
    'What is not assessed is not managed, and averaging hides the serious harm at one place.', 'process', 8, 'ng-bap:S3 tnfd:E gbf:T15 ifc-ps:PS6', ALL),
    i(15, 'evaluate', 'Baseline and Evidence Quality', 'Is there a baseline and a without-action comparison, with the quality of evidence graded?', [
      'No baseline exists.',
      'A baseline is asserted without data.',
      'A baseline year and some condition data are recorded.',
      'The baseline states date, boundary and method, a without-action scenario is set, and evidence is graded from A (site-specific and verifiable) to D (unknown).',
      'The baseline is not chosen to look conveniently degraded, and outside drivers such as climate and land use are recorded.',
      'Low-grade evidence is replaced on a plan and no positive claim rests on grade C or D evidence.',
    ], 'Baseline report, counterfactual statement, evidence grade for each dataset, data-gap register and plan.',
    'Fix a baseline, write down what would happen without your action, and grade the quality of each piece of evidence.',
    'Without a baseline and an honest comparison, no improvement or damage can be shown.', 'assurance', 12, 'ng-bap:S3 tnfd:E', FULL),
    // ---- Stage 4: Assess (gate G2) ----
    i(16, 'assess', 'Risks and Opportunities', 'Are nature-related risks and opportunities assessed and placed in the main risk register?', [
      'They are not considered risks to the business.',
      'They are discussed after an incident.',
      'A list of nature-related risks exists.',
      'Physical, transition, legal, reputational and systemic risks are rated and held in the enterprise risk register with owners.',
      'Opportunities are recorded with their trade-offs, and treatments are funded and tracked.',
      'The board reviews these risks with the others and they shape strategy and capital allocation.',
    ], 'Enterprise risk register entries, risk ratings and owners, opportunity log, board risk reports.',
    'Add nature-related risks to your main risk register with an owner and a treatment for each.',
    'Risks kept outside the main register are not funded, owned or reviewed.', 'process', 8, 'ng-bap:S4 tnfd:A tnfd:RIM ifrs-s1:RISK', FULL),
    i(17, 'assess', 'Three Lenses', 'Are impact, financial and legal or rights significance judged separately?', [
      'Only cost to the business is considered.',
      'The lenses are mixed, so small financial size dismisses serious harm.',
      'Financial and impact significance are both discussed.',
      'Each issue is judged separately for its effect on nature and people, its financial effect, and whether a law, no-go rule or right is engaged.',
      'A legal or rights issue is escalated whatever its financial size, and the basis of each judgement is recorded.',
      'The three results are reported distinctly and feed the right reports and decisions.',
    ], 'Materiality assessment showing three separate judgements, escalation records, reporting basis statement.',
    'Judge each issue three times: for its effect on nature and people, for its financial effect, and for legal or rights significance.',
    'A harm that is small in money can still be unlawful, irreversible or a breach of someone\'s rights.', 'process', 8, 'ng-bap:S4 tnfd:A ifrs-s1:RISK gri-101:MS', FULL),
    i(18, 'assess', 'Scenarios', 'For material exposures, has the organisation tested how it would fare if degradation continues and if protection tightens?', [
      'No scenarios are considered.',
      'The future is assumed to resemble the present.',
      'One scenario has been described informally.',
      'At least two scenarios are tested: continued degradation, and stronger protection and market rules.',
      'Assumptions, thresholds and timing are stated and results change plans, without false precision.',
      'Scenarios are refreshed, cover value chain or portfolio, and inform the transition plan and financial planning.',
    ], 'Scenario assumptions log, results by exposure, decisions influenced, link to financial plans.',
    'Test your material exposures against two futures: nature continuing to decline, and tougher protection and market rules.',
    'Water limits, new market rules and tighter permits arrive on a timetable the business does not control.', 'process', 12, 'ng-bap:S4 tnfd:A ifrs-s1:STRAT', FULL),
    // ---- Stage 5: Commit and plan (gate G3) ----
    i(19, 'commit', 'Targets', 'Are there time-bound targets tied to specific places, covering both pressure and the state of nature?', [
      'There are no targets.',
      'There is a general pledge with no numbers.',
      'Company-wide targets exist without locations.',
      'Board-approved targets state the place, baseline, value, date and owner, and include zero illegal activity and no conversion of priority natural ecosystems.',
      'Priority locations are tracked separately so a loss in one is not hidden by gains elsewhere; restoration targets are in condition, not planting counts.',
      'Interim milestones are met, targets are revised openly, and each has a verification plan.',
    ], 'Target sheets with boundary, baseline, value, date and owner, board approval, milestone tracking.',
    'Set targets for named places with a baseline, a number and a date, and never let one site\'s gain hide another\'s loss.',
    'A target without a place can be met on paper while the most important site gets worse.', 'policy', 12, 'ng-bap:S5 tnfd:MT gbf:T15 ifrs-s1:METRICS', FULL),
    i(20, 'commit', 'Transition Plan and Finance', 'Is there a costed plan to reach the targets, with money committed?', [
      'There is no plan.',
      'Actions are listed without cost.',
      'A plan exists with estimated costs.',
      'A costed plan links today\'s position to the targets through operations, buying, products and skills, with a budget and owners.',
      'Money is reported as committed, approved, mobilised and disbursed, kept separate, and the plan fits the sustainability reporting timetable.',
      'The plan is funded for the long term, including upkeep after the first works, and is reviewed against results.',
    ], 'Transition plan, budget lines, finance ledger showing committed to disbursed, link to reporting readiness plan.',
    'Cost your plan, name who pays, and report money committed separately from money actually spent.',
    'Targets fail for lack of money and owners far more often than for lack of ambition.', 'system', 16, 'ng-bap:S5 gbf:T19 tnfd:STRAT ifrs-s1:STRAT', FULL),
    i(21, 'commit', 'People and Fairness', 'Do plans protect the access, livelihoods and rights of affected people, and share benefits fairly?', [
      'Affected people are not considered.',
      'They are told after decisions are made.',
      'Affected groups are identified.',
      'Plans are shaped by meaningful engagement and cover land and resource access, livelihoods, cultural values and safety.',
      'Benefit sharing is agreed, women and vulnerable groups take part, and local knowledge is used with consent.',
      'Affected people help monitor results and confirm that commitments made to them are kept.',
    ], 'Engagement records, social baseline, benefit-sharing agreements, participation data by gender and group.',
    'Identify who depends on the same natural resources and agree with them how access, livelihoods and benefits are protected.',
    'Conservation that removes a community\'s access to water, land or fish causes harm and rarely lasts.', 'practice', 12, 'ng-bap:S5 ifc-ps:PS4 ifc-ps:PS6 ungp:RESPECT', FULL),
    // ---- Stage 6: Act ----
    i(22, 'act', 'Avoid First', 'Are actions taken in order: avoid, then reduce, then restore, with offsets only for what remains?', [
      'Harm is accepted and nothing is done.',
      'Planting trees or buying credits is offered in place of changing the activity.',
      'Some reduction measures are in place.',
      'Records show alternatives considered and harm avoided first, then reduced, then restored on site.',
      'Remaining impact is identified separately, and an offset is considered only for it, never for unlawful or avoidable harm.',
      'Projects have been relocated, redesigned or cancelled to avoid harm, and the order is tested by internal audit.',
    ], 'Alternatives analysis, design changes, record of avoided impacts, residual impact statement, audit of the order followed.',
    'For each significant impact, record what you did to avoid it before anything else, and treat offsets as the last resort.',
    'Offsetting first lets avoidable damage go ahead; the order is what protects the places that cannot be replaced.', 'practice', 8, 'ng-bap:S6 ifc-ps:PS6 gbf:T15', ALL),
    i(23, 'act', 'Site Controls', 'Are practical controls or a biodiversity management plan in place for the main pressures at each significant site?', [
      'No controls exist.',
      'Controls depend on individual staff.',
      'Controls exist for some pressures.',
      'Controls for the top three pressures are written, owned and working; a material site has a biodiversity management plan with budget, thresholds and monitoring.',
      'Contractors work to the same rules and breaches of a threshold trigger corrective action.',
      'Plans cover closure and long-term funding and are independently reviewed.',
    ], 'Control procedures, biodiversity management plan, contractor inductions, threshold breach and corrective-action records.',
    'Put a written, owned control in place for each of your top three pressures at every significant site.',
    'Policies change nothing on the ground until someone at the site is responsible for a specific control.', 'practice', 8, 'ng-bap:S6 ifc-ps:PS6 tnfd:P', ALL),
    i(24, 'act', 'Suppliers', 'Are high-risk suppliers and raw materials traced, held to written requirements and helped to improve?', [
      'Suppliers are chosen on price alone.',
      'Suppliers are asked to sign a statement and nothing is checked.',
      'High-risk materials and suppliers are identified.',
      'They are traced to origin in proportion to risk, and contracts cover legality, conversion, protected species, pollution and grievance.',
      'Evidence is verified by risk-based checks, and small suppliers get templates, training and time to improve.',
      'Suspension is kept for serious breach, and most high-risk volume is located on a map and traceable.',
    ], 'Supplier risk tiers, traceability records, contract clauses, questionnaire responses, audit results, supplier support records.',
    'Rank suppliers by risk, trace the high-risk ones to where the material comes from, and write your requirements into contracts.',
    'For most businesses the largest effects on nature sit in the supply chain, and buyers increasingly require proof of origin.', 'process', 12, 'ng-bap:S6 gbf:T15 ifc-ps:PS6', ALL),
    i(25, 'act', 'Credits, Offsets and Claims', 'Do any biodiversity credits, offsets or public claims pass an integrity check before use?', [
      'Claims such as "nature positive" are made freely.',
      'Trees planted or money pledged are presented as outcomes.',
      'Claims are reviewed by the communications team.',
      'Each claim has a defined boundary, baseline, measure and time period, and states whether it concerns an activity, a contribution, a site or the whole enterprise.',
      'Credits and offsets pass all ten integrity tests, including additionality, durability, leakage, community rights and no double counting, with legal and ecological review.',
      'Limitations, reversals and shared contribution are disclosed, and unsupported claims have been withdrawn.',
    ], 'Claims register, integrity checklist for each credit or offset, legal and ecological review, registry records.',
    'Keep a register of every nature claim and put each credit or offset through the ten-point integrity check before use.',
    'An unsupported claim is a legal and reputational liability, and weak credits pay for harm that then goes ahead.', 'assurance', 8, 'ng-bap:INTEG gbf:T19 gbf:T15', ALL),
    i(26, 'act', 'Client Due Diligence', 'Are high-risk transactions subject to enhanced due diligence, with conditions written into the agreement?', [
      'Nature is not part of credit or investment review.',
      'It is noted in the file with no effect on the decision.',
      'A checklist is used for some transactions.',
      'High-risk transactions are assessed for legality, location, client capacity, hierarchy, people, supply chain and claims.',
      'Conditions, action-plan dates, reporting and remedies are written in as covenants and monitored through the life of the facility.',
      'Breaches are acted on, and no product is labelled green on eligibility alone.',
    ], 'Due-diligence files, covenant terms, monitoring reports, breach and waiver records.',
    'Apply an enhanced due-diligence checklist to high-risk transactions and write the conditions into the agreement.',
    'A covenant is the point at which a financier\'s policy becomes something a client must actually do.', 'process', 12, 'ng-bap:FI gbf:T15 ifc-ps:PS6', FI),
    i(27, 'act', 'Stewardship', 'Does the institution set time-bound expectations for clients and investees and follow them up?', [
      'There is no engagement on nature.',
      'It is raised in passing.',
      'Priority clients have been asked about nature.',
      'Time-bound expectations are set for priority clients or investees, with milestones.',
      'Progress is tracked, the institution votes or escalates where it can, and supports small clients to change.',
      'Where engagement fails, it exits responsibly, and results are reported.',
    ], 'Engagement plan, client milestones, voting and escalation records, exit decisions.',
    'Set dated expectations for your priority clients or investees and record what happens when they are missed.',
    'Leaving a client at once moves the harm elsewhere; patient pressure with a deadline is more likely to change it.', 'practice', 12, 'ng-bap:FI gbf:T15 gbf:T19', FI),
    i(28, 'act', 'Closure and Restoration', 'Is closure designed and funded from the start, with rehabilitation judged by ecological condition?', [
      'Closure has not been considered.',
      'It is left for the end of the project.',
      'A closure plan exists without funding.',
      'Closure is designed from the outset, with progressive rehabilitation funded.',
      'Success is measured against a reference ecosystem: vegetation, soil, water, invasive species and agreed community land use.',
      'Rehabilitated land is monitored for years after handover and liabilities are fully funded.',
    ], 'Closure plan, financial provision, rehabilitation monitoring against a reference, community land-use agreement.',
    'Design closure at the start, fund progressive rehabilitation, and measure it by condition against a reference ecosystem.',
    'Seedlings planted or hectares handed over do not show that land has recovered.', 'system', 16, 'ng-bap:PRJ ifc-ps:PS6', PRJ),
    // ---- Stage 7: Track, assure and disclose (gate G4) ----
    i(29, 'track', 'Indicators', 'Are results tracked with indicators that show pressure, the state of nature, action and effects on people?', [
      'Nothing is measured.',
      'Activities are counted, such as trees planted.',
      'One or two indicators are tracked.',
      'At least two decision-useful indicators are tracked; larger organisations cover pressure, state, response, people and finance.',
      'Each indicator has a definition, unit, baseline, owner and method, and variance from target is explained.',
      'Indicators show whether ecological condition is actually changing and are reviewed every quarter.',
    ], 'Indicator definition sheets, data returns, variance analysis, quarterly review notes.',
    'Track at least two indicators that would change a decision, and add one that shows the state of nature, not only your activity.',
    'Counting activity shows effort; only pressure and condition indicators show whether nature is better off.', 'system', 8, 'ng-bap:S7 tnfd:MT gbf:T15 ifrs-s1:METRICS', ALL),
    i(30, 'track', 'Incidents and Grievances', 'Are incidents and complaints recorded, put right and closed, with no retaliation?', [
      'Incidents and complaints are not recorded.',
      'They are handled quietly when they arise.',
      'A log exists.',
      'Thresholds for immediate notification are set, harm is contained, statutory reports are made and affected people are engaged.',
      'Several channels exist, including an anonymous one, with timelines, appeal and protection from retaliation.',
      'Causes are investigated, closure is confirmed with the people affected, and trends are reviewed.',
    ], 'Incident and grievance registers, notification thresholds, investigation reports, closure confirmations.',
    'Keep one register of incidents and complaints, set a response time, and protect anyone who raises a concern.',
    'A spill or a complaint handled early is contained; one that is hidden becomes a liability and a conflict.', 'process', 6, 'ng-bap:S7 ungp:REMEDY ifc-ps:PS1', ALL),
    i(31, 'track', 'Yearly Review', 'Is performance reviewed each year and reported to those who need it?', [
      'There is no review.',
      'Results are looked at when someone asks.',
      'A yearly summary is produced.',
      'Management reviews performance against targets, incidents and new requirements, and approves corrective actions.',
      'Evidence is given to customers, lenders or the Business Advisory Group using the standard return, without double counting.',
      'The review changes targets, budgets and priorities, and is signed off by the chief executive and the board.',
    ], 'Annual management review record, corrective-action plan, annual return or evidence pack, sign-offs.',
    'Hold a yearly review of results, incidents and new requirements, and send the evidence to those who ask for it.',
    'Without a yearly review the cycle stops at the first plan and nothing is learned.', 'process', 6, 'ng-bap:S7 tnfd:P ifrs-s1:GOV', ALL),
    i(32, 'track', 'Data Controls', 'Can every reported figure be traced to its source, with estimates and corrections marked?', [
      'Figures cannot be traced.',
      'They sit in one person\'s spreadsheet.',
      'Sources are kept for most figures.',
      'Definitions, units, boundaries and methods are approved before collection, and source records, map files and approvals are retained.',
      'Measured, modelled, estimated and supplier-reported data are kept apart, and corrections and restatements are recorded.',
      'Access and version control are in place and totals reconcile across sites, value chain and finance without double counting.',
    ], 'Data dictionary, source records, change log, restatement notes, reconciliation between site and enterprise totals.',
    'Approve definitions before collecting data, keep the source for every figure, and mark what is measured and what is estimated.',
    'Numbers that cannot be traced cannot be relied on, by management or by anyone outside.', 'system', 12, 'ng-bap:S7 tnfd:MT', FULL),
    i(33, 'track', 'Assurance', 'Are controls, data and claims tested independently of the people responsible for them?', [
      'Nothing is tested.',
      'Management reviews its own work.',
      'Internal audit has looked at part of the process.',
      'Internal audit tests governance, controls, data and claims, and specialists review ecological conclusions.',
      'Material disclosures have independent assurance from a competent provider, with scope and limits stated.',
      'Findings are remedied on time, and a qualified or negative conclusion is published as given.',
    ], 'Internal audit reports, technical review reports, assurance statement with scope and criteria, management responses.',
    'Have internal audit test your nature controls and data, and plan proportionate independent assurance of what you publish.',
    'Independent testing is what lets a board, a lender or a regulator rely on what the organisation says.', 'assurance', 16, 'ng-bap:S7 tnfd:P ifrs-s1:GOV', FULL),
    i(34, 'track', 'Disclosure', 'Do public reports state the boundary, the basis, performance against targets, incidents and limitations?', [
      'Nothing is disclosed.',
      'Positive stories are published.',
      'A report describes policies and activities.',
      'Reports cover governance, strategy, risk and impact management, and metrics and targets, with boundary and reporting basis stated.',
      'Underperformance, incidents, restatements and limitations are reported alongside progress, and the board approves external statements.',
      'Reports reconcile with financial statements, permits and public claims, and state the assurance obtained.',
    ], 'Published report, reporting basis and boundary statement, board approval, reconciliation to other filings.',
    'Publish your boundary, methods, results against targets and limitations together, including what went wrong.',
    'Disclosure that leaves out failures is not believed, and a misleading statement is itself a breach.', 'process', 12, 'ng-bap:S7 tnfd:P gbf:T15 ifrs-s1:METRICS gri-101:MS', FULL),
  ],
  bands: V1_BANDS([
    'Foundational. Close legal and no-go gaps first and complete a 100-day plan.',
    'Developing. Extend assessment and controls to priority locations and value chains.',
    'Established. Strengthen outcomes, coverage and independent checking.',
    'Strong. Show that results last, are fair to people and are honestly reported.',
    'Leading. Demonstrate durable, verified outcomes and help others in the sector.',
  ]),
  weakestLinkFloor: 1.75,
  lenses: [
    { key: 'avoid', name: 'Avoid before offset', description: 'Is harm prevented at source before any restoration or offset is counted?', indicatorIds: [id(C, 7), id(C, 22), id(C, 23), id(C, 25)] },
    { key: 'people', name: 'People who depend on nature', description: 'Are the people who share the same water, land and living resources protected and heard?', indicatorIds: [id(C, 12), id(C, 21), id(C, 30)] },
    { key: 'evidence', name: 'Evidence that stands up', description: 'Could an independent reviewer trace and confirm what is claimed?', indicatorIds: [id(C, 15), id(C, 29), id(C, 32), id(C, 33), id(C, 34)] },
  ],
  related: [
    { frameworkId: 'craft-safeguards', label: 'Environmental and Social Safeguards Index' },
    { frameworkId: 'esg-self-assessment', label: 'ESG Self-Assessment' },
    { frameworkId: 'craft-sme-esg', label: 'Small Business ESG Starter Index' },
  ],
}
