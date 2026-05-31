/** Playable hero IDs used in gameplay (extend for PiBob Elegant, PiLily skins, etc.). */
export type PlayableCharacter =
  | "pibob"
  | "pibobspace"
  | "pibobelegant"
  | "pilily"
  | "pililysport"
  | "pililygolden"
  | "pimimi"

/** Hero line used for score-based collection unlocks (PiBob skins vs PiLily vs PiMimi). */
export type UnlockHeroFamily = "pibob" | "pilily" | "pimimi"

export type HeroPickupTheme = "default" | "space" | "elegant"
export type HeroCoinSoundVariant = "default" | "space"
/** Player sprite animation when a coin is collected. */
export type HeroCoinCollectPlayerAnim = "pop" | "spaceBounce" | "elegantBow" | "glance"

export interface HeroGameplayProfile {
  pickupTheme: HeroPickupTheme
  shieldDurationSec: number
  coinSoundVariant: HeroCoinSoundVariant
  coinCollectPlayerAnim: HeroCoinCollectPlayerAnim
}

const DEFAULT_PROFILE: HeroGameplayProfile = {
  pickupTheme: "default",
  shieldDurationSec: 10,
  coinSoundVariant: "default",
  coinCollectPlayerAnim: "pop",
}

const HERO_GAMEPLAY_PROFILES: Record<PlayableCharacter, HeroGameplayProfile> = {
  pibob: DEFAULT_PROFILE,
  pilily: { ...DEFAULT_PROFILE },
  pimimi: { ...DEFAULT_PROFILE },
  pililysport: {
    pickupTheme: "space",
    shieldDurationSec: 12,
    coinSoundVariant: "space",
    coinCollectPlayerAnim: "spaceBounce",
  },
  pililygolden: {
    pickupTheme: "elegant",
    shieldDurationSec: 14,
    coinSoundVariant: "default",
    coinCollectPlayerAnim: "glance",
  },
  pibobspace: {
    pickupTheme: "space",
    shieldDurationSec: 12,
    coinSoundVariant: "space",
    coinCollectPlayerAnim: "spaceBounce",
  },
  pibobelegant: {
    pickupTheme: "elegant",
    shieldDurationSec: 14,
    coinSoundVariant: "default",
    coinCollectPlayerAnim: "elegantBow",
  },
}

export function getHeroGameplayProfile(character: string): HeroGameplayProfile {
  if (character in HERO_GAMEPLAY_PROFILES) {
    return HERO_GAMEPLAY_PROFILES[character as PlayableCharacter]
  }
  return DEFAULT_PROFILE
}

/** Maps gameplay character id to the hero family that earns collection unlocks on a run. */
export function getUnlockHeroFamily(character: string): UnlockHeroFamily {
  if (character === "pilily" || character === "pililysport" || character === "pililygolden") {
    return "pilily"
  }
  if (character === "pimimi") return "pimimi"
  return "pibob"
}

export function isSpacePickupTheme(character: string): boolean {
  return getHeroGameplayProfile(character).pickupTheme === "space"
}

export function isElegantPickupTheme(character: string): boolean {
  return getHeroGameplayProfile(character).pickupTheme === "elegant"
}

export function getCoinCollectPlayerAnimation(character: string): {
  name: string
  durationSec: number
  target: "outer" | "inner"
} {
  const anim = getHeroGameplayProfile(character).coinCollectPlayerAnim
  if (anim === "spaceBounce") {
    return { name: "playerCollectSpaceBounce", durationSec: 0.38, target: "outer" }
  }
  if (anim === "elegantBow") {
    return { name: "playerCollectElegantBow", durationSec: 0.58, target: "inner" }
  }
  if (anim === "glance") {
    return { name: "playerCollectGlance", durationSec: 0.2, target: "outer" }
  }
  return { name: "playerCollectPop", durationSec: 0.34, target: "outer" }
}
