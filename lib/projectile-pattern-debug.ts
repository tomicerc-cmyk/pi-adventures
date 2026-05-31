/** Dev-only projectile pattern logging (enable via localStorage). */

export type ProjectilePatternKind =
  | "straight"
  | "side"
  | "diagonal"
  | "normal"
  | "phase2_ricochet"

export type ProjectileFireMode = "pre100_scheduled" | "post100_moving"

export interface ProjectilePatternLogEntry {
  t: number
  score: number
  effectiveScore: number
  character: string
  enemyId: 1 | 2
  mode: ProjectileFireMode
  shotStyle: ProjectilePatternKind
  bulletCount: number
  patternEnemy: 1 | 2
}

export interface ProjectilePatternCounts {
  straight: number
  side: number
  diagonal: number
  normal: number
  phase2_ricochet: number
  spread: number
  moving: number
  total: number
}

const DEBUG_KEY = "pi-adventures-debug-patterns"

export function isProjectilePatternDebugEnabled(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(DEBUG_KEY) === "1"
  } catch {
    return false
  }
}

export function emptyPatternCounts(): ProjectilePatternCounts {
  return {
    straight: 0,
    side: 0,
    diagonal: 0,
    normal: 0,
    phase2_ricochet: 0,
    spread: 0,
    moving: 0,
    total: 0,
  }
}

export function recordPatternCounts(
  counts: ProjectilePatternCounts,
  entry: Pick<ProjectilePatternLogEntry, "shotStyle" | "bulletCount" | "mode">
): void {
  counts.total += 1
  if (entry.mode === "post100_moving") counts.moving += 1
  if (entry.shotStyle === "straight") counts.straight += 1
  else if (entry.shotStyle === "side") counts.side += 1
  else if (entry.shotStyle === "diagonal") counts.diagonal += 1
  else if (entry.shotStyle === "phase2_ricochet") counts.phase2_ricochet += 1
  else counts.normal += 1
  if (entry.bulletCount > 1) counts.spread += 1
}

declare global {
  interface Window {
    __piPatternLog?: ProjectilePatternLogEntry[]
    __piPatternCounts?: ProjectilePatternCounts
    __piPatternPrintSummary?: () => void
  }
}

export function logProjectilePatternSelection(entry: ProjectilePatternLogEntry): void {
  if (!isProjectilePatternDebugEnabled()) return
  const log = window.__piPatternLog ?? []
  log.push(entry)
  window.__piPatternLog = log
  const counts = window.__piPatternCounts ?? emptyPatternCounts()
  recordPatternCounts(counts, entry)
  window.__piPatternCounts = counts
  console.log(
    `[pattern] score=${entry.score} eff=${entry.effectiveScore} ${entry.character} E${entry.enemyId} ${entry.mode} style=${entry.shotStyle} bullets=${entry.bulletCount} patternEnemy=${entry.patternEnemy}`
  )
}

export function installPatternDebugHelpers(character: string): void {
  if (!isProjectilePatternDebugEnabled()) return
  window.__piPatternLog = []
  window.__piPatternCounts = emptyPatternCounts()
  window.__piPatternPrintSummary = () => {
    const counts = window.__piPatternCounts ?? emptyPatternCounts()
    const under200 = (window.__piPatternLog ?? []).filter((e) => e.score < 200)
    const byStyle = emptyPatternCounts()
    for (const e of under200) recordPatternCounts(byStyle, e)
    console.log(`[pattern summary] character=${character} shots before score 200:`, byStyle)
    console.table(under200.slice(-40))
  }
  console.info(
    `[pattern] Logging enabled for ${character}. Call __piPatternPrintSummary() or finish a run to score 200+.`
  )
}
