"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import useEmblaCarousel from "embla-carousel-react"
import { X } from "lucide-react"
import {
  HeroCollectionCharacterCard,
  type CollectionFrameTier,
} from "@/components/hero-collection-character-card"
import {
  PiLilyPremiumStatBadge,
  PILILY_COLLECTION_SHIELD_PREVIEW_SEC,
} from "@/components/pi-lily-premium-stat-badge"
import {
  PILILY_SKIN_IMAGES,
  type PiLilySkinId,
} from "@/lib/pilily-skin"

const LOCK_LABEL_PILILY_SPORT = "Collect 300 Coins to Unlock"
const LOCK_LABEL_PILILY_GOLDEN = "Collect 500 Coins to Unlock"

type CollectionSkin = {
  id: PiLilySkinId
  name: string
  image: string
  locked: boolean
  lockedLabel?: string
  shieldDurationSec: number
  frameTier: CollectionFrameTier
}

function skinToFrameTier(skinId: PiLilySkinId): CollectionFrameTier {
  if (skinId === "sport") return "space"
  if (skinId === "golden") return "elegant"
  return "classic"
}

function PiLilyCollectionCarousel({
  classicImage,
  selectedPiLilySkin,
  isPililySportUnlocked,
  isPililyGoldenUnlocked,
  onPlaySound,
  onSelectSkin,
}: {
  classicImage: string
  selectedPiLilySkin: PiLilySkinId
  isPililySportUnlocked: boolean
  isPililyGoldenUnlocked: boolean
  onPlaySound: () => void
  onSelectSkin: (skin: PiLilySkinId) => void
}) {
  const skins = useMemo<CollectionSkin[]>(
    () => [
      {
        id: "classic",
        name: "PiLily Classic",
        image: classicImage,
        locked: false,
        shieldDurationSec: PILILY_COLLECTION_SHIELD_PREVIEW_SEC.classic,
        frameTier: "classic",
      },
      {
        id: "sport",
        name: "PiLily Sport",
        image: PILILY_SKIN_IMAGES.sport,
        locked: !isPililySportUnlocked,
        lockedLabel: LOCK_LABEL_PILILY_SPORT,
        shieldDurationSec: PILILY_COLLECTION_SHIELD_PREVIEW_SEC.sport,
        frameTier: "space",
      },
      {
        id: "golden",
        name: "Golden PiLily",
        image: PILILY_SKIN_IMAGES.golden,
        locked: !isPililyGoldenUnlocked,
        lockedLabel: LOCK_LABEL_PILILY_GOLDEN,
        shieldDurationSec: PILILY_COLLECTION_SHIELD_PREVIEW_SEC.golden,
        frameTier: "elegant",
      },
    ],
    [classicImage, isPililySportUnlocked, isPililyGoldenUnlocked]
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
      const diffToTarget = scrollSnap - scrollProgress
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
            const isSkinSelected = selectedPiLilySkin === skin.id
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
                      isCenter && swipeHintActive
                        ? "animate-pibob-collection-swipe-hint w-full flex justify-center"
                        : "w-full flex justify-center"
                    }
                  >
                    <HeroCollectionCharacterCard
                      character={{
                        id:
                          skin.id === "sport"
                            ? "pililysport"
                            : skin.id === "golden"
                              ? "pililygolden"
                              : "pilily",
                        name: skin.name,
                        image: skin.image,
                      }}
                      isSelected={isSkinSelected}
                      isLocked={skin.locked}
                      collectionLocked={skin.locked}
                      lockedLabel={skin.lockedLabel}
                      carousel
                      isCarouselCenter={isCenter}
                      collectionTier={skin.frameTier}
                      premiumStatBadge={
                        <PiLilyPremiumStatBadge
                          durationSec={skin.shieldDurationSec}
                          gradientIdPrefix={`pilily-${skin.id}-badge`}
                        />
                      }
                      onClick={() => {
                        if (!isCenter) {
                          emblaApi?.scrollTo(index)
                          return
                        }
                        if (skin.locked) return
                        onPlaySound()
                        onSelectSkin(skin.id)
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

export function PiLilyCollectionModal({
  classicImage,
  selectedPiLilySkin,
  isPililySportUnlocked,
  isPililyGoldenUnlocked,
  onClose,
  onPlaySound,
  onSelectSkin,
}: {
  classicImage: string
  selectedPiLilySkin: PiLilySkinId
  isPililySportUnlocked: boolean
  isPililyGoldenUnlocked: boolean
  onClose: () => void
  onPlaySound: () => void
  onSelectSkin: (skin: PiLilySkinId) => void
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
        aria-label="Close PiLily Collection"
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
        aria-labelledby="pilily-collection-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center justify-between px-5 pt-3.5 pb-2.5 border-b border-white/15 shrink-0">
          <h2
            id="pilily-collection-title"
            className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-pink-300 drop-shadow-sm"
          >
            PiLily Collection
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

        <PiLilyCollectionCarousel
          classicImage={classicImage}
          selectedPiLilySkin={selectedPiLilySkin}
          isPililySportUnlocked={isPililySportUnlocked}
          isPililyGoldenUnlocked={isPililyGoldenUnlocked}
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

export { skinToFrameTier }
