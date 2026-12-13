// Recognised certifications, ratings and commitments an organisation may pursue after working through the
// Small Business ESG Starter or the Nature and Biodiversity index, with the steps to attain each, in CRAFT's own words.
// CRAFT does not certify, and a CRAFT score does not grant, or count towards, any of these. Scheme rules, fees and
// timelines change: check the scheme owner's current requirements before relying on anything here.

export const CERTIFICATION_NOTE =
  'CRAFT is not a certification and does not award any of these. They are run by other bodies, whose rules, fees and timelines change, so confirm the current requirements with the scheme owner before you commit. The steps below are a plain summary to help you choose and prepare.'

export type OrgCategory = 'sme' | 'corporate' | 'fi' | 'project' | 'producer'
export const ORG_CATEGORY_LABEL: Record<OrgCategory, string> = {
  sme: 'Small and medium enterprises',
  corporate: 'Large and listed companies',
  fi: 'Financial institutions',
  project: 'Projects and their lenders',
  producer: 'Farms, forests, fisheries and their supply chains',
}

export interface CertificationPathway {
  id: string
  name: string
  owner: string
  /** What kind of recognition it is. Only a certification is independently audited against a standard and awarded. */
  kind: 'certification' | 'rating' | 'commitment' | 'validation' | 'assurance'
  suits: OrgCategory[]
  verifies: string
  steps: string[]
  cycle: string
  /** How size or type of organisation changes the route. */
  byCategory?: string
  /** Which CRAFT work prepares the evidence. */
  prepare: string
}

