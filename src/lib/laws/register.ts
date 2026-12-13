import { PHASE1_LAWS } from './data/phase1.ts'
import { PHASE1_EXTRA_LAWS } from './data/phase1Extra.ts'
import { NORTH_LAWS } from './data/north.ts'
import { WEST_LAWS } from './data/west.ts'
import { CENTRAL_LAWS } from './data/central.ts'
import { EAST_LAWS } from './data/east.ts'
import { SOUTHERN_LAWS } from './data/southern.ts'
import { PHASE2_EXTRA_LAWS } from './data/phase2Extra.ts'
import { applyPatches } from './data/phase2Tightened.ts'
import { CONTINENTAL_LAWS } from './data/continental.ts'
import { TECH_LAWS } from './data/tech.ts'
import { TECH_AFRICA_LAWS } from './data/techAfrica.ts'
import { NATURE_ESG_LAWS } from './data/natureEsg.ts'
import { HELD_BACK_FIXES, HELD_BACK_FIXES_CHECKED, SOURCE_FIXES, SOURCE_FIXES_CHECKED } from './data/sourceFixes.ts'
import type { LawEntry } from './types.ts'

export const LAW_DATA_VERSION = 'CRAFT-LAW 1.6 (2026-12-13)'
/** Every batch's entries. Phase 2 batches are appended here as their data files land. */
export const LAW_REGISTER: LawEntry[] = applyPatches(applyPatches(
  applyPatches([...PHASE1_LAWS, ...PHASE1_EXTRA_LAWS, ...NORTH_LAWS, ...WEST_LAWS, ...CENTRAL_LAWS, ...EAST_LAWS, ...SOUTHERN_LAWS, ...PHASE2_EXTRA_LAWS, ...CONTINENTAL_LAWS, ...TECH_LAWS, ...TECH_AFRICA_LAWS, ...NATURE_ESG_LAWS]),
  SOURCE_FIXES, SOURCE_FIXES_CHECKED,
), HELD_BACK_FIXES, HELD_BACK_FIXES_CHECKED)

export function lawsFor(jurisdictions: string[], opts: { approvedOnly?: boolean } = {}): LawEntry[] {
  return LAW_REGISTER.filter((e) => jurisdictions.includes(e.jurisdiction) && (!opts.approvedOnly || e.review === 'approved'))
}
