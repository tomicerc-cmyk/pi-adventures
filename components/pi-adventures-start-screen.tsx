"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import useEmblaCarousel from "embla-carousel-react"
import { Volume2, VolumeX, HelpCircle, LogIn, User, Loader2, Trophy, Lock, X } from "lucide-react"
import {
  PiBobPremiumStatBadge,
  PIBOB_COLLECTION_SHIELD_PREVIEW_SEC,
} from "@/components/pi-bob-premium-stat-badge"
import type { PaymentStatus } from "@/hooks/use-pi-auth"
import { RulesOverlay } from "@/components/pi-adventures-rules-overlay"
import { formatLeaderboardDisplayTime } from "@/lib/completion-time"
import {
  HeroCollectionCharacterCard,
  MainHeroCharacterCard,
  LOCKED_FOOTER_TEXT_CLASS,
  type CollectionFrameTier,
} from "@/components/hero-collection-character-card"
import { PiLilyCollectionModal } from "@/components/pi-lily-collection"
import {
  PIBOB_SKIN_IMAGES,
  type PiBobSkinId,
} from "@/lib/pibob-skin"
import {
  PILILY_SKIN_IMAGES,
  type PiLilySkinId,
} from "@/lib/pilily-skin"
export type LoginCharacter =
  | "pibob"
  | "pibobspace"
  | "pibobelegant"
  | "pilily"
  | "pililysport"
  | "pililygolden"
  | "pimimi"

export interface LoginLeaderboardEntry {
  id?: string
  name: string
  score: number
  date: string
  pi_username?: string
  best_time?: number
  completion_time?: string
}

const PIBOB_ELEGANT_IMAGE = "/start-screen-pibob-elegant.png"
const PIBOB_SPACE_IMAGE = "/start-screen-pibob-space.png"

const LOCK_LABEL_PIMIMI = "Collect 200 Coins to Unlock"
const LOCK_LABEL_PIBOB_ELEGANT = "Collect 500 Coins to Unlock"
const LOCK_LABEL_PIBOB_SPACE = "Collect 300 Coins to Unlock"

/** Main hero row — PiBob skins live in PiBob Collection only. */
const MAIN_HEROES: { id: LoginCharacter; name: string; image: string }[] = [
  {
    id: "pibob",
    name: "PiBob",
    image: PIBOB_SKIN_IMAGES.classic,
  },
  {
    id: "pilily",
    name: "PiLily",
    image: PILILY_SKIN_IMAGES.classic,
  },
  {
    id: "pimimi",
    name: "PiMimi",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0424-pfHOz2cIwDvfqCW7rliylr3wzZ7B5p.png",
  },
]

function isPiBobHeroSelected(selectedCharacter: LoginCharacter): boolean {
  return (
    selectedCharacter === "pibob" ||
    selectedCharacter === "pibobspace" ||
    selectedCharacter === "pibobelegant"
  )
}

function isPiLilyHeroSelected(selectedCharacter: LoginCharacter): boolean {
  return (
    selectedCharacter === "pilily" ||
    selectedCharacter === "pililysport" ||
    selectedCharacter === "pililygolden"
  )
}

const FLOATING_PIS = [
  { left: "4%", top: "10%", size: 24, delay: "0s", duration: "9s" },
  { left: "88%", top: "14%", size: 20, delay: "1.2s", duration: "11s" },
  { left: "8%", top: "45%", size: 18, delay: "2.4s", duration: "10s" },
  { left: "94%", top: "38%", size: 22, delay: "0.8s", duration: "12s" },
  { left: "48%", top: "5%", size: 16, delay: "3s", duration: "8s" },
  { left: "76%", top: "55%", size: 20, delay: "1.8s", duration: "10s" },
  { left: "18%", top: "72%", size: 14, delay: "2.2s", duration: "13s" },
  { left: "62%", top: "68%", size: 17, delay: "0.5s", duration: "9s" },
]

const BG_IMAGE =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0339-OpZnv73qFruOKhLEcmF5BzWXqmPYpJ.png"

