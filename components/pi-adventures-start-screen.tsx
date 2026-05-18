"use client"

import { useState, useEffect, useMemo } from "react"
import { Volume2, VolumeX, HelpCircle, LogIn, User, Loader2, Trophy, Lock } from "lucide-react"
import { ENTRY_FEE_LABEL, type PaymentStatus } from "@/hooks/use-pi-auth"
import { RulesOverlay } from "@/components/pi-adventures-rules-overlay"

export type LoginCharacter = "pibob" | "pilily" | "pimimi"

export interface LoginLeaderboardEntry {
  id?: string
  name: string
  score: number
  date: string
  pi_username?: string
  best_time?: number
}

const CHARACTERS: { id: LoginCharacter; name: string; image: string }[] = [
  {
    id: "pibob",
    name: "PiBob",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0420-Gupzu2QXRrbqrWRQYkYvRLgBaS3uws.png",
  },
  {
    id: "pilily",
    name: "PiLily",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0421-uX2exehZZ679SteJCWOVtseaQLNaSB.png",
  },
  {
    id: "pimimi",
    name: "PiMimi",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0424-pfHOz2cIwDvfqCW7rliylr3wzZ7B5p.png",
  },
]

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
      <p className="mt-2 text-center text-[clamp(10px,2.8vw,11px)] text-white/90 max-w-[92%] leading-snug font-medium drop-shadow-md">
        Collect Pi coins. Avoid enemies. Become the legend.
      </p>
    </header>
  )
}

