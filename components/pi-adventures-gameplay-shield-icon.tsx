"use client"

import { useId } from "react"

const SIZE_PRESETS = {
  badge: {
    box: "w-[26px] h-[26px]",
    svg: "w-5 h-5",
    glowInset: "-inset-1",
    highlight: "top-0.5 left-[6px] w-2 h-2",
  },
  sm: {
    box: "w-[18px] h-[18px]",
    svg: "w-3.5 h-3.5",
    glowInset: "-inset-1",
    highlight: "top-0.5 left-1 w-1 h-1.5",
  },
  md: {
    box: "w-12 h-12",
    svg: "w-10 h-10",
    glowInset: "-inset-1.5",
    highlight: "top-2 left-5 w-2 h-3",
  },
  lg: {
    box: "w-9 h-9",
    svg: "w-7 h-7",
    glowInset: "-inset-1",
    highlight: "top-1.5 left-3.5 w-1.5 h-2",
  },
} as const

export type GameplayShieldIconSize = keyof typeof SIZE_PRESETS

export function GameplayShieldIcon({
  size = "md",
  glow = true,
  pulseGlow = false,
  gradientIdPrefix,
  className = "",
}: {
  size?: GameplayShieldIconSize
  glow?: boolean
  /** Subtle pickup-style halo pulse (rules / collection badge). */
  pulseGlow?: boolean
  gradientIdPrefix?: string
  className?: string
}) {
  const autoId = useId().replace(/:/g, "")
  const prefix = gradientIdPrefix ?? autoId
  const outerGrad = `${prefix}-shieldGradient`
  const innerGrad = `${prefix}-shieldInnerGradient`
  const preset = SIZE_PRESETS[size]

  return (
    <div className={`relative flex items-center justify-center ${preset.box} ${className}`}>
      {glow && (
        <div
          className={`absolute ${preset.glowInset} rounded-full blur-lg pointer-events-none ${
            pulseGlow ? "animate-rules-shield-glow" : ""
          }`}
          style={{
            background: "radial-gradient(circle, rgba(59, 130, 246, 0.6) 0%, transparent 70%)",
          }}
          aria-hidden
        />
      )}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`relative ${preset.svg} drop-shadow-[0_0_10px_rgba(59,130,246,0.8)] ${
          pulseGlow ? "animate-rules-shield-glow" : ""
        }`}
        aria-hidden
      >
        <path
          d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z"
          fill={`url(#${outerGrad})`}
          stroke="#3b82f6"
          strokeWidth="0.5"
        />
        <path
          d="M12 4L6 6.5v5c0 4.25 2.88 8.18 6 9.5 3.12-1.32 6-5.25 6-9.5v-5L12 4z"
          fill={`url(#${innerGrad})`}
        />
        <defs>
          <linearGradient id={outerGrad} x1="4" y1="2" x2="20" y2="19">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="50%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id={innerGrad} x1="6" y1="4" x2="18" y2="21">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="100%" stopColor="#60a5fa" />
          </linearGradient>
        </defs>
      </svg>
      <div
        className={`absolute ${preset.highlight} bg-white/40 rounded-full blur-[2px] rotate-12 pointer-events-none`}
        aria-hidden
      />
    </div>
  )
}
