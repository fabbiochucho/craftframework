// Nigeria: nature, worker compensation and sustainable-finance instruments that the Small Business ESG Starter and
// the Nature and Biodiversity index point to. Pending review, like every new entry: a curator checks each one
// against the source before organisations see it. Titles follow the starting legal map in the Nigeria Business Action
// Plan for Biodiversity (2026); summaries are CRAFT's own words. Numbering continues after the earlier Nigeria entries.
// Titles, citations, regulators and summaries were checked against the linked sources on 13 December 2026. Where the
// official copy could not be read (a missing or image-only file), the source is marked secondary and the note says so.
import type { LawEntry } from '../types.ts'
import { PHASE1_LAWS } from './phase1.ts'
import { PHASE1_EXTRA_LAWS } from './phase1Extra.ts'
import { TECH_LAWS } from './tech.ts'
import { entry as E, finalize, O, S } from './helpers.ts'

const CHECKED = '2026-12-13'
const CONFIRM = 'Confirm the current text, amendments and regulator directions before relying on this entry.'
const at = (e: LawEntry): LawEntry => ({ ...e, source: { ...e.source, checked: CHECKED }, reformNote: e.reformNote ?? CONFIRM })

export const NATURE_ESG_LAWS: LawEntry[] = finalize([
  E('NG', 'labour', {
    title: "Employees' Compensation Act, 2010", citation: 'Act No. 13 of 2010', regulator: 'Nigeria Social Insurance Trust Fund Management Board',
    source: S('https://lawcarenigeria.com/employees-compensation-act-2010/'),
    reformNote: "The link is a secondary copy: the official file on the Trust Fund's site could not be opened. Confirm the contribution rate and reporting period with the Trust Fund before relying on this entry.",
  }, 'Requires employers to pay a contribution (at least 1% of monthly payroll) into a fund that compensates workers for injury, disease, disability or death arising from work, and to report a workplace injury to the Board within 7 days. Applies to public and private employers.'),
  E('NG', 'sustainability', {
    title: 'Nigerian Sustainable Banking Principles', citation: "Central Bank of Nigeria and the Bankers' Committee, July 2012", regulator: 'Central Bank of Nigeria',
    source: O('https://www.cbn.gov.ng/Out/2012/CCD/Circular-NSBP.pdf'),
    reformNote: 'Confirm the implementing circular and any later Central Bank sustainable-finance directions before relying on this entry.',
  }, 'Nine principles that banks and development finance institutions are required to apply and report on, the first of which is managing environmental and social risk in lending. For a borrower this means a bank may ask about environmental and social practice before it lends.'),
  E('NG', 'sustainability', {
    title: 'Sustainability Disclosure Guidelines (Nigerian Exchange, formerly The Nigerian Stock Exchange)',
    citation: 'Issued by The Nigerian Stock Exchange; approved by the Securities and Exchange Commission on 9 November 2018',
    regulator: 'Nigerian Exchange Limited, with the Securities and Exchange Commission',
    source: O('https://doclib.ngxgroup.com/regulation-site/IssuersRules/Sustainability%20Disclosure%20Guidelines.pdf'),
  }, 'Sets out how listed companies should report on environmental, social and governance matters, in the annual report or a separate sustainability report. Reporting is expected of all listed companies and has been treated as mandatory for the Premium Board. It reaches unlisted suppliers indirectly, through the information listed customers ask them for.'),
  E('NG', 'sustainability', {
    title: 'Endangered Species (Control of International Trade and Traffic) Act', citation: 'Cap. E9, LFN 2004 (Act No. 11 of 1985), as amended in 2016',
    regulator: 'Federal Ministry of Environment (permits); enforced by the National Environmental Standards and Regulations Enforcement Agency',
    source: S('https://placng.org/lawsofnigeria/laws/E9.pdf'),
    reformNote: 'A replacement Endangered Species Conservation and Protection Bill has passed the National Assembly and, when last checked, was awaiting assent; it would repeal this Act. Confirm which law is in force.',
  }, 'Bans hunting, capturing or trading the animal species in its First Schedule, and allows dealing in Second Schedule species only under licence, with a permit for each import, export or re-export. It gives effect to the international convention on trade in endangered species. Anyone handling wildlife or wildlife products should check whether the species is listed and what licence or permit is needed.'),
  E('NG', 'sustainability', {
    title: 'National Park Service Act', citation: 'Cap. N65, LFN 2004 (Act No. 46 of 1999), as amended in 2006', regulator: 'National Park Service',
    source: S('https://placng.org/lawsofnigeria/laws/N65.pdf'),
  }, 'Protects national parks and the species and habitats in them, restricts entry, hunting, building and the introduction of species inside parks, and covers buffer zones, environmental impact assessment and prospecting for genetic material. An activity in or near a national park needs to be checked against it before it starts.'),
  E('NG', 'sustainability', {
    title: 'National Oil Spill Detection and Response Agency (Establishment) Act, 2006', citation: 'Act No. 15 of 2006', regulator: 'National Oil Spill Detection and Response Agency',
    source: O('https://nosdra.gov.ng/wp-content/uploads/2021/03/NOSDRA-ACT.pdf'),
    reformNote: 'The official copy is a scanned image; the reporting period and fines were read from a secondary copy. Confirm them with the Agency before relying on this entry.',
  }, "Requires anyone responsible for an oil spill to report it to the Agency in writing within 24 hours and to clean up and remediate the site, with daily fines for failing to report. The Agency coordinates spill response under the national contingency plan. This sits alongside the petroleum regulator's environmental requirements and licence conditions."),
  E('NG', 'sustainability', {
    title: 'National Biosafety Management Agency Act, 2015', citation: 'Act of 2015, as amended by the National Biosafety Management Agency (Amendment) Act, 2019', regulator: 'National Biosafety Management Agency',
    source: O('https://nbma.gov.ng/nbma-act/'),
  }, "Regulates modern biotechnology and genetically modified organisms. Importing, releasing or trading such organisms needs the Agency's permit and a risk assessment. Since 2019 it also covers gene editing, gene drives, synthetic biology and biosecurity, which need the Agency's approval."),
].map(at), [...PHASE1_LAWS, ...PHASE1_EXTRA_LAWS, ...TECH_LAWS])
