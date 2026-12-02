import { createFileRoute } from '@tanstack/react-router'
import { AppLayout } from '../components/AppLayout'
import { CopilotPanel } from '../components/admin/CopilotPanel'

// /curation: where a Copilot curator who is not the Super Admin reviews, edits and approves templates and answers
// expert questions. Admin is Super Admin only, and approval needs a second person, so curators need their own door.
// The server decides who is a curator (COPILOT_CURATORS); anyone else sees the panel's "curators only" message.
export const Route = createFileRoute('/curation')({ component: CurationRoute })

function CurationRoute() {
  return (
    <AppLayout>
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-bold text-emerald-900">Copilot curation</h1>
        <CopilotPanel />
      </div>
    </AppLayout>
  )
}
