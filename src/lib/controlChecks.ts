// Validator review rigour: the five control checks behind every validator score, and "not evidenced".
// A validator records whether the arrangement behind an indicator is designed, authorised, supported by a system,
// working in practice (tested) and traceable, plus whether it is adequate for the organisation and sustainable
// without outside support. The checks cap the score, so a policy that exists only on paper cannot score highly.
// Self-check: `node src/lib/controlChecks.test.ts`.

export const CHECK_VALUES = ['yes', 'no', 'not_tested'] as const
export type CheckValue = (typeof CHECK_VALUES)[number]

export const CONTROL_CHECKS = [
  { key: 'design', label: 'Designed', help: 'An appropriate policy, control or process exists.' },
  { key: 'authorisation', label: 'Authorised', help: 'Approved by the right authority and assigned to named people.' },
  { key: 'systemSupport', label: 'System support', help: 'Built into or enforced by a system. Manual is allowed but noted.' },
  { key: 'operating', label: 'Works in practice', help: 'Tested on samples and found to operate consistently.' },
  { key: 'traceability', label: 'Traceable', help: 'Records show what happened and who was responsible.' },
  { key: 'adequacy', label: 'Adequate', help: 'Right for the organisation\'s size, complexity and risk.' },
  { key: 'sustainability', label: 'Sustainable', help: 'Can keep running without temporary outside support.' },
] as const
export type CheckKey = (typeof CONTROL_CHECKS)[number]['key']
export type ControlChecks = Partial<Record<CheckKey, CheckValue>>

export const RESULTS = ['scored', 'not_evidenced', 'not_applicable'] as const
export type ScoreResult = (typeof RESULTS)[number]

export const isComplete = (c: ControlChecks | null | undefined): boolean => CONTROL_CHECKS.every(({ key }) => !!c?.[key])

/**
 * The highest score the checks allow, with the reason for each limit. A check that was not tested counts as not met:
 * a validator cannot credit what they did not examine. System support is noted but never caps.
 *   not designed → 1 · not authorised → 2 · not shown to work, or not traceable, or not adequate → 3 · not sustainable → 4
 */
export function scoreCap(c: ControlChecks): { max: number; reasons: string[] } {
  const met = (k: CheckKey) => c[k] === 'yes'
  const limits: [boolean, number, string][] = [
    [!met('design'), 1, 'not designed'],
    [!met('authorisation'), 2, 'not authorised'],
    [!met('operating'), 3, c.operating === 'not_tested' ? 'not tested in practice' : 'does not work in practice'],
    [!met('traceability'), 3, 'not traceable'],
    [!met('adequacy'), 3, 'not adequate for the organisation'],
    [!met('sustainability'), 4, 'not sustainable without outside support'],
  ]
  const hit = limits.filter(([on]) => on)
  const max = Math.min(5, ...hit.map(([, n]) => n))
  return { max, reasons: hit.filter(([, n]) => n === max).map(([, , r]) => r) }
}

/** Why a score is not allowed, or null when it is. Not evidenced is always recorded as 0 and needs no checks. */
export function scoreProblem(result: ScoreResult, score: number, checks: ControlChecks): string | null {
  if (result === 'not_evidenced') return score === 0 ? null : 'A "not evidenced" result is recorded as 0'
  if (result === 'not_applicable') return score === 0 ? null : 'A "not applicable" result is recorded as 0 and left out of the calculation'
  if (!isComplete(checks)) return 'Record all seven checks before scoring'
  const cap = scoreCap(checks)
  return score > cap.max ? `The checks allow at most ${cap.max} (${cap.reasons.join(', ')})` : null
}

// --- Findings: the risk band a score already carries, plus the audit class the validator gives it ----------------
// The band follows from the score (the same bands as self-assessment); the class is the validator's judgement.
export const DEFICIENCY_CLASSES = ['deficiency', 'significant_deficiency', 'material_weakness'] as const
export type DeficiencyClass = (typeof DEFICIENCY_CLASSES)[number]
export const DEFICIENCY_LABEL: Record<DeficiencyClass, string> = { deficiency: 'Deficiency', significant_deficiency: 'Significant deficiency', material_weakness: 'Material weakness' }
export type RiskBand = 'Critical' | 'High' | 'Moderate' | 'Low'
export const riskBand = (score: number): RiskBand => (score <= 1 ? 'Critical' : score === 2 ? 'High' : score === 3 ? 'Moderate' : 'Low')
/** A finding is a score of 3 or below; 4 and 5 carry no class. */
export const isFinding = (score: number): boolean => score <= 3
/** The class a band suggests. The validator may choose another: a low score on a minor control is not a material weakness. */
export const suggestedDeficiency = (score: number): DeficiencyClass | null =>
  ({ Critical: 'material_weakness', High: 'significant_deficiency', Moderate: 'deficiency', Low: null } as const)[riskBand(score)]

// --- Sampling: what was tested behind a score ---------------------------------------------------------------
export type Sampling = { population: number; sample: number; method: string; exceptions: number }
/** Untrusted input -> a sampling record, null when none was given, or a sentence saying what is wrong. */
export function parseSampling(input: unknown): Sampling | null | string {
  if (input == null) return null
  const { population, sample, method, exceptions } = input as Record<string, unknown>
  const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 10_000_000
  if (!whole(population) || !whole(sample) || !whole(exceptions) || typeof method !== 'string') return 'Give the population, the sample size, how the sample was picked and the exceptions found'
  if (population < 1 || sample < 1) return 'The population and the sample must be at least 1'
  if (sample > population) return 'The sample cannot be larger than the population'
  if (exceptions > sample) return 'There cannot be more exceptions than items sampled'
  if (!method.trim() || method.length > 300) return 'Say how the sample was picked (up to 300 characters)'
  return { population, sample, method: method.trim(), exceptions }
}
/** "10 of 400 tested (random by month), 1 exception" */
export const samplingText = (s: Sampling): string => `${s.sample} of ${s.population} tested (${s.method}), ${s.exceptions} exception${s.exceptions === 1 ? '' : 's'}`

// --- Not applicable ------------------------------------------------------------------------------------------
/**
 * Whether a "not applicable" still needs a second person: it must be agreed by a Lead who did not mark it.
 * Where the team has no other Lead (a sole validator, or the only Lead marked it) the marker's decision stands,
 * and the report says it was not second-checked.
 */
export function naNeedsApproval(markedBy: string, approvedBy: string | null | undefined, leads: readonly string[]): boolean {
  return !approvedBy && leads.some((l) => l !== markedBy)
}

export const CHECK_LABEL: Record<CheckValue, string> = { yes: 'Yes', no: 'No', not_tested: 'Not tested' }
