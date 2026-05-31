/**
 * Frame-by-frame projectile logging around shield expiry.
 * Enable: localStorage.setItem("pi-adventures-debug-shield-projectiles", "1")
 */

export const SHIELD_PROJECTILE_DEBUG_KEY = "pi-adventures-debug-shield-projectiles"

const PRE_BUFFER_MAX = 12
const POST_FRAMES_MAX = 16

export function isShieldExpiryProjectileDebugEnabled(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(SHIELD_PROJECTILE_DEBUG_KEY) === "1"
  } catch {
    return false
  }
}

/** Stage 2 crystal/lava trail rotation (degrees). */
export function projectileRenderRotationDeg(speedX: number, speedY: number): number {
  return (Math.atan2(speedY, speedX) * 180) / Math.PI
}

export interface ShieldProjectileFrameRow {
  frame: number
  t: number
  phase: "pre" | "expiry" | "post"
  shieldActive: boolean
  shieldTimeLeft: number
  stage2: boolean
  id: number
  x: number
  y: number
  speedX: number
  speedY: number
  rotationDeg: number
  deltaX: number
  deltaY: number
  speedXChanged: boolean
  speedYChanged: boolean
  removed: boolean
  blockedByShield: boolean
  note?: string
}

export interface ShieldProjectileMotionUpdate {
  id: number
  x: number
  y: number
  speedX: number
  speedY: number
  nextX: number
  nextY: number
  nextSpeedX: number
  nextSpeedY: number
  removed: boolean
  blockedByShield: boolean
}

declare global {
  interface Window {
    __piShieldProjLog?: ShieldProjectileFrameRow[]
    __piShieldProjPrint?: () => void
  }
}

let frameCounter = 0
let trackedId: number | null = null
let postFramesLeft = 0
let preBuffer: ShieldProjectileFrameRow[] = []
let fullLog: ShieldProjectileFrameRow[] = []

function formatRow(row: ShieldProjectileFrameRow): string {
  const flags = [
    row.removed ? "REMOVED" : null,
    row.blockedByShield ? "SHIELD_BLOCK" : null,
    row.speedXChanged ? "speedXΔ" : null,
    row.speedYChanged ? "speedYΔ" : null,
    row.note ?? null,
  ]
    .filter(Boolean)
    .join(" ")
  return (
    `[shield-proj] frame=${row.frame} phase=${row.phase} shield=${row.shieldActive} ` +
    `tLeft=${row.shieldTimeLeft}s stage2=${row.stage2} id=${row.id} ` +
    `x=${row.x.toFixed(3)} y=${row.y.toFixed(3)} ` +
    `speedX=${row.speedX.toFixed(4)} speedY=${row.speedY.toFixed(4)} ` +
    `rot=${row.rotationDeg.toFixed(2)}° ` +
    `Δx=${row.deltaX.toFixed(4)} Δy=${row.deltaY.toFixed(4)}` +
    (flags ? ` | ${flags}` : "")
  )
}

function pickTrackedId(updates: ShieldProjectileMotionUpdate[]): number | null {
  let best: ShieldProjectileMotionUpdate | null = null
  let bestAbsX = 0
  for (const u of updates) {
    if (u.removed || u.blockedByShield) continue
    if (u.y >= 78) continue
    const absX = Math.abs(u.speedX)
    if (absX > 0.08 && absX > bestAbsX) {
      bestAbsX = absX
      best = u
    }
  }
  return best?.id ?? null
}

function rowFromUpdate(
  u: ShieldProjectileMotionUpdate,
  frame: number,
  phase: ShieldProjectileFrameRow["phase"],
  shieldActive: boolean,
  shieldTimeLeft: number,
  stage2: boolean,
  note?: string
): ShieldProjectileFrameRow {
  const useAfter = !u.removed
  const x = useAfter ? u.nextX : u.x
  const y = useAfter ? u.nextY : u.y
  const speedX = useAfter ? u.nextSpeedX : u.speedX
  const speedY = useAfter ? u.nextSpeedY : u.speedY
  const deltaX = useAfter ? u.nextX - u.x : 0
  const deltaY = useAfter ? u.nextY - u.y : 0
  return {
    frame,
    t: performance.now(),
    phase,
    shieldActive,
    shieldTimeLeft,
    stage2,
    id: u.id,
    x,
    y,
    speedX,
    speedY,
    rotationDeg: projectileRenderRotationDeg(speedX, speedY),
    deltaX,
    deltaY,
    speedXChanged: useAfter && u.nextSpeedX !== u.speedX,
    speedYChanged: useAfter && u.nextSpeedY !== u.speedY,
    removed: u.removed,
    blockedByShield: u.blockedByShield,
    note,
  }
}

export function resetShieldExpiryProjectileDebug(): void {
  frameCounter = 0
  trackedId = null
  postFramesLeft = 0
  preBuffer = []
  fullLog = []
  if (typeof window !== "undefined") {
    window.__piShieldProjLog = []
  }
}

