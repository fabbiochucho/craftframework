// What the NPHI review page tells a person when an assessment will not load (src/pages/NphiReviewPage.tsx).
// A missing assessment used to show the server's bare "Not found"; it now says what happened and what to do (#232).
// Self-check: `node src/lib/nphiReviewError.test.ts`.
export function nphiLoadError(status: number, serverMessage?: string): string {
  if (status === 403) return 'Only the institute, its invited independent assessor and the CRAFT team can see this assessment.'
  if (status === 404) return 'There is no NPHI, JEE or SPAR assessment at this link. It may have been removed, or the link is incomplete. Open the assessment from the institute’s dashboard instead.'
  return serverMessage || 'This assessment could not be loaded.'
}
