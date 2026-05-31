/** Arena-sized projectile motion — keeps pixel velocity when the playfield resizes. */

/** Readability test — Stage 1 travel only; rotation/visuals unchanged. */
export const STAGE1_GREEN_PROJECTILE_SPEED_MULTIPLIER = 1.03
export const STAGE1_RED_PROJECTILE_SPEED_MULTIPLIER = 1.02

export type ArenaSize = { width: number; height: number }

export function getStage1ProjectileSpeedMultiplier(
  type: "green_orb" | "red_spike",
  stage2Active: boolean
): number {
  if (stage2Active) return 1
  if (type === "green_orb") return STAGE1_GREEN_PROJECTILE_SPEED_MULTIPLIER
  if (type === "red_spike") return STAGE1_RED_PROJECTILE_SPEED_MULTIPLIER
  return 1
}

export function isValidArenaSize(arena: ArenaSize): boolean {
  return arena.width > 1 && arena.height > 1
}

/** Step position using speedX (% of width / tick) and speedY (% of height / tick). */
export function integrateProjectilePercent(
  x: number,
  y: number,
  speedX: number,
  speedY: number,
  arena: ArenaSize
): { x: number; y: number } {
  const w = Math.max(arena.width, 1)
  const h = Math.max(arena.height, 1)
  const xPx = (x / 100) * w + (speedX / 100) * w
  const yPx = (y / 100) * h + (speedY / 100) * h
  return { x: (xPx / w) * 100, y: (yPx / h) * 100 }
}

/** Preserve on-screen pixel velocity when arena width/height changes (e.g. HUD reflow). */
export function rescaleProjectileForArenaResize<
  T extends { x: number; y: number; speedX: number; speedY: number },
>(projectile: T, from: ArenaSize, to: ArenaSize): T {
  const fromW = Math.max(from.width, 1)
  const fromH = Math.max(from.height, 1)
  const toW = Math.max(to.width, 1)
  const toH = Math.max(to.height, 1)
  const xPx = (projectile.x / 100) * fromW
  const yPx = (projectile.y / 100) * fromH
  const vxPx = (projectile.speedX / 100) * fromW
  const vyPx = (projectile.speedY / 100) * fromH
  return {
    ...projectile,
    x: (xPx / toW) * 100,
    y: (yPx / toH) * 100,
    speedX: (vxPx / toW) * 100,
    speedY: (vyPx / toH) * 100,
  }
}