function FantasyBackground() {
  const particles = useMemo(
    () =>
      Array.from({ length: 52 }, (_, i) => ({
        id: i,
        left: (i * 19 + 7) % 100,
        top: (i * 23 + 11) % 100,
        size: 1.5 + (i % 3),
        delay: (i % 12) * 0.25,
        duration: 2.5 + (i % 6) * 0.5,
        color: ["#fbbf24", "#a855f7", "#f472b6", "#fde047"][i % 4],
      })),
    []
  )

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div
        className="absolute inset-0 bg-cover bg-no-repeat animate-login-ambient-drift"
        style={{
          backgroundImage: `url('${BG_IMAGE}')`,
          backgroundPosition: "center 20%",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/30 via-purple-900/15 to-slate-950/45" />
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[150%] h-[60%] opacity-55 animate-login-light-ray"
        style={{
          background:
            "radial-gradient(ellipse 45% 75% at 50% 0%, rgba(244,114,182,0.28) 0%, rgba(168,85,247,0.1) 45%, transparent 72%)",
        }}
      />

      {[0, 1, 2, 3].map((i) => (
        <div
          key={`ray-${i}`}
          className="absolute top-0 w-16 h-full animate-login-light-ray origin-top opacity-50"
          style={{
            left: `${15 + i * 22}%`,
            background: `linear-gradient(180deg, rgba(251,191,36,0.16) 0%, rgba(244,114,182,0.08) 35%, transparent 80%)`,
            animationDelay: `${i * 1.2}s`,
            filter: "blur(6px)",
          }}
        />
      ))}

      <div
        className="absolute inset-x-0 bottom-0 h-[42%] animate-login-fog"
        style={{
          background:
            "radial-gradient(ellipse 110% 65% at 50% 100%, rgba(168,85,247,0.16) 0%, transparent 68%)",
        }}
      />
      <div
        className="absolute inset-x-0 top-[12%] h-[30%] animate-login-fog"
        style={{
          animationDelay: "6s",
          background: "radial-gradient(ellipse 80% 50% at 60% 30%, rgba(251,191,36,0.08) 0%, transparent 70%)",
        }}
      />

      {FLOATING_PIS.map((pi, i) => (
        <div
          key={i}
          className="absolute font-bold text-amber-300/60 animate-login-float-pi select-none"
          style={{
            left: pi.left,
            top: pi.top,
            fontSize: pi.size,
            fontFamily: "serif",
            animationDelay: pi.delay,
            animationDuration: pi.duration,
            textShadow: "0 0 14px rgba(251,191,36,0.7)",
          }}
        >
          π
        </div>
      ))}

      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-full animate-login-particle"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            boxShadow: `0 0 ${p.size * 3}px ${p.color}`,
          }}
        />
      ))}
    </div>
  )
}

function HeroLogo() {
  return (
    <header className="flex flex-col items-center w-full shrink-0 pt-1 pb-3">
      <div
        className="text-[clamp(2.75rem,12vw,3.5rem)] font-bold text-amber-300 animate-login-pi-glow leading-none -mb-1"
        style={{ fontFamily: "serif" }}
      >
        π
      </div>
      <h1
        className="text-[clamp(1.85rem,8.5vw,2.4rem)] font-black tracking-[0.1em] text-center leading-none animate-login-title-pulse px-1"
        style={{
          background: "linear-gradient(180deg, #fffbeb 0%, #fde047 30%, #fbbf24 55%, #d97706 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          filter:
            "drop-shadow(0 0 18px rgba(251,191,36,0.95)) drop-shadow(0 0 36px rgba(245,158,11,0.6)) drop-shadow(0 2px 6px rgba(0,0,0,0.45))",
        }}
      >
        PI ADVENTURES
      </h1>
      <div className="mt-2.5 w-full max-w-[95%] rounded-lg border border-amber-300/25 bg-slate-950/25 px-2.5 py-2 backdrop-blur-[2px]">
        <p className="text-center text-[clamp(10.5px,3vw,12px)] text-amber-50/95 leading-snug font-semibold drop-shadow-md">
          Collect <span className="text-amber-300 font-bold">300 Pi coins</span> to reach{" "}
          <span className="text-violet-200 font-bold">Stage 2</span>.
        </p>
        <div className="my-1 h-px bg-gradient-to-r from-transparent via-amber-300/35 to-transparent" />
        <p className="text-center text-[clamp(10.5px,3vw,12px)] text-amber-50/95 leading-snug font-semibold drop-shadow-md">
          Collect <span className="text-amber-300 font-bold">500 Pi coins</span> to finish the game.
        </p>
      </div>
    </header>
  )
}

