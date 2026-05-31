"use client"

import { useEffect, useMemo, useRef, type ReactNode } from "react"
import { ChevronRight, Trophy, X, Zap } from "lucide-react"
import { RulesProjectilePreview } from "@/components/pi-adventure-projectiles"
import { GameplayShieldIcon } from "@/components/pi-adventures-gameplay-shield-icon"

const ENEMY_IMAGES = {
  pidark: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0419-0fxG881jROqblnD2Q10BSDTt3ytSrt.png",
  pibandit: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0422-FBlfI9ZMARr9KMLg7TjImhHsLfFw05.png",
}

/** Ensures rules previews spin/glow on start screen (outside game page styles). */
function RulesProjectileKeyframes() {
  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `
@keyframes stage2CrystalTrail {
  0%, 100% { opacity: 0.65; transform: scaleX(0.85); }
  50% { opacity: 1; transform: scaleX(1.15); }
}
@keyframes stage2CrystalBloom {
  0%, 100% { opacity: 0.75; transform: scale(0.92); }
  50% { opacity: 1; transform: scale(1.08); }
}
@keyframes stage2CrystalSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes redSpikeBombSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes stage2LavaMinePulse {
  0%, 100% { opacity: 0.65; transform: scale(0.94); }
  50% { opacity: 1; transform: scale(1.08); }
}
@keyframes stage2LavaCoreFlicker {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}
@keyframes stage2LavaEmberTrail {
  0% { opacity: 0.85; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.35); }
}
`,
      }}
    />
  )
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
    <div className="flex items-start gap-3 shrink-0">
      <div className="shrink-0 w-9 h-9 flex items-center justify-center">{icon}</div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className={`font-bold text-[11px] uppercase tracking-wide ${accent}`}>{title}</p>
        <div className="text-[11px] text-slate-300/95 leading-relaxed mt-1">{children}</div>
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
    <GameplayShieldIcon
      size="lg"
      glow
      pulseGlow
      gradientIdPrefix="rules-shield"
    />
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

function BonusPackageIcon() {
  return (
    <div className="relative w-9 h-9 flex items-center justify-center">
      <span className="absolute inset-0 rounded-md bg-amber-400/20 blur-sm" aria-hidden />
      <svg
        viewBox="0 0 40 44"
        className="relative w-8 h-9"
        style={{
          filter:
            "drop-shadow(0 2px 3px rgba(120,53,15,0.4)) drop-shadow(0 0 8px rgba(250,204,21,0.45))",
        }}
        aria-hidden
      >
        <defs>
          <linearGradient id="rules-gift-top" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="100%" stopColor="#fde047" />
          </linearGradient>
          <linearGradient id="rules-gift-front" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="55%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
          <linearGradient id="rules-gift-side" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
          <linearGradient id="rules-gift-ribbon" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fca5a5" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
        </defs>
        <polygon points="6,20 28,20 32,14 10,14" fill="url(#rules-gift-top)" stroke="#ca8a04" strokeWidth="0.5" />
        <polygon points="28,20 32,14 32,36 28,42" fill="url(#rules-gift-side)" stroke="#92400e" strokeWidth="0.5" />
        <rect x="6" y="20" width="22" height="22" rx="1.5" fill="url(#rules-gift-front)" stroke="#ca8a04" strokeWidth="0.6" />
        <rect x="16.5" y="20" width="3" height="22" fill="url(#rules-gift-ribbon)" />
        <rect x="6" y="29.5" width="22" height="3" fill="url(#rules-gift-ribbon)" />
        <text x="17" y="37.5" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#78350f" fontFamily="serif">
          π
        </text>
        <ellipse cx="13" cy="11.5" rx="4" ry="3.2" fill="#ef4444" stroke="#991b1b" strokeWidth="0.4" />
        <ellipse cx="23" cy="11.5" rx="4" ry="3.2" fill="#ef4444" stroke="#991b1b" strokeWidth="0.4" />
        <circle cx="18" cy="12.5" r="2.2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.35" />
        <rect x="17.2" y="12" width="1.6" height="7" fill="#b91c1c" rx="0.4" />
      </svg>
    </div>
  )
}

function ProjectileChip({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 shrink-0">
      <div
        className="w-11 h-11 rounded-lg border border-white/12 bg-slate-950/70 flex items-center justify-center overflow-visible"
        style={{
          boxShadow:
            "inset 0 0 12px rgba(0,0,0,0.5), 0 0 10px rgba(168,85,247,0.15), 0 2px 6px rgba(0,0,0,0.35)",
        }}
      >
        {children}
      </div>
      <span className="text-[8px] font-semibold uppercase tracking-wider text-slate-500">{label}</span>
    </div>
  )
}

function EnemyProjectileStages({
  projectileType,
}: {
  projectileType: "green_orb" | "red_spike"
}) {
  return (
    <>
      <ProjectileChip label="Stage 1">
        <RulesProjectilePreview stage={1} projectileType={projectileType} />
      </ProjectileChip>
      <ChevronRight className="w-3.5 h-3.5 text-purple-400/70 shrink-0 mt-[-10px]" aria-hidden />
      <ProjectileChip label="Stage 2">
        <RulesProjectilePreview stage={2} projectileType={projectileType} />
      </ProjectileChip>
    </>
  )
}

