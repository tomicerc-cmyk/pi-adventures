"use client"

import type { CSSProperties, ReactNode } from "react"
import { Lock } from "lucide-react"
import {
  getCollectionPortraitPresence,
  playerSpritePresenceStyle,
} from "@/lib/player-sprite-presence"

/** Collection frame tier — Classic baseline, Space (blue), Elegant (gold). */
export type CollectionFrameTier = "classic" | "space" | "elegant"

export type HeroCollectionCardCharacter = {
  id?: string
  name: string
  image: string
}

const LOCKED_FOOTER_TEXT_CLASS =
  "mt-1 text-[9px] font-semibold text-amber-200/80 text-center leading-snug px-0.5"

export function CollectionGoldenCornerHighlights({ frameRadius }: { frameRadius: string }) {
  const cornerClass = `absolute w-9 h-9 pointer-events-none z-[5] ${frameRadius}`
  return (
    <>
      <div
        className={`${cornerClass} top-0 left-0 rounded-tl-[1.05rem] bg-gradient-to-br from-amber-100/55 via-amber-300/20 to-transparent`}
        aria-hidden
      />
      <div
        className={`${cornerClass} top-0 right-0 rounded-tr-[1.05rem] bg-gradient-to-bl from-amber-100/55 via-amber-300/20 to-transparent`}
        aria-hidden
      />
      <div
        className={`${cornerClass} bottom-0 left-0 rounded-bl-[1.05rem] bg-gradient-to-tr from-amber-200/35 via-amber-500/12 to-transparent`}
        aria-hidden
      />
      <div
        className={`${cornerClass} bottom-0 right-0 rounded-br-[1.05rem] bg-gradient-to-tl from-amber-200/35 via-amber-500/12 to-transparent`}
        aria-hidden
      />
    </>
  )
}