function ChallengeBanner() {
  return (
    <div className="w-full shrink-0 px-0.5">
      <div
        className="relative rounded-lg border border-amber-400/30 px-2 py-1 text-center overflow-hidden backdrop-blur-[2px]"
        style={{
          background: "linear-gradient(90deg, rgba(30,27,75,0.5) 0%, rgba(88,28,135,0.35) 50%, rgba(30,27,75,0.5) 100%)",
        }}
      >
        <p className="text-[clamp(8px,2.2vw,9px)] font-bold leading-tight text-amber-100/95 tracking-wide">
          <span className="text-amber-400/80">✦</span> CHALLENGE: BECOME THE ULTIMATE TOP SCORER!{" "}
          <span className="text-amber-400/80">✦</span>
        </p>
      </div>
    </div>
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
  const medalIcons = ["🥇", "🥈", "🥉"]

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
            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-100/90">Live Leaderboard</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-login-live-blink" />
            <span className="text-[8px] font-bold text-green-400 uppercase">Live</span>
            <span className="text-[7px] text-white/40 ml-0.5 hidden min-[340px]:inline">· 5s</span>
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
          <div className="p-1 space-y-0.5 max-h-[72px] overflow-y-auto overscroll-contain">
            {entries.slice(0, 4).map((entry, idx) => {
              const displayName = entry.pi_username || entry.name
              const isYou = currentUsername && entry.pi_username === currentUsername
              return (
                <div
                  key={entry.id ?? `${displayName}-${idx}`}
                  className={`flex items-center justify-between px-2 py-1 rounded-md ${
                    isYou ? "bg-yellow-500/15 border border-yellow-400/30" : "bg-slate-900/30"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span className="text-[10px] w-4 shrink-0 text-center">
                      {idx < 3 ? medalIcons[idx] : idx + 1}
                    </span>
                    <span className={`text-[10px] truncate ${isYou ? "text-yellow-300" : "text-white/85"}`}>
                      {displayName}
                    </span>
                  </div>
                  <span className={`text-[10px] font-bold tabular-nums shrink-0 ml-1 ${idx === 0 ? "text-yellow-400" : "text-white/90"}`}>
                    {entry.score}
                  </span>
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

/** Original PiBob / PiLily / PiMimi artwork — layout & glow only */
function CharacterCard({
  character,
  isSelected,
  onClick,
}: {
  character: (typeof CHARACTERS)[0]
  isSelected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-col items-center flex-1 min-w-0 max-w-[5.5rem] transition-all duration-300 ${
        isSelected ? "scale-[1.04] z-10" : "scale-95 opacity-75"
      }`}
    >
      {isSelected && (
        <div
          className="absolute -inset-1 rounded-xl border-2 border-amber-400/70 animate-pulse pointer-events-none"
          style={{ boxShadow: "0 0 20px rgba(251,191,36,0.65), 0 0 32px rgba(245,158,11,0.35)" }}
        />
      )}
      <div
        className={`relative w-full aspect-square rounded-xl flex items-center justify-center p-1 ${
          isSelected ? "bg-purple-900/40" : "bg-slate-900/35"
        } backdrop-blur-[2px]`}
      >
        <img
          src={character.image}
          alt={character.name}
          className={`w-full h-full object-contain drop-shadow-lg ${isSelected ? "animate-login-hero-bob" : ""}`}
          draggable={false}
        />
      </div>
      <span className={`mt-1 text-[10px] font-bold truncate w-full text-center ${isSelected ? "text-amber-300" : "text-white/55"}`}>
        {character.name}
      </span>
    </button>
  )
}

function GlowingPiCoin() {
  return (
    <div
      className="relative flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full font-bold text-amber-950 text-lg animate-login-pi-glow"
      style={{
        fontFamily: "serif",
        background: "linear-gradient(145deg, #fef08a, #fde047, #f59e0b)",
        boxShadow: "0 0 16px rgba(251,191,36,0.85), 0 0 28px rgba(245,158,11,0.45)",
      }}
    >
      π
    </div>
  )
}

function ArcadeEntryRow({ isProcessing }: { isProcessing: boolean }) {
  return (
    <div
      className={`relative flex items-center gap-2.5 px-3 py-2 rounded-xl border-2 w-full shrink-0 overflow-hidden backdrop-blur-sm ${
        isProcessing ? "border-slate-500/35 opacity-75" : "border-amber-400/50"
      }`}
      style={{
        background: "linear-gradient(135deg, rgba(30,27,75,0.55) 0%, rgba(69,26,3,0.3) 100%)",
        boxShadow: isProcessing ? undefined : "0 0 20px rgba(251,191,36,0.2)",
      }}
    >
      {!isProcessing && (
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/8 to-transparent animate-login-shimmer pointer-events-none" />
      )}
      <GlowingPiCoin />
      <div className="relative flex flex-col min-w-0">
        <span className="text-[8px] font-bold uppercase tracking-widest text-amber-200/65 leading-none">Entry Fee</span>
        <span
          className="text-[clamp(13px,3.5vw,15px)] font-black leading-tight text-transparent bg-clip-text"
          style={{
            backgroundImage: "linear-gradient(90deg, #fef08a, #fde047, #fbbf24)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {ENTRY_FEE_LABEL}
        </span>
      </div>
    </div>
  )
}

export interface PiAdventuresStartScreenProps {
  selectedCharacter: LoginCharacter
  onSelectCharacter: (char: LoginCharacter) => void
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
}

export function PiAdventuresStartScreen({
  selectedCharacter,
  onSelectCharacter,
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
}: PiAdventuresStartScreenProps) {
  const [showRules, setShowRules] = useState(false)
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
        className="relative z-10 flex-1 min-h-0 flex flex-col w-full max-w-[min(100%,20rem)] mx-auto px-3 gap-1.5 overflow-y-auto overscroll-contain"
        style={{
          paddingTop: "max(calc(env(safe-area-inset-top) + 4px), 8px)",
          paddingBottom: "max(env(safe-area-inset-bottom), 10px)",
        }}
      >
        <HeroLogo />
        <ChallengeBanner />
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
          <div className="flex items-stretch justify-center gap-1.5 px-0.5">
            {CHARACTERS.map((char) => (
              <CharacterCard
                key={char.id}
                character={char}
                isSelected={selectedCharacter === char.id}
                onClick={() => {
                  onPlaySound()
                  onSelectCharacter(char.id)
                }}
              />
            ))}
          </div>
        </div>

        {/* Bottom CTA — pinned feel, simplified */}
        <div className="shrink-0 w-full mt-auto pt-1 flex flex-col gap-2">
          <ArcadeEntryRow isProcessing={isProcessingPayment} />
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
              {isProcessingPayment ? "PROCESSING…" : "PLAY NOW WITH PI"}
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
    </div>
  )
}