function LiveLeaderboard({
  entries,
  currentUsername,
  isLoading,
}: {
  entries: LoginLeaderboardEntry[]
  currentUsername?: string
  isLoading?: boolean
}) {
  return (
    <div className="w-full shrink-0">
      <div
        className="rounded-lg border border-white/15 overflow-hidden backdrop-blur-sm"
        style={{
          background: "linear-gradient(180deg, rgba(15,23,42,0.48) 0%, rgba(30,27,75,0.4) 100%)",
        }}
      >
        <div className="flex items-center justify-between px-2.5 py-1 border-b border-purple-500/20">
          <div className="flex items-center gap-1">
            <Trophy className="w-3 h-3 text-yellow-400 shrink-0" />
            <span
              className="text-[9px] font-black uppercase tracking-wider text-amber-100"
              style={{ textShadow: "0 0 8px rgba(251,191,36,0.6), 0 0 16px rgba(245,158,11,0.35)" }}
            >
              🏆 TOP 5 PI LEADERBOARD
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-login-live-blink" />
            <span className="text-[8px] font-bold text-green-400 uppercase">Live</span>
          </div>
        </div>

        {isLoading ? (
          <p className="text-center text-white/50 text-[10px] py-2.5 px-2 leading-snug animate-pulse">
            Loading leaderboard…
          </p>
        ) : entries.length === 0 ? (
          <p className="text-center text-white/50 text-[10px] py-2.5 px-2 leading-snug">
            No scores yet — be the first legend!
          </p>
        ) : (
          <div className="px-1.5 py-1 space-y-0.5">
            {entries.slice(0, 5).map((entry, idx) => {
              const displayName = entry.pi_username || entry.name
              const isYou = currentUsername && entry.pi_username === currentUsername
              const displayTime = formatLeaderboardDisplayTime(entry)
              const isFirst = idx === 0
              const rankLabel = `#${idx + 1}`
              return (
                <div
                  key={entry.id ?? `${displayName}-${idx}`}
                  className={`flex items-center gap-1 min-h-[1.125rem] px-1.5 py-0.5 rounded ${
                    isYou
                      ? "bg-yellow-500/15 border border-yellow-400/30"
                      : isFirst
                        ? "bg-amber-500/10 border border-amber-400/25"
                        : "bg-slate-900/30"
                  }`}
                >
                  <span
                    className={`shrink-0 w-4 text-center text-[9px] leading-none ${
                      isFirst ? "text-yellow-400" : "text-white/70"
                    }`}
                  >
                    {rankLabel}
                  </span>
                  <span className="text-white/35 text-[8px] leading-none shrink-0" aria-hidden>
                    |
                  </span>
                  <span
                    className={`min-w-0 flex-1 truncate text-[9px] leading-none ${
                      isYou ? "text-yellow-300 font-semibold" : isFirst ? "text-amber-100 font-semibold" : "text-white/85"
                    }`}
                  >
                    {displayName}
                  </span>
                  <span className="text-white/35 text-[8px] leading-none shrink-0" aria-hidden>
                    |
                  </span>
                  <span
                    className={`shrink-0 text-[9px] font-bold tabular-nums leading-none whitespace-nowrap ${
                      isFirst ? "text-yellow-400" : "text-white/90"
                    }`}
                  >
                    {entry.score} Coins
                  </span>
                  {displayTime ? (
                    <>
                      <span className="text-white/35 text-[8px] leading-none shrink-0" aria-hidden>
                        |
                      </span>
                      <span className="shrink-0 text-[9px] font-mono tabular-nums leading-none text-cyan-400/90 whitespace-nowrap">
                        {displayTime}
                      </span>
                    </>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function PiStatusBar({
  piUser,
  piIsLoading,
  piIsInitializing,
  onPiSignIn,
  onPlaySound,
}: {
  piUser: { username: string } | null
  piIsLoading: boolean
  piIsInitializing: boolean
  onPiSignIn: () => void
  onPlaySound: () => void
}) {
  if (piIsInitializing || piIsLoading) {
    return (
      <div className="w-full shrink-0 flex justify-center py-1">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/45 border border-purple-400/25 backdrop-blur-sm max-w-full">
          <Loader2 className="w-3 h-3 text-cyan-400 animate-spin shrink-0" />
          <span className="text-[10px] text-white/75 truncate">
            {piIsInitializing ? "Initializing Pi Network…" : "Connecting…"}
          </span>
        </div>
      </div>
    )
  }

  if (piUser) {
    return (
      <div className="w-full shrink-0 flex justify-center py-0.5">
        <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900/40 border border-green-400/25 backdrop-blur-sm">
          <User className="w-3 h-3 text-green-400 shrink-0" />
          <span className="text-[10px] text-green-200/90 truncate max-w-[200px]">
            @{piUser.username}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full shrink-0 flex justify-center py-1">
      <button
        type="button"
        onClick={() => {
          onPlaySound()
          onPiSignIn()
        }}
        className="flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-yellow-500 to-amber-400 text-slate-900 font-bold text-[10px] shadow-[0_0_14px_rgba(251,191,36,0.35)] active:scale-95"
      >
        <LogIn className="w-3 h-3 shrink-0" />
        Sign in with Pi
      </button>
    </div>
  )
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 w-full shrink-0 py-1">
      <div className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-400/50 to-transparent" />
      <span className="text-amber-400/70 text-[8px]">◆</span>
      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-amber-200/85 whitespace-nowrap">{label}</span>
      <span className="text-amber-400/70 text-[8px]">◆</span>
      <div className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-400/50 to-transparent" />
    </div>
  )
}

type CollectionSkin = {
  id: string
  name: string
  image: string
  locked: boolean
  lockedLabel?: string
  shieldDurationSec: number
}

function PiBobCollectionCarousel({
  classicImage,
  selectedPiBobSkin,
  isPibobSpaceUnlocked,
  isPibobElegantUnlocked,
  onPlaySound,
  onSelectSkin,
}: {
  classicImage: string
  selectedPiBobSkin: PiBobSkinId
  isPibobSpaceUnlocked: boolean
  isPibobElegantUnlocked: boolean
  onPlaySound: () => void
  onSelectSkin: (skin: PiBobSkinId) => void
}) {
  const skins = useMemo<CollectionSkin[]>(
    () => [
      {
        id: "classic",
        name: "PiBob Classic",
        image: classicImage,
        locked: false,
        shieldDurationSec: PIBOB_COLLECTION_SHIELD_PREVIEW_SEC.classic,
      },
      {
        id: "space",
        name: "PiBob Space",
        image: PIBOB_SPACE_IMAGE,
        locked: !isPibobSpaceUnlocked,
        lockedLabel: LOCK_LABEL_PIBOB_SPACE,
        shieldDurationSec: PIBOB_COLLECTION_SHIELD_PREVIEW_SEC.space,
      },
      {
        id: "elegant",
        name: "PiBob Elegant",
        image: PIBOB_ELEGANT_IMAGE,
        locked: !isPibobElegantUnlocked,
        lockedLabel: LOCK_LABEL_PIBOB_ELEGANT,
        shieldDurationSec: PIBOB_COLLECTION_SHIELD_PREVIEW_SEC.elegant,
      },
    ],
    [classicImage, isPibobSpaceUnlocked, isPibobElegantUnlocked]
  )

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: "center",
    containScroll: "keepSnaps",
    dragFree: false,
    duration: 35,
  })
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [swipeHintActive, setSwipeHintActive] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setSwipeHintActive(false), 1500)
    return () => window.clearTimeout(timer)
  }, [])

  const updateCarouselSlides = useCallback(() => {
    if (!emblaApi) return

    const engine = emblaApi.internalEngine()
    const scrollProgress = emblaApi.scrollProgress()
    const slides = emblaApi.slideNodes()
    const tweenFactor = 0.58

    emblaApi.scrollSnapList().forEach((scrollSnap, snapIndex) => {
      let diffToTarget = scrollSnap - scrollProgress
      const slidesInSnap = engine.slideRegistry[snapIndex]

      slidesInSnap.forEach((slideIndex) => {
        const inner = slides[slideIndex]?.querySelector<HTMLElement>("[data-carousel-slide-inner]")
        if (!inner) return
        const tweenValue = Math.min(Math.max(1 - Math.abs(diffToTarget * tweenFactor), 0), 1)
        const scale = 0.85 + tweenValue * 0.15
        const opacity = 0.62 + tweenValue * 0.38
        inner.style.transform = `scale(${scale})`
        inner.style.opacity = `${opacity}`
      })
    })
  }, [emblaApi])

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    setSelectedIndex(emblaApi.selectedScrollSnap())
    updateCarouselSlides()
  }, [emblaApi, updateCarouselSlides])

  useEffect(() => {
    if (!emblaApi) return
    onSelect()
    emblaApi.on("select", onSelect)
    emblaApi.on("scroll", updateCarouselSlides)
    emblaApi.on("reInit", updateCarouselSlides)
    return () => {
      emblaApi.off("select", onSelect)
      emblaApi.off("scroll", updateCarouselSlides)
      emblaApi.off("reInit", updateCarouselSlides)
    }
  }, [emblaApi, onSelect, updateCarouselSlides])

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div ref={emblaRef} className="overflow-hidden touch-pan-y flex-1 min-h-[27.5rem]">
        <div className="flex items-center min-h-[27.5rem] py-5">
          {skins.map((skin, index) => {
            const isCenter = index === selectedIndex
            const isClassic = skin.id === "classic"
            const isSpace = skin.id === "space"
            const skinId: PiBobSkinId = isClassic
              ? "classic"
              : isSpace
                ? "space"
                : "elegant"
            const isSkinSelected = selectedPiBobSkin === skinId
            return (
              <div
                key={skin.id}
                className="flex-[0_0_67%] min-w-0 flex justify-center px-1 py-2"
              >
                <div
                  data-carousel-slide-inner
                  className="flex justify-center w-full origin-center will-change-[transform,opacity]"
                  style={{ transform: "scale(0.85)", opacity: 0.62 }}
                >
                  <div
                    className={
                      isCenter && swipeHintActive ? "animate-pibob-collection-swipe-hint w-full flex justify-center" : "w-full flex justify-center"
                    }
                  >
                  <HeroCollectionCharacterCard
                    character={
                      isClassic ? { id: "pibob", name: skin.name, image: skin.image } : { name: skin.name, image: skin.image }
                    }
                    isSelected={isSkinSelected}
                    isLocked={skin.locked}
                    collectionLocked={skin.locked}
                    lockedLabel={skin.lockedLabel}
                    defaultLockedLabel={LOCK_LABEL_PIMIMI}
                    carousel
                    isCarouselCenter={isCenter}
                    collectionTier={skinId as CollectionFrameTier}
                    premiumStatBadge={
                      <PiBobPremiumStatBadge
                        durationSec={skin.shieldDurationSec}
                        gradientIdPrefix={`pibob-${skin.id}-badge`}
                      />
                    }
                    onClick={() => {
                      if (!isCenter) {
                        emblaApi?.scrollTo(index)
                        return
                      }
                      if (skin.locked) return
                      onPlaySound()
                      onSelectSkin(skinId)
                    }}
                  />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex justify-center gap-1.5 pt-2 pb-1 shrink-0">
        {skins.map((skin, index) => (
          <button
            key={`dot-${skin.id}`}
            type="button"
            aria-label={`Show ${skin.name}`}
            onClick={() => {
              onPlaySound()
              emblaApi?.scrollTo(index)
            }}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index === selectedIndex ? "w-5 bg-amber-300" : "w-1.5 bg-white/35"
            }`}
          />
        ))}
      </div>
    </div>
  )
}

/** PiBob skin picker — visual only, no unlock logic */
function PiBobCollectionModal({
  classicImage,
  selectedPiBobSkin,
  isPibobSpaceUnlocked,
  isPibobElegantUnlocked,
  onClose,
  onPlaySound,
  onSelectSkin,
}: {
  classicImage: string
  selectedPiBobSkin: PiBobSkinId
  isPibobSpaceUnlocked: boolean
  isPibobElegantUnlocked: boolean
  onClose: () => void
  onPlaySound: () => void
  onSelectSkin: (skin: PiBobSkinId) => void
}) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-4 animate-rules-fade-in"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/20 backdrop-blur-[2px]"
        aria-label="Close PiBob Collection"
        onClick={() => {
          onPlaySound()
          onClose()
        }}
      />
      <div
        className="relative w-full max-w-[min(100%,26rem)] max-h-[min(94dvh,42rem)] flex flex-col rounded-2xl border border-white/25 overflow-hidden animate-rules-modal-in backdrop-blur-xl"
        style={{
          background:
            "linear-gradient(180deg, rgba(30,27,75,0.52) 0%, rgba(15,23,42,0.58) 100%)",
          boxShadow:
            "0 0 40px rgba(168,85,247,0.28), 0 0 24px rgba(251,191,36,0.08), inset 0 1px 0 rgba(255,255,255,0.12)",
        }}
        role="dialog"
        aria-labelledby="pibob-collection-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center justify-between px-5 pt-3.5 pb-2.5 border-b border-white/15 shrink-0">
          <h2
            id="pibob-collection-title"
            className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-pink-300 drop-shadow-sm"
          >
            PiBob Collection
          </h2>
          <button
            type="button"
            onClick={() => {
              onPlaySound()
              onClose()
            }}
            className="w-9 h-9 rounded-full bg-purple-950/50 border border-white/25 backdrop-blur-md flex items-center justify-center text-white active:scale-95"
            aria-label="Close"
          >
            <X className="w-[1.05rem] h-[1.05rem]" />
          </button>
        </div>

        <PiBobCollectionCarousel
          classicImage={classicImage}
          selectedPiBobSkin={selectedPiBobSkin}
          isPibobSpaceUnlocked={isPibobSpaceUnlocked}
          isPibobElegantUnlocked={isPibobElegantUnlocked}
          onPlaySound={onPlaySound}
          onSelectSkin={(skin) => {
            onSelectSkin(skin)
            onClose()
          }}
        />
      </div>
    </div>
  )
}

export interface PiAdventuresStartScreenProps {
  selectedCharacter: LoginCharacter
  selectedPiBobSkin: PiBobSkinId
  selectedPiLilySkin: PiLilySkinId
  onSelectCharacter: (char: LoginCharacter) => void
  onSelectPiBobSkin: (skin: PiBobSkinId) => void
  onSelectPiLilySkin: (skin: PiLilySkinId) => void
  soundEnabled: boolean
  onToggleSound: () => void
  playerName: string
  onPlayerNameChange: (name: string) => void
  onPlayClick: () => Promise<void>
  onPlaySound: () => void
  piUser: { uid: string; username: string } | null
  piIsLoading: boolean
  piIsInitializing: boolean
  piError: string | null
  onPiSignIn: () => void
  paymentStatus: PaymentStatus
  paymentError: string | null
  leaderboard: LoginLeaderboardEntry[]
  leaderboardLoading?: boolean
  isPimimiUnlocked?: boolean
  isPibobSpaceUnlocked?: boolean
  isPibobElegantUnlocked?: boolean
  isPililySportUnlocked?: boolean
  isPililyGoldenUnlocked?: boolean
}

export function PiAdventuresStartScreen({
  selectedCharacter,
  selectedPiBobSkin,
  selectedPiLilySkin,
  onSelectCharacter,
  onSelectPiBobSkin,
  onSelectPiLilySkin,
  soundEnabled,
  onToggleSound,
  playerName,
  onPlayerNameChange,
  onPlayClick,
  onPlaySound,
  piUser,
  piIsLoading,
  piIsInitializing,
  piError,
  onPiSignIn,
  paymentStatus,
  paymentError,
  leaderboard,
  leaderboardLoading = false,
  isPimimiUnlocked = false,
  isPibobSpaceUnlocked = false,
  isPibobElegantUnlocked = false,
  isPililySportUnlocked = false,
  isPililyGoldenUnlocked = false,
}: PiAdventuresStartScreenProps) {
  const [showRules, setShowRules] = useState(false)
  const [showPiBobCollection, setShowPiBobCollection] = useState(false)
  const [showPiLilyCollection, setShowPiLilyCollection] = useState(false)
  const pibobClassicImage = PIBOB_SKIN_IMAGES.classic
  const pililyClassicImage = PILILY_SKIN_IMAGES.classic
  const pibobMainCard = useMemo(
    () => ({
      id: "pibob" as const,
      name: "PiBob",
      image: PIBOB_SKIN_IMAGES[selectedPiBobSkin],
    }),
    [selectedPiBobSkin]
  )
  const pililyMainCard = useMemo(
    () => ({
      id:
        selectedPiLilySkin === "sport"
          ? ("pililysport" as const)
          : selectedPiLilySkin === "golden"
            ? ("pililygolden" as const)
            : ("pilily" as const),
      name: "PiLily",
      image: PILILY_SKIN_IMAGES[selectedPiLilySkin],
    }),
    [selectedPiLilySkin]
  )
  const isProcessingPayment = paymentStatus === "processing" || paymentStatus === "approved"
  const isPlayDisabled = isProcessingPayment

  useEffect(() => {
    if (piUser && !playerName) {
      onPlayerNameChange(piUser.username)
    }
  }, [piUser, playerName, onPlayerNameChange])

  const handlePlay = async () => {
    onPlaySound()
    if (!piUser) {
      onPiSignIn()
      return
    }
    await onPlayClick()
  }

  return (
    <div className="relative w-full h-full min-h-0 flex flex-col overflow-hidden">
      <FantasyBackground />

      <div
        className="absolute top-2 right-2 z-30 flex gap-1.5"
        style={{ paddingTop: "max(env(safe-area-inset-top), 4px)" }}
      >
        <button
          type="button"
          onClick={() => {
            onPlaySound()
            setShowRules(true)
          }}
          className="w-8 h-8 rounded-full bg-purple-950/60 backdrop-blur-md border border-purple-400/40 flex items-center justify-center text-white active:scale-95"
          aria-label="Rules"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            onPlaySound()
            onToggleSound()
          }}
          className="w-8 h-8 rounded-full bg-purple-950/60 backdrop-blur-md border border-purple-400/40 flex items-center justify-center text-white active:scale-95"
          aria-label={soundEnabled ? "Mute" : "Unmute"}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
        </button>
      </div>

      {/* Mobile-first column: fits viewport, scrolls only on very short screens */}
      <div
        className="relative z-10 flex-1 min-h-0 flex flex-col w-full max-w-[min(100%,22rem)] mx-auto px-3 gap-1.5 overflow-y-auto overscroll-contain"
        style={{
          paddingTop: "max(calc(env(safe-area-inset-top) + 4px), 8px)",
          paddingBottom: "max(env(safe-area-inset-bottom), 10px)",
        }}
      >
        <HeroLogo />
        <LiveLeaderboard
          entries={leaderboard}
          currentUsername={piUser?.username}
          isLoading={leaderboardLoading}
        />
        <PiStatusBar
          piUser={piUser}
          piIsLoading={piIsLoading}
          piIsInitializing={piIsInitializing}
          onPiSignIn={onPiSignIn}
          onPlaySound={onPlaySound}
        />
        {piError && <p className="text-amber-300/80 text-[10px] text-center shrink-0">{piError}</p>}

        <div className="shrink-0 w-full">
          <SectionDivider label="Choose Your Hero" />
          <div className="flex items-stretch justify-center gap-1 px-0">
            {MAIN_HEROES.map((char) => {
              const isLocked = char.id === "pimimi" && !isPimimiUnlocked
              const isPiBob = char.id === "pibob"
              const isPiLily = char.id === "pilily"
              const displayCharacter = isPiBob ? pibobMainCard : isPiLily ? pililyMainCard : char
              const isSelected = isPiBob
                ? isPiBobHeroSelected(selectedCharacter)
                : isPiLily
                  ? isPiLilyHeroSelected(selectedCharacter)
                  : selectedCharacter === char.id
              return (
                <MainHeroCharacterCard
                  key={char.id}
                  character={displayCharacter}
                  isSelected={isSelected}
                  isLocked={isLocked}
                  collectionLocked={isLocked}
                  lockedLabel={char.id === "pimimi" ? LOCK_LABEL_PIMIMI : undefined}
                  defaultLockedLabel={LOCK_LABEL_PIMIMI}
                  onClick={() => {
                    if (isLocked) return
                    onPlaySound()
                    if (isPiBob) {
                      onSelectPiBobSkin(selectedPiBobSkin)
                      setShowPiBobCollection(true)
                      return
                    }
                    if (isPiLily) {
                      onSelectPiLilySkin(selectedPiLilySkin)
                      setShowPiLilyCollection(true)
                      return
                    }
                    onSelectCharacter(char.id)
                  }}
                />
              )
            })}
          </div>
        </div>

        {/* Bottom CTA — pinned feel, simplified */}
        <div className="shrink-0 w-full mt-auto pt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={handlePlay}
            disabled={isPlayDisabled}
            className={`relative w-full py-3 rounded-xl text-[clamp(13px,3.6vw,15px)] font-black tracking-wide overflow-hidden transition-transform shrink-0 ${
              isPlayDisabled ? "opacity-70 cursor-wait" : "active:scale-[0.98]"
            }`}
            style={{
              background: isPlayDisabled
                ? "linear-gradient(135deg, #64748b, #475569)"
                : "linear-gradient(180deg, #fef9c3 0%, #fde047 40%, #fbbf24 100%)",
              boxShadow: isPlayDisabled
                ? undefined
                : "0 0 24px rgba(251,191,36,0.5), inset 0 1px 0 rgba(255,255,255,0.5)",
              color: "#0f172a",
            }}
          >
            {!isPlayDisabled && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-login-shimmer pointer-events-none" />
            )}
            <span className="relative flex items-center justify-center gap-2">
              {isProcessingPayment && <Loader2 className="w-4 h-4 animate-spin" />}
              {isProcessingPayment ? "PROCESSING…" : "PLAY NOW · 0.10 PI"}
            </span>
          </button>
          {paymentError && <p className="text-red-400 text-[10px] text-center">{paymentError}</p>}
          <p className="flex items-center justify-center gap-1 text-[9px] text-purple-300/55 pb-0.5">
            <Lock className="w-2.5 h-2.5 shrink-0" />
            Secure Pi payment via Pi Network
          </p>
        </div>
      </div>

      {showRules && (
        <RulesOverlay
          onClose={() => {
            onPlaySound()
            setShowRules(false)
          }}
        />
      )}

      {showPiBobCollection && (
        <PiBobCollectionModal
          classicImage={pibobClassicImage}
          selectedPiBobSkin={selectedPiBobSkin}
          isPibobSpaceUnlocked={isPibobSpaceUnlocked}
          isPibobElegantUnlocked={isPibobElegantUnlocked}
          onPlaySound={onPlaySound}
          onClose={() => setShowPiBobCollection(false)}
          onSelectSkin={onSelectPiBobSkin}
        />
      )}

      {showPiLilyCollection && (
        <PiLilyCollectionModal
          classicImage={pililyClassicImage}
          selectedPiLilySkin={selectedPiLilySkin}
          isPililySportUnlocked={isPililySportUnlocked}
          isPililyGoldenUnlocked={isPililyGoldenUnlocked}
          onPlaySound={onPlaySound}
          onClose={() => setShowPiLilyCollection(false)}
          onSelectSkin={onSelectPiLilySkin}
        />
      )}
    </div>
  )
}