function EnemyRuleRow({
  portrait,
  title,
  accent,
  projectileType,
}: {
  portrait: string
  title: string
  accent: string
  projectileType: "green_orb" | "red_spike"
}) {
  return (
    <div className="flex items-center gap-3 shrink-0 py-0.5">
      <img src={portrait} alt="" className="w-9 h-9 object-contain shrink-0 drop-shadow-lg" />
      <div className="flex-1 min-w-0">
        <p className={`font-bold text-[11px] uppercase tracking-wide ${accent}`}>{title}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <EnemyProjectileStages projectileType={projectileType} />
        </div>
      </div>
    </div>
  )
}

function HighlightCard({
  icon,
  title,
  accentClass,
  children,
  borderClass,
  background,
  glowShadow,
}: {
  icon: ReactNode
  title: string
  accentClass: string
  children: ReactNode
  borderClass: string
  background: string
  glowShadow: string
}) {
  return (
    <div
      className={`relative rounded-xl border px-3.5 py-3 overflow-hidden shrink-0 ${borderClass}`}
      style={{
        background,
        boxShadow: glowShadow,
      }}
    >
      <div className="absolute inset-0 bg-white/[0.03] animate-pulse pointer-events-none" />
      <div className="relative flex items-start gap-2.5">
        {icon}
        <div>
          <p className={`font-black text-[11px] uppercase tracking-wider ${accentClass}`}>{title}</p>
          <div className="text-[11px] text-amber-100/90 leading-relaxed mt-1.5">{children}</div>
        </div>
      </div>
    </div>
  )
}

export function RulesOverlay({ onClose }: { onClose: () => void }) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = 0
    requestAnimationFrame(() => {
      el.scrollTop = 0
    })
  }, [])

  return (
    <div
      className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 animate-rules-fade-in"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
    >
      <RulesProjectileKeyframes />
      <button
        type="button"
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        aria-label="Close rules"
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-sm max-h-[min(88dvh,580px)] flex flex-col rounded-2xl border border-purple-400/45 overflow-hidden animate-rules-modal-in"
        style={{
          background: "linear-gradient(180deg, rgba(30,27,75,0.97) 0%, rgba(15,23,42,0.99) 100%)",
          boxShadow: "0 0 50px rgba(168,85,247,0.45), 0 0 80px rgba(251,191,36,0.12)",
        }}
        role="dialog"
        aria-labelledby="rules-title"
      >
        <div className="absolute inset-0 rounded-2xl animate-rules-border-shimmer pointer-events-none" />
        <ModalParticles />

        <div className="relative shrink-0 flex items-center justify-between px-4 pt-4 pb-3 border-b border-purple-500/25">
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

        <div
          ref={scrollRef}
          className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3.5"
        >
          <RuleRow icon={<PiCoinIcon />} title="Pi Coins" accent="text-yellow-300">
            Collect falling Pi coins to increase your score.
          </RuleRow>

          <RuleRow icon={<GlowingHeartIcon />} title="Hearts" accent="text-red-300">
            <p>
              Hearts restore <span className="text-red-200 font-semibold">1 life</span>.
            </p>
            <p className="text-slate-400 mt-1">Maximum lives = 5.</p>
          </RuleRow>

          <RuleRow icon={<GlowingShieldIcon />} title="Shield" accent="text-cyan-300">
            <p>
              Shield protects you from <span className="text-cyan-200 font-semibold">one enemy attack</span>.
            </p>
            <p className="text-slate-400 mt-1">Shield disappears after absorbing damage.</p>
          </RuleRow>

          <RuleRow icon={<BonusPackageIcon />} title="Bonus Package" accent="text-amber-300">
            <p>
              Collect mystery reward packages to gain{" "}
              <span className="text-amber-200 font-semibold">+5 or +10 Pi coins</span>.
            </p>
            <p className="text-slate-400 mt-1">Reward boxes can contain either amount during gameplay.</p>
          </RuleRow>

          <EnemyRuleRow
            portrait={ENEMY_IMAGES.pidark}
            title="PiDark"
            accent="text-purple-300"
            projectileType="green_orb"
          />

          <EnemyRuleRow
            portrait={ENEMY_IMAGES.pibandit}
            title="PiBandit"
            accent="text-orange-300"
            projectileType="red_spike"
          />

          <HighlightCard
            icon={<Zap className="w-5 h-5 text-purple-300 shrink-0 animate-pulse" />}
            title="Stage 2 Goal"
            accentClass="text-purple-200"
            borderClass="border-purple-500/45"
            background="linear-gradient(135deg, rgba(49,46,129,0.55) 0%, rgba(88,28,135,0.45) 100%)"
            glowShadow="0 0 22px rgba(168,85,247,0.28), inset 0 0 24px rgba(139,92,246,0.08)"
          >
            Collect <span className="text-amber-200 font-bold">300 Pi coins</span> to unlock Stage 2 and enter the
            mystical Pi dimension!
          </HighlightCard>

          <HighlightCard
            icon={<Trophy className="w-5 h-5 text-amber-300 shrink-0" />}
            title="Victory Goal"
            accentClass="text-amber-200"
            borderClass="border-amber-400/50"
            background="linear-gradient(135deg, rgba(69,26,3,0.5) 0%, rgba(120,53,15,0.38) 100%)"
            glowShadow="0 0 24px rgba(251,191,36,0.22), inset 0 0 20px rgba(245,158,11,0.1)"
          >
            Collect <span className="text-amber-100 font-bold">500 Pi coins</span> to finish the game and trigger the
            victory ending!
          </HighlightCard>

          <p className="text-[10px] text-center text-slate-500/90 pb-0.5 shrink-0 leading-relaxed">
            Projectiles bounce off walls! Missed coins won&apos;t hurt you.
          </p>
        </div>
      </div>
    </div>
  )
}
