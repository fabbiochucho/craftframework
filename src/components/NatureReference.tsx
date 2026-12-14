// Screening and reference material for the Nature and Biodiversity and Small Business ESG Starter indices:
// the quick-start test (pathway and escalation triggers), the toolkit tables, sector playbooks and the
// certification pathways. Reference only; nothing here is scored.
import { useState } from 'react'
import { Accordion, Card, CardContent, CardHeader, CardTitle } from './ui'
import { ESCALATION_TRIGGERS, natureScreening, PATHWAY_LABEL, PATHWAYS, type NatureScreeningAnswers } from '../lib/indices/nature'
import { NATURE_SOURCE, NATURE_TOOLKIT, SECTOR_PLAYBOOKS, type ToolkitTable } from '../lib/natureToolkit'
import { CERTIFICATION_NOTE, ORG_CATEGORY_LABEL, pathwaysFor, type OrgCategory } from '../lib/certifications'

/** The quick-start test. Nothing in the nature index is scored until a pathway is chosen. */
export function NatureScreening({ answers, readOnly, onSave }: {
  answers?: NatureScreeningAnswers; readOnly: boolean; onSave: (a: NatureScreeningAnswers) => void
}) {
  const [draft, setDraft] = useState<Partial<NatureScreeningAnswers>>(answers ?? { triggers: {} })
  const result = answers ? natureScreening(answers) : null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick-start test: which pathway applies?</CardTitle>
        <p className="text-sm text-slate-500">
          Choose the pathway that fits the organisation, then answer the seven trigger questions.
          {result && <> Current result: <strong>{PATHWAY_LABEL[result.pathway]}</strong>{result.escalated && result.pathway === 'sme' ? ', moved to the full assessment because a high-risk trigger applies' : result.escalated ? ', with high-risk triggers that need specialist escalation' : ''}.</>}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-slate-800">Pathway</legend>
          {PATHWAYS.map(p => (
            <label key={p.key} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
              <input
                type="radio" name="nature-pathway" disabled={readOnly} className="mt-1 accent-emerald-700"
                checked={draft.pathway === p.key} onChange={() => setDraft({ ...draft, pathway: p.key })}
              />
              <span>
                <span className="font-semibold text-slate-900">{PATHWAY_LABEL[p.key]}</span>
                <span className="block text-slate-600">{p.who}</span>
                <span className="block text-xs text-slate-500">{p.depth}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-slate-800">High-risk triggers</legend>
          <p className="text-xs text-slate-500">Escalation overrides proportionality: one "yes" moves a small business or small project to the full assessment.</p>
          {ESCALATION_TRIGGERS.map(([k, label]) => (
            <label key={k} className="flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox" disabled={readOnly} className="mt-0.5 h-4 w-4 accent-emerald-700"
                checked={!!draft.triggers?.[k]} onChange={e => setDraft({ ...draft, triggers: { ...draft.triggers, [k]: e.target.checked } })}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {!readOnly && (
          <button
            type="button" disabled={!draft.pathway}
            onClick={() => onSave({ pathway: draft.pathway!, triggers: draft.triggers ?? {} })}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
          >
            {answers ? 'Update pathway' : 'Save pathway'}
          </button>
        )}
      </CardContent>
    </Card>
  )
}

function Table({ t }: { t: ToolkitTable }) {
  return (
    <div className="space-y-2">
      {t.note && <p className="text-xs text-slate-500">{t.note}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{t.columns.map(c => <th key={c} scope="col" className="border-b border-slate-200 py-1.5 pr-3 text-xs font-semibold text-slate-500">{c}</th>)}</tr></thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-100 align-top">
                {r.map((cell, j) => <td key={j} className={`py-1.5 pr-3 ${j === 0 ? 'font-medium text-slate-800' : 'text-slate-600'}`}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** The toolkit tables and sector playbooks, each folded away until opened. */
export function NatureToolkit() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Toolkit and sector playbooks</CardTitle>
        <p className="text-sm text-slate-500">{NATURE_SOURCE}</p>
      </CardHeader>
      <CardContent className="space-y-2">
        {NATURE_TOOLKIT.map(t => <Accordion key={t.id} title={t.title}><Table t={t} /></Accordion>)}
        {SECTOR_PLAYBOOKS.map(s => (
          <Accordion key={s.id} title={`Sector playbook: ${s.sector}`}>
            <Table t={{ id: s.id, title: s.sector, columns: ['Priority issue', 'Minimum action', 'Example indicator'], rows: s.rows, note: 'Common issues only. Add local law and ecology, and turn the rows that apply into a funded plan.' }} />
          </Accordion>
        ))}
      </CardContent>
    </Card>
  )
}

const KIND_LABEL = { certification: 'Certification', rating: 'Rating', commitment: 'Commitment', validation: 'Target validation', assurance: 'Independent assurance' } as const

/** Certifications and similar recognition an organisation of this type could pursue, with the steps to get there. */
export function CertificationPathways({ category }: { category?: OrgCategory }) {
  const list = pathwaysFor(category)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recognised certifications and how to attain them{category ? `: ${ORG_CATEGORY_LABEL[category].toLowerCase()}` : ''}</CardTitle>
        <p className="text-sm text-slate-500">{CERTIFICATION_NOTE}</p>
      </CardHeader>
      <CardContent className="space-y-2">
        {list.map(p => (
          <Accordion key={p.id} title={p.kind === 'certification' ? p.name : `${p.name} (${KIND_LABEL[p.kind].toLowerCase()}, not a certification)`}>
            <div className="space-y-2">
              <p><span className="font-semibold text-slate-800">Run by:</span> {p.owner}</p>
              <p><span className="font-semibold text-slate-800">Suits:</span> {p.suits.map(c => ORG_CATEGORY_LABEL[c]).join('; ')}</p>
              <p><span className="font-semibold text-slate-800">What it verifies:</span> {p.verifies}</p>
              <div>
                <p className="font-semibold text-slate-800">Steps</p>
                <ol className="ml-5 list-decimal space-y-1">{p.steps.map(s => <li key={s}>{s}</li>)}</ol>
              </div>
              <p><span className="font-semibold text-slate-800">Cycle:</span> {p.cycle}</p>
              {p.byCategory && <p><span className="font-semibold text-slate-800">By type of organisation:</span> {p.byCategory}</p>}
              <p><span className="font-semibold text-slate-800">Prepare with CRAFT:</span> {p.prepare}</p>
            </div>
          </Accordion>
        ))}
      </CardContent>
    </Card>
  )
}
