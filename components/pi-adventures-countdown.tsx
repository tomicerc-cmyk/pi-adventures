"use client"

interface PiAdventuresCountdownProps {
  value: number
  heroImage: string
}

export function PiAdventuresCountdown({ value, heroImage }: PiAdventuresCountdownProps) {
  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden pointer-events-none"
      aria-live="polite"
      aria-label={value > 0 ? `Get ready, ${value}` : "Go"}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-950" />
      <div
        className="absolute inset-0 opacity-70 animate-countdown-rays"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 50% 38%, rgba(168,85,247,0.45) 0%, rgba(88,28,135,0.2) 45%, transparent 72%)",
        }}
      />
      <div
        className="absolute top-[18%] left-1/2 -translate-x-1/2 w-[120%] h-[50%] opacity-50 animate-countdown-rays"
        style={{
          animationDelay: "1.5s",
          background:
            "radial-gradient(ellipse 50% 80% at 50% 0%, rgba(244,114,182,0.22) 0%, transparent 65%)",
        }}
      />

      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <div
          key={i}
          className="absolute w-1 h-1 rounded-full bg-amber-200/40 animate-countdown-sparkle"
          style={{
            left: `${12 + (i * 11) % 76}%`,
            top: `${18 + (i * 13) % 64}%`,
            animationDelay: `${i * 0.35}s`,
          }}
        />
      ))}

      <p
        className="relative z-10 text-[clamp(1.1rem,4.5vw,1.35rem)] font-black tracking-[0.2em] uppercase text-amber-100/95 mb-6 animate-countdown-ready"
        style={{
          textShadow: "0 0 24px rgba(251,191,36,0.55), 0 2px 8px rgba(0,0,0,0.5)",
        }}
      >
        Get Ready!
      </p>

      <div className="relative z-10 flex items-center justify-center mb-8">
        <div
          className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full animate-countdown-hero-glow"
          style={{
            background:
              "radial-gradient(circle, rgba(168,85,247,0.55) 0%, rgba(126,34,206,0.25) 45%, transparent 70%)",
          }}
        />
        <div
          className="absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 border-purple-300/40 animate-countdown-ring"
          style={{ boxShadow: "0 0 40px rgba(168,85,247,0.5), inset 0 0 24px rgba(168,85,247,0.15)" }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={heroImage}
          alt=""
          className="relative w-32 h-32 sm:w-40 sm:h-40 object-contain drop-shadow-[0_8px_32px_rgba(168,85,247,0.65)] animate-countdown-hero-bob"
        />
      </div>

      <div
        key={value}
        className="relative z-10 flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-amber-300/50 bg-purple-950/50 backdrop-blur-sm animate-countdown-number-pop"
        style={{
          boxShadow:
            "0 0 48px rgba(168,85,247,0.55), 0 0 80px rgba(251,191,36,0.25), inset 0 0 20px rgba(168,85,247,0.2)",
        }}
      >
        <span
          className="text-[clamp(3.5rem,14vw,4.5rem)] font-black tabular-nums leading-none text-transparent bg-clip-text"
          style={{
            backgroundImage: "linear-gradient(180deg, #fef9c3 0%, #fde047 45%, #f59e0b 100%)",
            filter: "drop-shadow(0 0 20px rgba(251,191,36,0.85))",
          }}
        >
          {value}
        </span>
      </div>
    </div>
  )
}
