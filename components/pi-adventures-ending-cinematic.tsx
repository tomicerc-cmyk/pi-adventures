"use client"

import { useEffect, useMemo, useState } from "react"

const ENDING_BG = "/ending-cinematic-bg.png"

const ENDING_LINES: { text: string; atMs: number; highlight?: boolean }[] = [
  { text: "CONGRATULATIONS!", atMs: 900, highlight: true },
  { text: "You saved the Pi World!", atMs: 2200 },
  { text: "Thank you for playing Pi Network Adventures!", atMs: 3500 },
  { text: "The darkness has been defeated.", atMs: 4800 },
  { text: "Peace has returned once again.", atMs: 6000 },
  { text: "But a new adventure is waiting…", atMs: 7200 },
  { text: "STAGE THREE… COMING SOON!", atMs: 8800, highlight: true },
]

export const ENDING_CINEMATIC_TOTAL_MS = 13000
export const ENDING_FADE_TO_BLACK_START_MS = 10500
export const ENDING_FADE_TO_BLACK_MS = 2500

interface PiAdventuresEndingCinematicProps {
  onComplete: () => void
}

export function PiAdventuresEndingCinematic({ onComplete }: PiAdventuresEndingCinematicProps) {
  const [activeLine, setActiveLine] = useState(-1)
  const [showCredit, setShowCredit] = useState(false)
  const [blackout, setBlackout] = useState(false)
  const [entered, setEntered] = useState(false)

  const particles = useMemo(
    () =>
      Array.from({ length: 48 }, (_, i) => ({
        id: i,
        left: (i * 17.3) % 100,
        top: (i * 23.7) % 100,
        size: 2 + (i % 4),
        delay: (i % 12) * 0.35,
        duration: 3.5 + (i % 5) * 0.6,
      })),
    []
  )

  const piSymbols = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: 8 + (i * 6.5) % 84,
        top: 12 + (i * 11) % 76,
        delay: i * 0.55,
        scale: 0.7 + (i % 3) * 0.15,
      })),
    []
  )

  const driftingCoins = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        id: i,
        left: 5 + (i * 9.5) % 90,
        delay: i * 1.1,
        duration: 8 + (i % 4),
      })),
    []
  )

  useEffect(() => {
    const enterId = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(enterId)
  }, [])

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []

    ENDING_LINES.forEach((line, index) => {
      timers.push(
        setTimeout(() => setActiveLine(index), line.atMs)
      )
    })

    timers.push(setTimeout(() => setShowCredit(true), 1000))
    timers.push(setTimeout(() => setBlackout(true), ENDING_FADE_TO_BLACK_START_MS))
    timers.push(setTimeout(() => onComplete(), ENDING_CINEMATIC_TOTAL_MS))

    return () => timers.forEach(clearTimeout)
  }, [onComplete])

  const currentLine = activeLine >= 0 ? ENDING_LINES[activeLine] : null

  return (
    <div
      className="fixed inset-0 z-[11000] overflow-hidden touch-none select-none bg-black"
      aria-live="polite"
      aria-label="Victory ending cinematic"
    >
      <div
        className="ending-victory-bg absolute inset-0 transition-opacity duration-[900ms] ease-out"
        style={{ opacity: entered ? 1 : 0 }}
      >
        <div className="ending-victory-bg__frame">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ENDING_BG}
            alt=""
            className="ending-victory-bg__image"
            draggable={false}
          />
        </div>
      </div>

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 70% at 50% 42%, rgba(250,204,21,0.22) 0%, rgba(126,34,206,0.12) 45%, rgba(15,5,30,0.55) 100%)",
          animation: "endingGlowPulse 4s ease-in-out infinite",
        }}
      />

      <div
        className="pointer-events-none absolute inset-0 opacity-50 animate-ending-fog"
        style={{
          background:
            "linear-gradient(180deg, rgba(88,28,135,0.35) 0%, transparent 35%, rgba(49,10,90,0.4) 70%, rgba(15,5,30,0.65) 100%)",
        }}
      />

      {particles.map((p) => (
        <div
          key={`p-${p.id}`}
          className="pointer-events-none absolute rounded-full bg-purple-300/70 animate-ending-particle"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            boxShadow: "0 0 8px rgba(192,132,252,0.9)",
          }}
        />
      ))}

      {piSymbols.map((s) => (
        <span
          key={`pi-${s.id}`}
          className="pointer-events-none absolute font-bold text-purple-200/50 animate-ending-pi-float"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            fontSize: `${1.1 * s.scale}rem`,
            animationDelay: `${s.delay}s`,
            textShadow: "0 0 16px rgba(168,85,247,0.85)",
            fontFamily: "serif",
          }}
        >
          π
        </span>
      ))}

      {driftingCoins.map((c) => (
        <div
          key={`coin-${c.id}`}
          className="pointer-events-none absolute animate-ending-coin-drift"
          style={{
            left: `${c.left}%`,
            bottom: "-8%",
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.duration}s`,
          }}
        >
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-600 text-xs font-bold text-amber-950 shadow-[0_0_14px_rgba(251,191,36,0.7)]"
            style={{ fontFamily: "serif" }}
          >
            π
          </div>
        </div>
      ))}

      {[0, 1, 2, 3].map((i) => (
        <div
          key={`fw-${i}`}
          className="pointer-events-none absolute animate-ending-firework"
          style={{
            left: i % 2 === 0 ? "12%" : "78%",
            top: `${14 + i * 8}%`,
            animationDelay: `${1.2 + i * 1.8}s`,
          }}
        >
          <div className="h-16 w-16 rounded-full bg-purple-400/25 blur-xl" />
          <div className="absolute inset-0 m-auto h-8 w-8 rounded-full bg-amber-300/30 blur-md" />
        </div>
      ))}

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 pb-20 pt-16">
        <div className="relative flex min-h-[5.5rem] max-w-lg flex-col items-center justify-center">
          {currentLine && (
            <p
              key={activeLine}
              className={`text-center font-black tracking-wide animate-ending-line-in ${
                currentLine.highlight
                  ? "text-[clamp(1.35rem,5.5vw,2rem)] text-amber-300"
                  : "text-[clamp(0.95rem,3.8vw,1.25rem)] text-purple-100/95"
              }`}
              style={{
                textShadow: currentLine.highlight
                  ? "0 0 32px rgba(250,204,21,0.95), 0 2px 12px rgba(0,0,0,0.8)"
                  : "0 0 20px rgba(168,85,247,0.65), 0 2px 8px rgba(0,0,0,0.7)",
              }}
            >
              {currentLine.text}
            </p>
          )}
        </div>
      </div>

      <p
        className={`pointer-events-none absolute bottom-8 left-0 right-0 text-center text-sm font-semibold tracking-[0.2em] text-amber-200/90 transition-opacity duration-700 ${
          showCredit ? "opacity-100" : "opacity-0"
        }`}
        style={{ textShadow: "0 0 16px rgba(251,191,36,0.5)" }}
      >
        Created by @toomzy
      </p>

      <div
        className="pointer-events-none absolute inset-0 bg-black transition-opacity ease-in"
        style={{
          opacity: blackout ? 1 : 0,
          transitionDuration: `${ENDING_FADE_TO_BLACK_MS}ms`,
        }}
      />
    </div>
  )
}
