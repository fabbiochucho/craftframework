// Gap-to-Action Copilot: when a capacity domain scores low, draft a starting point (an SOP, procurement template, board
// charter or policy) from the APPROVED template library only. The Ask-A-Question pattern:
//   • retrieval is from human-approved templates matched to the domain, organisation type and country; nothing else
//   • the model must answer from those templates and cite them; if they do not cover the gap it says so, and the
//     question goes to a human expert instead (netlify/functions/copilot.mts)
//   • every draft is watermarked as an AI-drafted starting point. It is never evidence and never changes a score:
//     a policy on paper is exactly what CRAFT's Paper Compliance Penalty discounts; only proof of use lifts a level.
// Self-check (level 1 of the pre-deployment tests, retrieval accuracy): `node src/lib/copilot.test.ts`.

export const TEMPLATE_KINDS = [
  { id: 'sop', label: 'Standard operating procedure' },
  { id: 'procurement', label: 'Procurement template' },
  { id: 'board_charter', label: 'Board charter' },
  { id: 'policy', label: 'Policy' },
  { id: 'other', label: 'Other' },
] as const
export type TemplateKind = (typeof TEMPLATE_KINDS)[number]['id']

export interface ActionTemplate {
  id: number
  title: string
  kind: TemplateKind
  /** Capacity domain ids this template helps close (e.g. "fin.3"); matched exactly. */
  domains: string[]
  /** Keywords matched against the domain name when no domain id matches. */
  keywords: string[]
  /** Organisation types and ISO-2 countries it suits; empty means any. */
  archetypes: string[]
  countries: string[]
  body: string
  source: string
  status: 'draft' | 'approved' | 'retired'
}

export interface GapContext { domainId: string; domainName: string; archetype: string; country: string }

export const MAX_TEMPLATES = 3
export const NOT_COVERED = 'NOT_COVERED'
export const WATERMARK = 'AI-drafted starting point from CRAFT-approved templates. Adapt it, adopt it through your own governance, and use it: this draft is not evidence and does not change your score.'

// A keyword matches as a whole word or phrase, never as part of a longer word ("board" must not match "onboarding").
const tokens = (s: string) => ` ${s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(' ')} `
const mentions = (text: string, keyword: string) => tokens(keyword).trim().length > 0 && tokens(text).includes(tokens(keyword))

/** The approved templates that fit this gap, best first. An exact domain match always outranks a keyword match. */
export function retrieve(templates: ActionTemplate[], gap: GapContext): ActionTemplate[] {
  const fits = (list: string[], value: string) => !list.length || list.some((x) => x.toLowerCase() === value.toLowerCase())
  return templates
    .filter((t) => t.status === 'approved' && fits(t.archetypes, gap.archetype) && fits(t.countries, gap.country))
    .map((t) => {
      const exact = t.domains.includes(gap.domainId) ? 100 : 0
      const overlap = t.keywords.filter((k) => mentions(gap.domainName, k)).length
      const local = (t.countries.length ? 2 : 0) + (t.archetypes.length ? 1 : 0)
      return { t, score: exact + overlap * 10 + local }
    })
    .filter((x) => x.score >= 10)
    .sort((a, b) => b.score - a.score || a.t.id - b.t.id)
    .slice(0, MAX_TEMPLATES)
    .map((x) => x.t)
}

export function systemPrompt(): string {
  return `You help African public institutions, civil society organisations and enterprises close a capacity gap by adapting approved templates.

Rules:
- Use ONLY the documents provided. Do not add requirements, laws, figures or practices that are not in them.
- Cite the documents you draw on.
- If the documents do not address the gap, reply with exactly ${NOT_COVERED} and nothing else. A human expert will answer instead.
- Write a practical starting draft the organisation can adapt: clear steps, roles and records to keep. Plain language; no legal advice.
- Respect the organisation's context. Do not lecture, rank or judge it.
- End with "Evidence that this is in use:" and list the records that would show the procedure is actually followed.`
}

export function userPrompt(gap: GapContext, note: string): string {
  return `Organisation type: ${gap.archetype || 'not stated'}. Country: ${gap.country || 'not stated'}.
Capacity area to strengthen: ${gap.domainName} (${gap.domainId}).${note ? `\nWhat the organisation says it needs: ${note}` : ''}

Draft a starting point from the documents.`
}

/**
 * The email that tells a curator what is waiting for them. A curator cannot approve a draft they wrote or last
 * edited, so those are left out of their count. Returns null when nothing is waiting for this person.
 */
export function curatorNotice(recipient: string, draftAuthors: string[], questions: number, adminUrl: string, from: string): { subject: string; text: string } | null {
  const me = recipient.trim().toLowerCase()
  const drafts = draftAuthors.filter((a) => a.trim().toLowerCase() !== me).length
  if (!drafts && !questions) return null
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const parts = [drafts && `${plural(drafts, 'template')} to approve`, questions && `${plural(questions, 'question')} to answer`].filter(Boolean)
  const steps = [
    `1. Sign in at ${adminUrl} with this email address (${recipient}). If you do not have a CRAFT account yet, choose Register there first and use this same address.`,
    `2. Open ${adminUrl}/curation. This is the curators' page. (The Super Admin reaches the same list under Admin, Copilot.)`,
    ...(drafts ? [
      '3. Under Templates, read each draft. Use Edit to open the full text.',
      '4. Tick "Select all drafts" (or tick only the ones you are happy with), then press "Approve selected".',
      '5. Press "Retire selected" for any draft that should not be used.',
    ] : []),
    ...(questions ? [`${drafts ? 6 : 3}. Under Questions for an expert, write an answer to each question and send it.`] : []),
  ]
  return {
    subject: `CRAFT Copilot: ${parts.join(' and ')}`,
    text: [
      'Hello,',
      '',
      `${from} asked for this note to be sent to you. You are a Copilot curator on CRAFT and there ${drafts + questions === 1 ? 'is' : 'are'} ${parts.join(' and ')}.`,
      '',
      ...(drafts ? ['Why it needs you: a template is given to Copilot only after a second person approves it. The person who loaded or last edited a draft cannot approve it, so these wait for you.', ''] : []),
      'What to do:',
      ...steps,
      '',
      'Approve a template only if you have read it and are content for organisations to receive drafts based on it. Each approval is recorded under your name.',
      '',
      'CRAFT, DiBadili Institute',
    ].join('\n'),
  }
}