export function installShieldExpiryProjectileDebug(): void {
  if (!isShieldExpiryProjectileDebugEnabled()) return
  resetShieldExpiryProjectileDebug()
  window.__piShieldProjPrint = () => {
    const log = window.__piShieldProjLog ?? []
    console.log(`[shield-proj] Full capture (${log.length} rows), tracked id=${trackedId}`)
    console.table(log)
    const expiryIdx = log.findIndex((r) => r.phase === "expiry")
    if (expiryIdx >= 0) {
      const slice = log.slice(Math.max(0, expiryIdx - PRE_BUFFER_MAX), expiryIdx + POST_FRAMES_MAX + 1)
      console.log("[shield-proj] Window around expiry:")
      console.table(slice)
    }
  }
  console.info(
    "[shield-proj] Logging enabled. Pick up a shield, let it expire with diagonal shots on screen. " +
      "Call __piShieldProjPrint() for a table."
  )
}

export function onShieldPickupForProjectileDebug(): void {
  if (!isShieldExpiryProjectileDebugEnabled()) return
  trackedId = null
  postFramesLeft = 0
  preBuffer = []
  console.info("[shield-proj] Shield picked up — tracking armed (locking onto strongest diagonal).")
}

export function processShieldExpiryProjectileDebug(params: {
  shieldActive: boolean
  shieldTimeLeft: number
  shieldJustExpired: boolean
  stage2Active: boolean
  updates: ShieldProjectileMotionUpdate[]
}): void {
  if (!isShieldExpiryProjectileDebugEnabled()) return

  frameCounter += 1
  const frame = frameCounter
  const { shieldActive, shieldTimeLeft, shieldJustExpired, stage2Active, updates } = params

  const capturing = shieldActive || postFramesLeft > 0 || shieldJustExpired

  if (shieldActive && trackedId === null) {
    trackedId = pickTrackedId(updates)
    if (trackedId !== null) {
      console.info(`[shield-proj] Tracking projectile id=${trackedId}`)
    }
  }

  if (!capturing) return

  const tracked = trackedId !== null ? updates.find((u) => u.id === trackedId) : undefined

  if (!tracked) {
    if (trackedId !== null && (shieldActive || postFramesLeft > 0)) {
      const row: ShieldProjectileFrameRow = {
        frame,
        t: performance.now(),
        phase: shieldJustExpired ? "expiry" : postFramesLeft > 0 ? "post" : "pre",
        shieldActive,
        shieldTimeLeft,
        stage2: stage2Active,
        id: trackedId,
        x: NaN,
        y: NaN,
        speedX: NaN,
        speedY: NaN,
        rotationDeg: NaN,
        deltaX: 0,
        deltaY: 0,
        speedXChanged: false,
        speedYChanged: false,
        removed: true,
        blockedByShield: false,
        note: "tracked id not in update list",
      }
      const line = formatRow(row)
      console.log(line)
      fullLog.push(row)
      window.__piShieldProjLog = fullLog
    }
    if (shieldJustExpired) {
      flushExpiryReport()
      postFramesLeft = POST_FRAMES_MAX
    } else if (postFramesLeft > 0) {
      postFramesLeft -= 1
    }
    return
  }

  const phase: ShieldProjectileFrameRow["phase"] = shieldJustExpired
    ? "expiry"
    : postFramesLeft > 0
      ? "post"
      : "pre"

  const row = rowFromUpdate(
    tracked,
    frame,
    phase,
    shieldActive,
    shieldTimeLeft,
    stage2Active,
    shieldJustExpired ? "SHIELD_EXPIRED_THIS_FRAME" : undefined
  )

  const line = formatRow(row)
  console.log(line)
  fullLog.push(row)
  window.__piShieldProjLog = fullLog

  if (shieldActive && !shieldJustExpired) {
    preBuffer.push(row)
    if (preBuffer.length > PRE_BUFFER_MAX) preBuffer.shift()
  }

  if (shieldJustExpired) {
    console.log("[shield-proj] ========== SHIELD EXPIRED (compare pre vs post) ==========")
    console.table(preBuffer)
    console.log("[shield-proj] Expiry frame (tracked projectile):")
    console.table([row])
    const allOnExpiry = updates.map((u) =>
      rowFromUpdate(u, frame, "expiry", shieldActive, shieldTimeLeft, stage2Active)
    )
    console.log("[shield-proj] All projectiles on expiry frame:")
    console.table(allOnExpiry)
    flushExpiryReport()
    postFramesLeft = POST_FRAMES_MAX
  } else if (postFramesLeft > 0) {
    postFramesLeft -= 1
    if (postFramesLeft === 0) {
      console.log("[shield-proj] Post-expiry capture complete. Call __piShieldProjPrint() for full log.")
    }
  }
}

function flushExpiryReport(): void {
  const log = fullLog
  const pre = log.filter((r) => r.phase === "pre" && r.id === trackedId)
  const expiry = log.filter((r) => r.phase === "expiry" && r.id === trackedId)
  const post = log.filter((r) => r.phase === "post" && r.id === trackedId)
  if (pre.length && (expiry.length || post.length)) {
    const lastPre = pre[pre.length - 1]
    const firstPost = post[0] ?? expiry[0]
    if (lastPre && firstPost) {
      console.log("[shield-proj] DELTA at expiry (last pre → first post/expiry):", {
        id: trackedId,
        speedX: `${lastPre.speedX} → ${firstPost.speedX}`,
        speedY: `${lastPre.speedY} → ${firstPost.speedY}`,
        rotationDeg: `${lastPre.rotationDeg} → ${firstPost.rotationDeg}`,
        deltaX: `${lastPre.deltaX} → ${firstPost.deltaX}`,
        deltaY: `${lastPre.deltaY} → ${firstPost.deltaY}`,
      })
    }
  }
}