/** Hero collection card — layout & glow (PiBob / PiLily collections). */
export function HeroCollectionCharacterCard({
  character,
  isSelected,
  isLocked,
  collectionLocked,
  lockedLabel,
  defaultLockedLabel = "Collect 200 Coins to Unlock",
  enlarged,
  carousel,
  isCarouselCenter,
  collectionTier,
  premiumStatBadge,
  onClick,
}: {
  character: HeroCollectionCardCharacter
  isSelected: boolean
  isLocked?: boolean
  collectionLocked?: boolean
  lockedLabel?: string
  defaultLockedLabel?: string
  enlarged?: boolean
  carousel?: boolean
  isCarouselCenter?: boolean
  collectionTier?: CollectionFrameTier
  premiumStatBadge?: ReactNode
  onClick: () => void
}) {
  const isRewardLock = Boolean(isLocked && collectionLocked)
  const isCarouselActive = Boolean(carousel && isCarouselCenter)
  const showActiveGlow = carousel ? isCarouselActive : isSelected
  const showHeroBob = carousel ? isCarouselActive : isSelected && !isLocked

  const shellClass = carousel
    ? isCarouselActive
      ? "z-10"
      : ""
    : isSelected
      ? "scale-[1.04] z-10"
      : "scale-[0.98] opacity-85"

  const cardMaxW = carousel ? "w-[13.5rem]" : enlarged ? "max-w-[8.04rem]" : "w-[6rem]"
  const cardFlex = carousel || !enlarged ? "flex-none" : "flex-1 min-w-0"
  const lockIconClass = carousel
    ? "w-[3.2rem] h-[3.2rem]"
    : enlarged
      ? "w-[3.3rem] h-[3.3rem]"
      : "w-[2.75rem] h-[2.75rem]"
  const characterAreaFooterPad = carousel ? "pb-[3.2rem]" : "pb-[2.5rem]"
  const characterAreaPx = carousel ? "px-2" : "px-1.5"
  const nameTextClass = carousel ? "text-[11px]" : "text-[10px]"
  const footerPadX = carousel ? "px-2.5" : "px-1.5"
  const footerMinH = carousel ? "min-h-[3rem]" : "min-h-[2.35rem]"
  const footerPb = carousel ? "pb-2.5" : "pb-1.5"
  const activeCollectionTier = carousel ? collectionTier : undefined
  const isClassicCollection = activeCollectionTier === "classic"

  const frameBg =
    activeCollectionTier === "elegant"
      ? showActiveGlow
        ? "bg-gradient-to-b from-amber-950/50 via-purple-950/55 to-slate-950/65"
        : "bg-gradient-to-b from-amber-950/35 via-purple-950/45 to-slate-950/55"
      : activeCollectionTier === "space"
        ? showActiveGlow
          ? "bg-gradient-to-b from-cyan-950/40 via-purple-950/50 to-slate-950/55"
          : "bg-gradient-to-b from-cyan-950/28 via-purple-950/42 to-slate-950/50"
        : isClassicCollection
          ? "bg-slate-900/38"
          : showActiveGlow || (!carousel && isSelected)
            ? "bg-purple-900/45"
            : "bg-slate-900/35"

  const labelClass =
    isClassicCollection
      ? showActiveGlow
        ? "text-white/80"
        : "text-white/58"
      : activeCollectionTier === "elegant" && showActiveGlow
        ? "text-amber-200"
        : activeCollectionTier === "space" && showActiveGlow
          ? "text-cyan-200"
          : showActiveGlow
            ? "text-amber-300"
            : activeCollectionTier === "elegant"
              ? "text-amber-200/85"
              : activeCollectionTier === "space"
                ? "text-cyan-100/80"
                : "text-white/70"

  const frameRadius = carousel ? "rounded-[1.05rem]" : "rounded-[0.85rem]"
  const glowRadius = carousel ? "rounded-[1.15rem]" : "rounded-[0.95rem]"
  const glowInset =
    isClassicCollection ? "-inset-1" : carousel ? "-inset-2" : "-inset-1.5"

  const frameBorderClass =
    activeCollectionTier === "elegant"
      ? "border-2 border-amber-300/70"
      : activeCollectionTier === "space"
        ? "border border-cyan-400/45"
        : isClassicCollection
          ? "border border-slate-500/22"
          : "border border-white/10"

  const frameStyle: CSSProperties =
    activeCollectionTier === "elegant"
      ? {
          boxShadow:
            "inset 0 1px 0 rgba(255,251,235,0.22), inset 0 -1px 0 rgba(180,83,9,0.18), 0 0 18px rgba(251,191,36,0.28)",
        }
      : activeCollectionTier === "space"
        ? {
            boxShadow:
              "inset 0 1px 0 rgba(167,243,252,0.14), 0 0 14px rgba(34,211,238,0.16)",
          }
        : isClassicCollection
          ? { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)" }
          : { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)" }

  const selectionGlowStyle: CSSProperties =
    isClassicCollection
      ? { boxShadow: "0 0 7px rgba(148,163,184,0.14)" }
      : activeCollectionTier === "elegant"
        ? {
            boxShadow:
              "0 0 24px rgba(251,191,36,0.75), 0 0 40px rgba(245,158,11,0.45), 0 0 16px rgba(168,85,247,0.25)",
          }
        : activeCollectionTier === "space"
          ? {
              boxShadow:
                "0 0 18px rgba(34,211,238,0.48), 0 0 30px rgba(59,130,246,0.32)",
            }
          : {
              boxShadow: "0 0 20px rgba(251,191,36,0.65), 0 0 32px rgba(245,158,11,0.35)",
            }

  const selectionGlowBorderClass =
    isClassicCollection
      ? "border border-slate-400/28"
      : activeCollectionTier === "elegant"
        ? "border-2 border-amber-300/85"
        : activeCollectionTier === "space"
          ? "border-2 border-cyan-300/55"
          : "border-2 border-amber-400/70"

  const portraitPresenceStyle = playerSpritePresenceStyle(
    character.id ? getCollectionPortraitPresence(character.id) : null
  )

  const characterPortrait = (
    <div
      className={`absolute inset-0 ${characterAreaFooterPad} flex items-center justify-center ${characterAreaPx} pointer-events-none`}
    >
      {isLocked && (
        <div
          className={`absolute inset-0 ${frameRadius} bg-black/35 border border-amber-200/20 pointer-events-none z-[1]`}
        />
      )}
      <img
        src={character.image}
        alt={character.name}
        className={`relative z-[1] max-h-[82.5%] max-w-[94%] w-auto h-auto object-contain drop-shadow-lg ${
          activeCollectionTier === "elegant" && isCarouselActive
            ? "animate-pibob-elegant-card-float"
            : showHeroBob
              ? "animate-login-hero-bob"
              : ""
        } ${isLocked ? "opacity-[0.65]" : ""}`}
        style={portraitPresenceStyle}
        draggable={false}
      />
      {premiumStatBadge}
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center z-[2] pointer-events-none">
          <Lock
            className={`${lockIconClass} text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.75)]`}
            strokeWidth={2.25}
          />
        </div>
      )}
    </div>
  )

  const cardFooter = (
    <div
      className={`relative z-10 mt-auto shrink-0 ${footerPadX} ${footerPb} pt-1.5 ${footerMinH} flex flex-col justify-start`}
    >
      <span className={`${nameTextClass} font-bold truncate w-full text-center ${labelClass}`}>
        {character.name}
      </span>
      {isLocked ? (
        <span className={LOCKED_FOOTER_TEXT_CLASS}>{lockedLabel ?? defaultLockedLabel}</span>
      ) : (
        <span className={`${LOCKED_FOOTER_TEXT_CLASS} invisible select-none`} aria-hidden>
          &nbsp;
        </span>
      )}
    </div>
  )

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLocked && !isRewardLock}
      aria-disabled={isLocked || undefined}
      data-carousel-card
      className={`relative ${carousel ? "flex-none w-[13.5rem]" : `${cardFlex} ${cardMaxW}`} aspect-[9/16] transition-all duration-300 disabled:opacity-100 ${shellClass} ${
        isRewardLock ? "cursor-default" : isLocked ? "cursor-not-allowed" : ""
      }`}
    >
      {activeCollectionTier === "space" && (
        <div
          className={`absolute -inset-1 ${glowRadius} pointer-events-none z-0`}
          style={{
            boxShadow:
              "0 0 14px rgba(34,211,238,0.32), 0 0 22px rgba(59,130,246,0.22)",
            border: "1px solid rgba(34,211,238,0.22)",
          }}
          aria-hidden
        />
      )}
      {activeCollectionTier === "elegant" && (
        <div
          className={`absolute -inset-2 ${glowRadius} pointer-events-none z-0`}
          style={{
            boxShadow:
              "0 0 20px rgba(251,191,36,0.42), 0 0 34px rgba(245,158,11,0.28), 0 0 14px rgba(168,85,247,0.18)",
            border: "1px solid rgba(251,191,36,0.35)",
          }}
          aria-hidden
        />
      )}
      {showActiveGlow && (
        <div
          className={`absolute ${glowInset} ${glowRadius} ${selectionGlowBorderClass} pointer-events-none ${
            isClassicCollection ? "" : "animate-pulse"
          }`}
          style={selectionGlowStyle}
        />
      )}
      <div
        className={`relative z-[1] h-full w-full ${frameRadius} flex flex-col overflow-hidden ${frameBorderClass} ${frameBg} backdrop-blur-[2px]`}
        style={frameStyle}
      >
        {activeCollectionTier === "elegant" && (
          <>
            <div
              className="absolute inset-x-0 top-0 h-10 pointer-events-none z-[4] bg-gradient-to-b from-amber-200/12 to-transparent"
              aria-hidden
            />
            <CollectionGoldenCornerHighlights frameRadius={frameRadius} />
          </>
        )}
        {characterPortrait}
        {cardFooter}
      </div>
    </button>
  )
}

/** Main hero row card (simplified — no collection tier). */
export function MainHeroCharacterCard({
  character,
  isSelected,
  isLocked,
  collectionLocked,
  lockedLabel,
  defaultLockedLabel,
  onClick,
}: {
  character: HeroCollectionCardCharacter
  isSelected: boolean
  isLocked?: boolean
  collectionLocked?: boolean
  lockedLabel?: string
  defaultLockedLabel?: string
  onClick: () => void
}) {
  return (
    <HeroCollectionCharacterCard
      character={character}
      isSelected={isSelected}
      isLocked={isLocked}
      collectionLocked={collectionLocked}
      lockedLabel={lockedLabel}
      defaultLockedLabel={defaultLockedLabel}
      onClick={onClick}
    />
  )
}

export { LOCKED_FOOTER_TEXT_CLASS }
