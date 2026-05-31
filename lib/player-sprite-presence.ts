import type { CSSProperties } from "react"

/**
 * Visual-only framing for PiLily sprites (Classic / Sport / Golden).
 * PiBob is the reference (scale 1). PNG padding differs per skin;
 * applied inside the fixed layout box — no hitbox / position changes.
 */
export type PlayerSpritePresence = {
  scale: number
  /** Nudge downward (%) so feet stay grounded after scale. */
  translateYPct: number
  objectPosition?: string
}

/** PiBob reference = 1.0 (no entry). Tune PiLily variants to match on-screen presence. */
const PILILY_PRESENCE: Record<"pilily" | "pililysport" | "pililygolden", PlayerSpritePresence> = {
  /** Classic PiLily — +3% vs default */
  pilily: {
    scale: 1.03,
    translateYPct: 2,
    objectPosition: "center 100%",
  },
  /** Sport — 1.42 × 0.96 ≈ −4% */
  pililysport: {
    scale: 1.36,
    translateYPct: 11,
    objectPosition: "center 100%",
  },
  /** Golden — 1.43 × 0.98 ≈ −2% */
  pililygolden: {
    scale: 1.4,
    translateYPct: 9,
    objectPosition: "center 100%",
  },
}

/** Gameplay + game-over portrait tuning (w-20 / w-16 boxes). */
export function getPlayerSpritePresence(character: string): PlayerSpritePresence | null {
  if (character === "pilily" || character === "pililysport" || character === "pililygolden") {
    return PILILY_PRESENCE[character]
  }
  return null
}

/** Collection carousel cards — same presence, slightly less scale to avoid frame clip. */
export function getCollectionPortraitPresence(character: string): PlayerSpritePresence | null {
  const base = getPlayerSpritePresence(character)
  if (!base) return null
  return {
    ...base,
    scale: base.scale * 0.96,
    translateYPct: base.translateYPct + 1,
  }
}

/** Collection / non-gameplay portraits — scale only, no facing. */
export function playerSpritePresenceStyle(
  presence: PlayerSpritePresence | null | undefined
): CSSProperties | undefined {
  if (!presence) return undefined
  return {
    transform: `scale(${presence.scale}) translateY(${presence.translateYPct}%)`,
    transformOrigin: "center bottom",
    objectPosition: presence.objectPosition ?? "center bottom",
  }
}

/**
 * Gameplay hero img — PiLily framing only (mirror is on the outer player wrapper).
 */
export function playerGameplaySpriteStyle(
  presence: PlayerSpritePresence | null | undefined
): CSSProperties {
  if (!presence) return {}
  return {
    transform: `scale(${presence.scale}) translateY(${presence.translateYPct}%)`,
    transformOrigin: "center bottom",
    objectPosition: presence.objectPosition ?? "center bottom",
  }
}

