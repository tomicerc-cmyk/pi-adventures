/** Frontend-only PiBob collection skin (Classic / Space / Elegant). */
export type PiBobSkinId = "classic" | "space" | "elegant"

const STORAGE_KEY = "pi-adventures-pibob-skin"

export const PIBOB_SKIN_IMAGES: Record<PiBobSkinId, string> = {
  classic:
    "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0420-Gupzu2QXRrbqrWRQYkYvRLgBaS3uws.png",
  space: "/start-screen-pibob-space.png",
  elegant: "/start-screen-pibob-elegant.png",
}

export function readPiBobSkin(): PiBobSkinId {
  if (typeof window === "undefined") return "classic"
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === "space" || stored === "elegant" || stored === "classic") return stored
  return "classic"
}

export function writePiBobSkin(skin: PiBobSkinId): void {
  if (typeof window === "undefined") return
  localStorage.setItem(STORAGE_KEY, skin)
}

/** Maps collection skin to gameplay character id. */
export function piBobSkinToGameplayCharacter(
  skin: PiBobSkinId,
  options?: { elegantUnlocked?: boolean }
): "pibob" | "pibobspace" | "pibobelegant" {
  if (skin === "space") return "pibobspace"
  if (skin === "elegant" && options?.elegantUnlocked) {
    return "pibobelegant"
  }
  return "pibob"
}

export function gameplayCharacterToPiBobSkin(
  character: string
): PiBobSkinId {
  if (character === "pibobspace") return "space"
  if (character === "pibobelegant") return "elegant"
  return "classic"
}