export const CERTIFICATION_PATHWAYS: CertificationPathway[] = [
  {
    id: 'b-corp', name: 'B Corp Certification', owner: 'B Lab (in Africa, through B Lab Africa)', kind: 'certification',
    suits: ['sme', 'corporate'],
    verifies: 'The whole company, not one product: social and environmental performance, public transparency and legal accountability to all stakeholders.',
    steps: [
      'Check eligibility: a legally incorporated for-profit business that has been operating for at least 12 months.',
      'Meet the foundation requirements, including a baseline risk assessment.',
      'Adopt stakeholder governance: amend the governing documents so directors are accountable to all stakeholders, not only shareholders. In Nigeria this means changing the memorandum and articles and filing the change with the Corporate Affairs Commission.',
      'Meet the minimum criteria, tailored to size and sector, in each of seven impact topics: purpose and stakeholder governance; climate action; environmental stewardship and circularity; fair work; justice, equity, diversity and inclusion; human rights; government affairs and collective action.',
      'Have performance verified by an accredited independent assurance provider. Under the standards in force from 2026 every topic has to be met; a strong area no longer makes up for a weak one.',
      'Sign the agreement, pay the annual fee (scaled to revenue) and publish the company profile in the public B Corp directory.',
    ],
    cycle: 'Five-year cycle with continuous-improvement milestones and checks at year three and year five.',
    byCategory: 'Requirements are scaled by company size and sector, so a small business faces fewer and simpler criteria than a large one. Large and multinational groups have extra scoping and governance steps. Not open to charities, government bodies or businesses younger than 12 months.',
    prepare: 'Small Business ESG Starter (fair work, ethics, records, complaints) for the foundations; Nature and Biodiversity and the ESG Self-Assessment for climate and environmental stewardship; the Capacity Plan for the improvement milestones.',
  },
  {
    id: 'iso-14001', name: 'ISO 14001 environmental management system', owner: 'ISO, certified by accredited certification bodies', kind: 'certification',
    suits: ['sme', 'corporate', 'project'],
    verifies: 'That the organisation runs a working system to identify its environmental aspects and legal duties, set objectives, control operations and improve.',
    steps: [
      'Define the scope and get top-management commitment and an environmental policy.',
      'Identify environmental aspects and impacts, legal and other duties, risks and opportunities.',
      'Set objectives, operating controls, emergency preparedness, training and records.',
      'Run the system for some months, then carry out an internal audit and a management review.',
      'Choose an accredited certification body: a document review (stage 1), then an on-site audit (stage 2).',
      'Close any non-conformities to receive the certificate.',
    ],
    cycle: 'Three-year certificate with a surveillance audit each year and recertification in year three.',
    byCategory: 'The standard is the same for every size; a small business applies it with a short manual and a few procedures. Often asked of suppliers to multinationals.',
    prepare: 'Small Business ESG Starter (energy, waste, water, environmental rules) and Nature and Biodiversity stages 0, 1, 6 and 7.',
  },
  {
    id: 'iso-45001', name: 'ISO 45001 occupational health and safety', owner: 'ISO, certified by accredited certification bodies', kind: 'certification',
    suits: ['sme', 'corporate', 'project'],
    verifies: 'That the organisation runs a working system to prevent injury and ill health, with worker participation.',
    steps: [
      'Define scope, policy and leadership responsibilities, and how workers are consulted.',
      'Identify hazards, assess risks and list legal duties.',
      'Put controls, training, incident investigation and emergency arrangements in place.',
      'Internal audit and management review.',
      'Stage 1 and stage 2 audits by an accredited certification body; close non-conformities.',
    ],
    cycle: 'Three-year certificate with yearly surveillance audits.',
    byCategory: 'Most relevant to manufacturing, construction, logistics and health care, of any size.',
    prepare: 'Small Business ESG Starter (health and safety, working conditions, training, complaints).',
  },
  {
    id: 'sa8000', name: 'SA8000 decent work standard', owner: 'Social Accountability International, audited by accredited bodies', kind: 'certification',
    suits: ['sme', 'corporate', 'producer'],
    verifies: 'Decent working conditions at a workplace: no child or forced labour, health and safety, freedom of association, no discrimination, fair discipline, hours and pay, and a management system.',
    steps: [
      'Complete the self-assessment and train the internal social performance team.',
      'Close gaps on wages, hours, contracts, safety and grievance handling.',
      'Independent audit by an accredited certification body, including confidential worker interviews.',
      'Correct findings to receive the certificate.',
    ],
    cycle: 'Three-year certificate with regular surveillance audits, some unannounced.',
    prepare: 'Small Business ESG Starter (fair pay, working conditions, health and safety, complaints).',
  },
  {
    id: 'fairtrade', name: 'Fairtrade certification', owner: 'Fairtrade International, audited by FLOCERT', kind: 'certification',
    suits: ['producer', 'sme'],
    verifies: 'Fair terms of trade, a minimum price and premium, decent work and environmental practice for producer organisations, and correct handling by traders.',
    steps: [
      'Check that a Fairtrade standard exists for the product and the type of organisation (small-producer organisation, hired-labour estate or trader).',
      'Apply and complete the initial audit against the standard.',
      'Correct non-conformities to receive permission to trade or the certificate.',
      'Set up democratic decisions on the use of the premium, and keep traceability records.',
    ],
    cycle: 'Certification cycle of several years with regular audits.',
    byCategory: 'Small farmers certify as a group through their cooperative; estates and traders follow their own standards.',
    prepare: 'Nature and Biodiversity (supplier tracing, avoid first, site controls) and Small Business ESG Starter (fair pay, working conditions).',
  },
  {
    id: 'rainforest-alliance', name: 'Rainforest Alliance certification', owner: 'Rainforest Alliance, audited by authorised certification bodies', kind: 'certification',
    suits: ['producer', 'sme', 'corporate'],
    verifies: 'Sustainable farming (forests, climate, livelihoods and human rights) for crops such as cocoa, coffee, tea and bananas, and traceability through the supply chain.',
    steps: [
      'Register and define the scope: farm or farmer group, or a supply-chain actor.',
      'Map farms (location data is required) and run a risk assessment and internal inspections.',
      'Independent audit against the farm or supply-chain requirements.',
      'Close non-conformities; record volumes in the traceability platform.',
    ],
    cycle: 'Three-year cycle with yearly audits.',
    byCategory: 'Smallholders certify together as a managed group. The farm mapping also supports the European Union deforestation rules for cocoa and coffee.',
    prepare: 'Nature and Biodiversity stages 1, 2 and 6 (screening, location register, suppliers) and the agriculture sector playbook.',
  },
  {
    id: 'fsc', name: 'FSC forest management and chain of custody', owner: 'Forest Stewardship Council, audited by accredited certifiers', kind: 'certification',
    suits: ['producer', 'sme', 'corporate'],
    verifies: 'Responsible forest management at source, and that certified wood and paper are tracked through every company that handles them.',
    steps: [
      'Choose the certificate: forest management for forest owners, chain of custody for processors, printers and traders.',
      'Put the required management or tracking procedures in place.',
      'Main assessment by an accredited certification body, with stakeholder consultation for forests.',
      'Correct findings and sign the licence agreement.',
    ],
    cycle: 'Five-year certificate with a surveillance audit each year.',
    byCategory: 'Small and community forests can use simplified procedures or certify as a group.',
    prepare: 'Nature and Biodiversity (location register, priority locations, avoid first, suppliers).',
  },
  {
    id: 'rspo', name: 'RSPO sustainable palm oil', owner: 'Roundtable on Sustainable Palm Oil, audited by accredited certification bodies', kind: 'certification',
    suits: ['producer', 'corporate', 'sme'],
    verifies: 'That palm oil is produced without clearing primary forest or high conservation value areas and with respect for workers and communities, and is tracked through the supply chain.',
    steps: [
      'Become a member and choose the route: growers and mills, independent smallholder groups, or supply-chain companies.',
      'Assess land for high conservation value and high carbon stock before any new planting.',
      'Independent audit against the principles and criteria or the supply-chain standard.',
      'Correct findings and report volumes.',
    ],
    cycle: 'Five-year certificate with yearly surveillance audits.',
    prepare: 'Nature and Biodiversity (escalation, sensitive places, avoid first, people and fairness).',
  },
  {
    id: 'msc-asc', name: 'MSC (wild fisheries) and ASC (aquaculture)', owner: 'Marine Stewardship Council; Aquaculture Stewardship Council; independent assessment bodies', kind: 'certification',
    suits: ['producer', 'corporate'],
    verifies: 'Sustainable fish stocks, limited environmental impact and effective management for a fishery; responsible farming for an aquaculture site; and chain of custody for buyers.',
    steps: [
      'Pre-assessment to find gaps.',
      'Improvement work, often as a fishery or aquaculture improvement project.',
      'Full assessment by an accredited independent body, with public consultation.',
      'Chain-of-custody certification for each company handling the product.',
    ],
    cycle: 'Multi-year certificate with yearly surveillance.',
    prepare: 'Nature and Biodiversity and the fisheries sector playbook.',
  },
  {
    id: 'edge', name: 'EDGE and LEED green building certification', owner: 'EDGE: International Finance Corporation. LEED: US Green Building Council', kind: 'certification',
    suits: ['project', 'corporate', 'sme'],
    verifies: 'That a building is designed and built to use less energy and water and lower-impact materials than a local baseline (EDGE), or meets a wider points-based green building standard (LEED).',
    steps: [
      'Register the building project and model the design in the scheme\'s software or scorecard.',
      'Design audit by an accredited auditor or reviewer for a preliminary certificate.',
      'Build as designed and keep evidence of what was installed.',
      'Site audit after construction for the final certificate.',
    ],
    cycle: 'Awarded per building at completion; some levels need renewal.',
    prepare: 'Small Business ESG Starter (energy, water) and the infrastructure sector playbook.',
  },
  {
    id: 'green-key', name: 'Green Key for hotels and tourism sites', owner: 'Foundation for Environmental Education', kind: 'certification',
    suits: ['sme', 'corporate'],
    verifies: 'Environmental management, water, energy, waste, and guest and staff involvement at a hotel or tourism site.',
    steps: [
      'Apply through the national operator or the international office.',
      'Meet the required criteria and document them.',
      'On-site audit, then a decision by an independent jury.',
    ],
    cycle: 'Awarded for one year at a time, with regular audits.',
    prepare: 'Small Business ESG Starter and the tourism sector playbook.',
  },
  {
    id: 'ecovadis', name: 'EcoVadis sustainability rating', owner: 'EcoVadis', kind: 'rating',
    suits: ['sme', 'corporate'],
    verifies: 'A scorecard, not a certificate: environment, labour and human rights, ethics, and sustainable procurement, scored from documents and usually requested by a buyer.',
    steps: [
      'Register (often at a customer\'s invitation) and answer the questionnaire for your size, sector and country.',
      'Upload supporting documents: policies, actions and results.',
      'Analysts score the submission and issue a scorecard and medal level.',
      'Use the corrective-action plan and resubmit each year.',
    ],
    cycle: 'Scorecard valid for 12 months.',
    byCategory: 'The questionnaire is shorter for small companies.',
    prepare: 'Small Business ESG Starter covers the same four themes and produces the documents a first submission needs.',
  },
  {
    id: 'sbti', name: 'Science-based climate target validation', owner: 'Science Based Targets initiative', kind: 'validation',
    suits: ['corporate', 'sme', 'fi'],
    verifies: 'That a company\'s emissions-reduction target is in line with climate science. It validates the target, not performance.',
    steps: [
      'Commit, then measure scope 1, 2 and relevant scope 3 emissions.',
      'Set targets with the published criteria.',
      'Submit for validation and pay the fee.',
      'Announce the target and report progress each year.',
    ],
    cycle: 'Targets are reviewed and, where needed, revalidated at least every five years.',
    byCategory: 'A streamlined route exists for small and medium enterprises. Financial institutions follow their own criteria.',
    prepare: 'ISSB disclosures (scope 1, 2 and 3) and the ESG Self-Assessment.',
  },
  {
    id: 'fi-commitments', name: 'Equator Principles and the Principles for Responsible Banking', owner: 'Equator Principles Association; UNEP Finance Initiative', kind: 'commitment',
    suits: ['fi'],
    verifies: 'Commitments, not certifications. The Equator Principles apply environmental and social standards, including biodiversity, to project finance. The Principles for Responsible Banking commit a bank to align strategy with society\'s goals and report publicly.',
    steps: [
      'Board decision to adopt, and a gap analysis against the principles.',
      'Put policies, an environmental and social risk process and training in place.',
      'Sign and become a member.',
      'Publish the required reporting each year, with assurance or review where the framework asks for it.',
    ],
    cycle: 'Yearly public reporting.',
    byCategory: 'In Nigeria these sit alongside the Central Bank\'s Sustainable Banking Principles, which are a regulatory expectation and not optional.',
    prepare: 'Nature and Biodiversity, financial institution pathway (sector policies, portfolio screening, client due diligence, stewardship).',
  },
  {
    id: 'lender-standards', name: 'Lender environmental and social standards on a project', owner: 'The lender, for example under IFC Performance Standard 6 or World Bank ESS6', kind: 'assurance',
    suits: ['project'],
    verifies: 'Not a certificate: the lender\'s independent consultant confirms the project meets the lender\'s standard, including critical-habitat requirements, as a condition of finance.',
    steps: [
      'Environmental and social impact assessment with alternatives and critical-habitat assessment.',
      'Biodiversity management plan and, where needed, an action plan agreed with the lender.',
      'Review by the lender\'s independent environmental and social consultant before financial close.',
      'Covenants in the loan agreement, then monitoring reports and site visits through the loan.',
    ],
    cycle: 'Monitoring continues for the life of the loan.',
    prepare: 'Nature and Biodiversity, project pathway, and the IFC Performance Standards readiness check.',
  },
  {
    id: 'report-assurance', name: 'Independent assurance of a sustainability report', owner: 'An independent assurance provider, under an assurance standard', kind: 'assurance',
    suits: ['corporate', 'fi'],
    verifies: 'An assurance conclusion on stated information in a sustainability report, at limited or reasonable level. In Nigeria it supports reporting under the Financial Reporting Council roadmap: public-interest entities from 2028 and SMEs from 2030.',
    steps: [
      'Agree the subject matter, criteria, boundary and level of assurance.',
      'Prepare: documented methods, data controls and an evidence trail for every figure.',
      'The provider tests controls and data and reports findings.',
      'Publish the assurance statement with the report, including any qualification.',
    ],
    cycle: 'Each reporting year.',
    prepare: 'Nature and Biodiversity stage 7 (data controls, assurance, disclosure) and the ISSB disclosures screen.',
  },
]

export const pathwaysFor = (c?: OrgCategory) => (c ? CERTIFICATION_PATHWAYS.filter((p) => p.suits.includes(c)) : CERTIFICATION_PATHWAYS)
