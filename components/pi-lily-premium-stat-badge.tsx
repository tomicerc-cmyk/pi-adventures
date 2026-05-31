"use client"

import { Clock } from "lucide-react"
import { GameplayShieldIcon } from "@/components/pi-adventures-gameplay-shield-icon"

/** Collection-card shield duration previews (visual only; not gameplay). */
export const PILILY_COLLECTION_SHIELD_PREVIEW_SEC = {
  classic: 10,
  sport: 12,
  golden: 14,
} as const

export function PiLilyPremiumStatBadge({
  durationSec,
  gradientIdPrefix = "pilily-badge",
}: {
  durationSec: number
  gradientIdPrefix?: string
}) {
  return (
    <div
      className="absolute right-2 bottom-[3.1rem] z-[3] pointer-events-none flex items-center gap-2 rounded-lg border px-2.5 py-1.5 backdrop-blur-[2px]"
      style={{
        background:
          "linear-gradient(145deg, rgba(15,23,42,0.72) 0%, rgba(30,27,75,0.55) 55%, rgba(15,23,42,0.78) 100%)",
        borderColor: "rgba(34, 211, 238, 0.28)",
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(59,130,246,0.15), 0 0 16px rgba(59,130,246,0.32), 0 2px 9px rgba(0,0,0,0.35)",
      }}
      aria-label={`Shield duration: ${durationSec} seconds`}
    >
      <div
        className="absolute inset-0 rounded-lg opacity-60 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 80% 100% at 20% 50%, rgba(59,130,246,0.22) 0%, transparent 70%)",
        }}
        aria-hidden
      />
      <GameplayShieldIcon
        size="badge"
        glow
        gradientIdPrefix={`${gradientIdPrefix}-shield`}
        className="shrink-0"
      />
      <Clock
        className="relative w-[18px] h-[18px] shrink-0 text-cyan-100/90 drop-shadow-[0_0_7px_rgba(34,211,238,0.65)]"
        strokeWidth={2.25}
        aria-hidden
      />
      <span
        className="relative text-sm font-black tabular-nums leading-none text-cyan-50"
        style={{
          textShadow:
            "0 0 9px rgba(34,211,238,0.75), 0 1px 0 rgba(251,191,36,0.35)",
        }}
      >
        {durationSec}
      </span>
    </div>
  )
}
