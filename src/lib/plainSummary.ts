// "In plain words": a short summary of one assessment's results for non-technical people, boards and teams. Written
// from the organisation's own scores: where it stands, its top gaps and the first steps. Pure; no React.
// Self-check: `node src/lib/plainSummary.test.ts`.
import { computeOrgScore, getReadinessClassification, type Question } from './data.ts'
import { LADDER_INDICATORS, LADDER_LEVELS, currentRung } from './capitalReadiness.ts'
import { ESG_QUESTIONS } from './esg.ts'
import type { IndexReport } from './reports/indexReport.ts'
import { IFC_STANDARDS, ifcResult, ifcStarted, type IfcAssessment } from './ifcPs.ts'

export interface PlainSummary {
  title: string
  /** One or two sentences: where the organisation stands. */
  standing: string
  gaps: { text: string; area: string }[]
  steps: string[]
}

const TOP = 3
const lowest = <T extends { score: number }>(xs: T[]) => [...xs].sort((a, b) => a.score - b.score).slice(0, TOP)
const unique = (xs: string[]) => [...new Set(xs.filter(Boolean))].slice(0, TOP)

/** Core assessment (dashboard), from the loaded question bank (the full text is private and loaded at runtime). */
export function coreSummary(questions: Question[], scores: Record<string, number>): PlainSummary | null {
  const answered = questions.filter((q) => scores[q.id] != null).map((q) => ({ q, score: scores[q.id] }))
  if (!answered.length) return null
  const composite = computeOrgScore(scores)
  const allWeak = answered.filter((a) => a.score <= 2)
  // Signed-out visitors and the demo get the public sample bank, where most questions have no wording; fall back to
  // the area so a gap never shows blank.
  const worded = lowest(allWeak.filter((a) => a.q.question.trim()))
  const byArea = [...new Set(allWeak.map((a) => a.q.domain))]
    .map((area) => ({ area, n: allWeak.filter((a) => a.q.domain === area).length, low: Math.min(...allWeak.filter((a) => a.q.domain === area).map((a) => a.score)) }))
    .sort((x, y) => x.low - y.low || y.n - x.n)
  const gaps = worded.length
    ? worded.map((a) => ({ text: a.q.question, area: a.q.domain }))
    : byArea.slice(0, TOP).map((g) => ({ text: `${g.n} answer${g.n === 1 ? '' : 's'} in ${g.area} scored 2 or below`, area: g.area }))
  const actions = unique(worded.map((a) => a.q.capacityAction.trim()))
  return {
    title: 'Core assessment',
    standing: `Your overall score is ${composite} out of 100: "${getReadinessClassification(composite).label}". This is based on the ${answered.length} questions you have answered so far.`,
    gaps,
    steps: !allWeak.length ? ['No answer is scored 2 or below. Keep your evidence up to date and finish any areas you have not answered.']
      : actions.length ? actions : ['Open Findings to see each gap and its suggested action, starting with the critical ones.'],
  }
}

/** Capital Readiness Ladder. Null until something is answered. */
export function ladderSummary(scores: Record<string, number>): PlainSummary | null {
  if (!LADDER_INDICATORS.some((i) => scores[i.id] != null)) return null
  const rung = currentRung(scores)
  const next = LADDER_LEVELS.find((l) => l.level === rung + 1)
  const reached = LADDER_LEVELS.find((l) => l.level === rung)
  if (!next) {
    return { title: 'Capital Readiness Ladder', standing: 'You have reached the top rung, Capital Market Readiness. Keep the evidence current so a validator can confirm it.', gaps: [], steps: ['Ask an accredited validator to confirm your rung.'] }
  }
  const inNext = LADDER_INDICATORS.filter((i) => i.level === next.level)
  const blank = inNext.filter((i) => scores[i.id] == null)
  const weak = lowest(inNext.filter((i) => scores[i.id] != null && scores[i.id] < 4).map((i) => ({ i, score: scores[i.id] })))
  const where = reached ? `You are on rung ${rung} of 7, ${reached.name}.` : 'You have not reached the first rung, Survival, yet.'
  return {
    title: 'Capital Readiness Ladder',
    standing: `${where} The next rung is ${next.name}: "${next.question}"${blank.length ? ` ${blank.length} of its questions ${blank.length === 1 ? 'is' : 'are'} still unanswered.` : ''}`,
    gaps: weak.map(({ i }) => ({ text: i.question, area: i.domain })),
    steps: unique([...(blank.length ? [`Answer the ${blank.length} remaining ${next.name} question${blank.length === 1 ? '' : 's'}.`] : []), ...weak.map(({ i }) => i.recommendation)]),
  }
}

