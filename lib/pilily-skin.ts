/** Frontend-only PiLily collection skin (Classic / Sport / Golden). */

export type PiLilySkinId = "classic" | "sport" | "golden"

const STORAGE_KEY = "pi-adventures-pilily-skin"

const PILILY_CLASSIC_IMAGE =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0421-uX2exehZZ679SteJCWOVtseaQLNaSB.png"

export const PILILY_SKIN_IMAGES: Record<PiLilySkinId, string> = {
  classic: PILILY_CLASSIC_IMAGE,
  sport: "/start-screen-pilily-sport.png",
  golden: "/start-screen-pilily-golden.png",
}

export function readPiLilySkin(): PiLilySkinId {
  if (typeof window === "undefined") return "classic"
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === "sport" || stored === "golden" || stored === "classic") return stored
  return "classic"
}

export function writePiLilySkin(skin: PiLilySkinId): void {
  if (typeof window === "undefined") return
  localStorage.setItem(STORAGE_KEY, skin)
}

/** Maps collection skin to gameplay character id. */
export function piLilySkinToGameplayCharacter(
  skin: PiLilySkinId,
  options?: { goldenUnlocked?: boolean }
): "pilily" | "pililysport" | "pililygolden" {
  if (skin === "sport") return "pililysport"
  if (skin === "golden" && options?.goldenUnlocked) {
    return "pililygolden"
  }
  return "pilily"
}

export function gameplayCharacterToPiLilySkin(character: string): PiLilySkinId {
  if (character === "pililysport") return "sport"
  if (character === "pililygolden") return "golden"
  return "classic"
}
