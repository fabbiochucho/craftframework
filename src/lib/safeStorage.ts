// Reading browser storage can throw, not just return null: Firefox raises NS_ERROR_ABORT and other browsers a
// SecurityError when storage is blocked (strict privacy settings, some private windows, embedded views). An unguarded
// read during the first render took the whole sign-in page down (Sentry, /auth, 15 Nov 2026).
// Self-check: `node src/lib/safeStorage.test.ts`.
export function readLocal(key: string, storage: () => Pick<Storage, 'getItem'> = () => localStorage): string | null {
  try {
    return storage().getItem(key)
  } catch {
    return null
  }
}
