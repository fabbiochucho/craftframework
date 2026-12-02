// Changes to the validation rules that every accredited validator must read, confirm and pass a short check on
// before starting or finalising another independent validation. Add a change by appending to RULE_CHANGES;
// the daily job tells validators, and from then on the review endpoints hold them to it (netlify/lib/rule-changes.ts).

export type RuleChange = {
  id: string
  /** The day the change took effect (YYYY-MM-DD). Validators who registered on or after it are not asked. */
  date: string
  title: string
  summary: string[]
  quiz: { question: string; options: string[]; answer: number }[]
}

export const RULE_CHANGES: RuleChange[] = [
  {
    id: '2026-12-validation-rules',
    date: '2026-12-02',
    title: 'December 2026: findings, sampling, not applicable, and funder-commissioned validations',
    summary: [
      'A funding partner can now commission an independent validation and choose the validator. You see the organisation’s data only after the organisation accepts. The funder never sees it, and its own staff cannot be on your team.',
      'A score of 3 or below is a finding. Its risk band (Critical, High, Moderate) follows from the score. You also give it a class: deficiency, significant deficiency or material weakness.',
      'When you test a sample, record it on the indicator: the population, the sample size, how you picked it and the exceptions found.',
      'You can mark an indicator not applicable, with a reason. It is left out of the validated level. A Lead who did not mark it must agree it; if the team has no other Lead, your decision stands and the report says it was not second-checked.',
      'You can start the evidence request list from the engagement’s scope: one request per indicator, which you then trim.',
    ],
    quiz: [
      {
        question: 'A funding partner commissions you to validate an organisation. When can you see the organisation’s data?',
        options: ['As soon as the funder creates the engagement', 'Once you accept the engagement', 'Only after the organisation accepts', 'When the funder shares its own copy'],
        answer: 2,
      },
      {
        question: 'You score an indicator 2. What do you record about the finding?',
        options: ['Nothing more: the score is enough', 'A finding class of your choosing; the High risk band follows from the score', 'A risk band of your choosing; the class follows from the score', 'A qualification, always'],
        answer: 1,
      },
      {
        question: 'You are one of two Leads and you mark an indicator not applicable. What must happen before the review can be finalised?',
        options: ['Nothing: a Lead’s decision stands', 'The organisation must agree', 'The other Lead must agree it', 'The Super Admin must approve it'],
        answer: 2,
      },
      {
        question: 'You test 10 payment vouchers out of 400. Where does that go?',
        options: ['In the comment, in your own words', 'On the indicator: population, sample size, how it was picked, exceptions', 'In one sampling record for the whole review', 'It is not recorded'],
        answer: 1,
      },
    ],
  },
]

export const ruleChangeById = (id: string): RuleChange | undefined => RULE_CHANGES.find((c) => c.id === id)

/** The questions answered wrongly (0-based), given one chosen option per question. Empty = passed. */
export function wrongAnswers(change: RuleChange, answers: unknown): number[] {
  const given = Array.isArray(answers) ? answers : []
  return change.quiz.map((q, i) => (given[i] === q.answer ? -1 : i)).filter((i) => i >= 0)
}

/** What a validator is shown: never the answers. */
export const publicChange = (c: RuleChange) => ({ id: c.id, date: c.date, title: c.title, summary: c.summary, quiz: c.quiz.map((q) => ({ question: q.question, options: q.options })) })