/** IFC Performance Standards readiness. Null until the organisation has begun. */
export function ifcSummary(a: IfcAssessment): PlainSummary | null {
  if (!ifcStarted(a)) return null
  const r = ifcResult(a)
  const live = r.standards.filter((s) => s.applies)
  const unanswered = r.total - r.answered
  const noEvidence = r.gaps.filter((g) => g.needsEvidence).length
  const short = (id: string) => IFC_STANDARDS.find((s) => s.id === id)!.name
  // The weakest requirements first: not in place, then partly in place; unanswered ones are a step, not a gap.
  const rank = { no: 0, partial: 1, yes: 2 }
  const gaps = r.gaps.filter((g) => g.status && !g.needsEvidence).sort((x, y) => rank[x.status!] - rank[y.status!]).slice(0, TOP)
  return {
    title: 'IFC Performance Standards readiness',
    standing: `You are at ${r.score}% (${r.band}) against the ${live.length} IFC Performance Standard${live.length === 1 ? '' : 's'} that apply to you, with ${r.answered} of ${r.total} requirements answered. This is your own readiness check, not an IFC appraisal.`,
    gaps: gaps.map((g) => ({ text: g.text, area: `${g.ps} ${short(g.ps)}` })),
    steps: unique([
      r.undecided.length ? `Say whether ${r.undecided.join(', ')} appl${r.undecided.length === 1 ? 'ies' : 'y'} to you.` : '',
      unanswered ? `Answer the ${unanswered} remaining requirement${unanswered === 1 ? '' : 's'}.` : '',
      noEvidence ? `Note the evidence for the ${noEvidence} requirement${noEvidence === 1 ? '' : 's'} marked in place without any.` : '',
      r.gaps.length ? 'Download the action plan and give each gap an owner and a date.' : 'Keep the evidence current, and ask an independent reviewer to confirm it.',
    ]),
  }
}

/** ESG self-assessment. Null until something is answered. */
export function esgSummary(scores: Record<string, number>): PlainSummary | null {
  const answered = ESG_QUESTIONS.filter((q) => scores[q.id] != null).map((q) => ({ q, score: scores[q.id] }))
  if (!answered.length) return null
  const pillars = (['Environmental', 'Social', 'Governance'] as const).map((p) => {
    const xs = answered.filter((a) => a.q.pillar === p)
    return { p, avg: xs.length ? xs.reduce((s, a) => s + a.score, 0) / xs.length : null }
  }).filter((x) => x.avg !== null) as { p: string; avg: number }[]
  const weakest = [...pillars].sort((a, b) => a.avg - b.avg)[0]
  const weak = lowest(answered.filter((a) => a.score < 3))
  return {
    title: 'ESG self-assessment',
    standing: `${pillars.map((x) => `${x.p} ${x.avg.toFixed(1)}`).join(', ')} out of 5, from your own answers. ${weakest ? `${weakest.p} is your weakest area.` : ''}`.trim(),
    gaps: weak.map((a) => ({ text: a.q.question, area: a.q.pillar })),
    steps: weak.length ? unique(weak.map((a) => a.q.recommendation)) : ['No answer is below 3. Add evidence for your answers so they can be relied on.'],
  }
}

/** One CRAFT index, from its index report. Null until something is answered. */
export function indexSummary(r: IndexReport): PlainSummary | null {
  if (!r.answered) return null
  const band = r.band?.band.label
  return {
    title: r.title,
    standing: `${band ? `Your band is ${band}` : 'Your band is not set yet'}${r.band?.provisional ? ', provisional until every question is answered' : ''}. You have answered ${r.answered} of ${r.total} questions.`,
    gaps: r.weakest.slice(0, TOP).map((w) => ({ text: w.question, area: r.title })),
    steps: r.actions.length ? unique(r.actions.map((a) => a.mitigation)) : ['Start with the lowest-scored questions above, and add evidence for your answers.'],
  }
}
