// Nigeria: nature, worker compensation and sustainable-finance instruments that the Small Business ESG Starter and
// the Nature and Biodiversity index point to. Pending review, like every new entry: a curator checks each one
// against the source before organisations see it. Titles follow the starting legal map in the Nigeria Business Action
// Plan for Biodiversity (2026); summaries are CRAFT's own words. Numbering continues after the earlier Nigeria entries.
import type { LawEntry } from '../types.ts'
import { PHASE1_LAWS } from './phase1.ts'
import { PHASE1_EXTRA_LAWS } from './phase1Extra.ts'
import { TECH_LAWS } from './tech.ts'
import { entry as E, finalize, O, S } from './helpers.ts'

const CHECKED = '2026-12-13'
const CONFIRM = 'Confirm the current text, amendments and regulator directions before relying on this entry.'
const plac = (c: string) => S(`https://placng.org/lawsofnigeria/laws/${c}.pdf`)
const at = (e: LawEntry): LawEntry => ({ ...e, source: { ...e.source, checked: CHECKED }, reformNote: e.reformNote ?? CONFIRM })

export const NATURE_ESG_LAWS: LawEntry[] = finalize([
  E('NG', 'labour', { title: "Employees' Compensation Act, 2010", citation: 'Act of 2010', regulator: 'Nigeria Social Insurance Trust Fund', source: O('https://www.nsitf.gov.ng/') },
    'Requires employers to contribute to a fund that compensates workers for injury, disease, disability or death arising from work, and to report workplace injuries. Applies to public and private employers.'),
  E('NG', 'sustainability', { title: 'Nigerian Sustainable Banking Principles', citation: 'Central Bank of Nigeria and the Bankers\' Committee, July 2012', regulator: 'Central Bank of Nigeria', source: O('https://www.cbn.gov.ng/Out/2012/CCD/Circular-NSBP.pdf') },
    'Nine principles that banks, discount houses and development finance institutions are required to apply and report on, including managing environmental and social risk in lending. For a borrower this means a bank may ask about environmental and social practice before it lends.'),
  E('NG', 'sustainability', { title: 'Nigerian Exchange Sustainability Disclosure Guidelines', citation: 'Nigerian Exchange', regulator: 'Nigerian Exchange Limited', source: O('https://ngxgroup.com/') },
    'Sets out how listed companies are expected to report on environmental, social and governance matters. It reaches unlisted suppliers indirectly, through the information listed customers ask them for.'),
  E('NG', 'sustainability', { title: 'Endangered Species (Control of International Trade and Traffic) Act', citation: 'Cap. E9, LFN 2004, as amended', regulator: 'National Environmental Standards and Regulations Enforcement Agency', source: plac('E9') },
    'Controls the taking of, and trade in, listed wild animals and plants, and carries out the international convention on trade in endangered species. Anyone handling wildlife or wildlife products needs to check whether a species is listed and what permit is required.'),
  E('NG', 'sustainability', { title: 'National Park Service Act', citation: 'Cap. N65, LFN 2004', regulator: 'National Park Service', source: plac('N65') },
    'Protects national parks and the species and habitats in them, restricts activities inside parks, and addresses buffer zones and the taking of genetic material. An activity in or near a national park needs to be checked against it before it starts.'),
  E('NG', 'sustainability', { title: 'National Oil Spill Detection and Response Agency (Establishment) Act', citation: 'Act of 2006', regulator: 'National Oil Spill Detection and Response Agency', source: O('https://nosdra.gov.ng/') },
    'Sets duties to prevent, report, respond to and clean up oil spills, alongside the petroleum regulator\'s environmental requirements and licence conditions.'),
  E('NG', 'sustainability', { title: 'National Biosafety Management Agency Act', citation: 'Act of 2015, as amended', regulator: 'National Biosafety Management Agency', source: O('https://nbma.gov.ng/') },
    'Regulates modern biotechnology and genetically modified organisms. Importing, releasing or trading such organisms needs a permit and a risk assessment.'),
].map(at), [...PHASE1_LAWS, ...PHASE1_EXTRA_LAWS, ...TECH_LAWS])
