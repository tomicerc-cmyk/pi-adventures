"use client"

import { useEffect, useMemo, type ReactNode } from "react"
import { X, Zap } from "lucide-react"

const ENEMY_IMAGES = {
  pidark: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0419-0fxG881jROqblnD2Q10BSDTt3ytSrt.png",
  pibandit: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0422-FBlfI9ZMARr9KMLg7TjImhHsLfFw05.png",
}

function ModalParticles() {
  const particles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: (i * 17 + 5) % 100,
        top: (i * 23 + 10) % 100,
        delay: i * 0.35,
        size: 2 + (i % 2),
      })),
    []
  )
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none rounded-2xl">
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute rounded-full bg-amber-300/40 animate-rules-particle"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
            boxShadow: "0 0 6px rgba(251,191,36,0.6)",
          }}
        />
      ))}
    </div>
  )
}

function RuleRow({
  icon,
  title,
  children,
  accent,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  accent: string
}) {
  return (
    <div className="flex items-start gap-2.5 shrink-0">
      <div className="shrink-0 w-9 h-9 flex items-center justify-center">{icon}</div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className={`font-bold text-[11px] uppercase tracking-wide ${accent}`}>{title}</p>
        <div className="text-[11px] text-slate-300/95 leading-snug mt-0.5">{children}</div>
      </div>
    </div>
  )
}

function GlowingHeartIcon() {
  return (
    <div className="relative w-9 h-9 flex items-center justify-center">
      <span
        className="absolute inset-0 rounded-full bg-red-500/30 animate-rules-heart-pulse blur-md"
        aria-hidden
      />
      <span className="relative text-xl animate-rules-heart-pulse drop-shadow-[0_0_8px_rgba(248,113,113,0.9)]">
        ❤️
      </span>
    </div>
  )
}

function GlowingShieldIcon() {
  return (
    <div className="relative w-9 h-9 flex items-center justify-center">
      <span
        className="absolute inset-0 rounded-full bg-cyan-400/25 animate-rules-shield-glow blur-md"
        aria-hidden
      />
      <div
        className="relative w-7 h-7 rounded-full border-2 border-cyan-300/80 flex items-center justify-center animate-rules-shield-glow"
        style={{
          background: "radial-gradient(circle, rgba(34,211,238,0.35) 0%, rgba(59,130,246,0.15) 70%, transparent 100%)",
          boxShadow: "0 0 12px rgba(34,211,238,0.7), inset 0 0 8px rgba(147,197,253,0.3)",
        }}
      >
        <span className="text-sm">🛡️</span>
      </div>
    </div>
  )
}

function PiCoinIcon() {
  return (
    <div
      className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-amber-950 text-sm animate-login-pi-glow"
      style={{
        fontFamily: "serif",
        background: "linear-gradient(145deg, #fef08a, #fde047, #f59e0b)",
        boxShadow: "0 0 14px rgba(251,191,36,0.8)",
      }}
    >
      π
    </div>
  )
}

export function RulesOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return (
    <div
      className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 animate-rules-fade-in"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        aria-label="Close rules"
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-sm max-h-[min(88dvh,560px)] flex flex-col rounded-2xl border border-purple-400/45 overflow-hidden animate-rules-modal-in"
        style={{
          background: "linear-gradient(180deg, rgba(30,27,75,0.97) 0%, rgba(15,23,42,0.99) 100%)",
          boxShadow: "0 0 50px rgba(168,85,247,0.45), 0 0 80px rgba(251,191,36,0.12)",
        }}
        role="dialog"
        aria-labelledby="rules-title"
      >
        <div className="absolute inset-0 rounded-2xl animate-rules-border-shimmer pointer-events-none" />
        <ModalParticles />

        <div className="relative shrink-0 flex items-center justify-between px-4 pt-4 pb-2 border-b border-purple-500/25">
          <h2
            id="rules-title"
            className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-pink-300"
          >
            Game Rules
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-purple-900/80 border border-purple-400/50 flex items-center justify-center text-white active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
          <RuleRow icon={<PiCoinIcon />} title="Pi Coins" accent="text-yellow-300">
            Collect falling Pi coins to increase your score.
          </RuleRow>

          <RuleRow icon={<GlowingHeartIcon />} title="Hearts" accent="text-red-300">
            <p>Hearts restore <span className="text-red-200 font-semibold">1 life</span>.</p>
            <p className="text-slate-400 mt-0.5">Maximum lives = 3.</p>
          </RuleRow>

          <RuleRow icon={<GlowingShieldIcon />} title="Shield" accent="text-cyan-300">
            <p>Shield protects you from <span className="text-cyan-200 font-semibold">one enemy attack</span>.</p>
            <p className="text-slate-400 mt-0.5">Shield disappears after absorbing damage.</p>
          </RuleRow>

          <RuleRow
            icon={<img src={ENEMY_IMAGES.pidark} alt="" className="w-9 h-9 object-contain drop-shadow-lg" />}
            title="PiDark"
            accent="text-purple-300"
          >
            Throws dangerous <span className="text-green-400 font-semibold">glowing green energy orbs</span>.
          </RuleRow>

          <RuleRow
            icon={<img src={ENEMY_IMAGES.pibandit} alt="" className="w-9 h-9 object-contain drop-shadow-lg" />}
            title="PiBandit"
            accent="text-orange-300"
          >
            Throws fast <span className="text-red-400 font-semibold">red spiked bombs</span>.
          </RuleRow>

          <div
            className="relative rounded-xl border border-amber-500/40 px-3 py-2.5 overflow-hidden shrink-0"
            style={{
              background: "linear-gradient(135deg, rgba(127,29,29,0.35) 0%, rgba(88,28,135,0.4) 100%)",
              boxShadow: "0 0 20px rgba(251,191,36,0.15)",
            }}
          >
            <div className="absolute inset-0 bg-amber-400/5 animate-pulse pointer-events-none" />
            <div className="relative flex items-start gap-2">
              <Zap className="w-5 h-5 text-amber-400 shrink-0 animate-pulse" />
              <div>
                <p className="font-black text-[11px] uppercase tracking-wider text-amber-300">Game Difficulty</p>
                <p className="text-[11px] text-amber-100/90 leading-snug mt-1">
                  Every <span className="text-amber-200 font-bold">25 Pi coins</span>, enemies attack faster and
                  projectiles speed up — one shot at a time, stay sharp!
                </p>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-center text-slate-500/90 pb-1 shrink-0">
            Projectiles bounce off walls. Missed coins won&apos;t hurt you.
          </p>
        </div>
      </div>
    </div>
  )
}
