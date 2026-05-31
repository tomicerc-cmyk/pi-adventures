/** In-game projectile visuals — shared by gameplay and rules UI */

export interface Projectile {
  id: number
  type: "green_orb" | "red_spike"
  x: number
  y: number
  speedX: number
  speedY: number
}

/** Gameplay visibility boost — original art scaled up, center-anchored at projectile x/y */
const STAGE2_LAVA_GAMEPLAY_SCALE = 1.1
const STAGE2_CRYSTAL_GAMEPLAY_SCALE = 1.32

export function Stage2BlueCrystalShard({
  projectile,
  visualScale = 1,
  positionAnchored = false,
}: {
  projectile: Projectile
  visualScale?: number
  /** Parent wrapper owns world x/y (Stage 2 impure motion) */
  positionAnchored?: boolean
}) {
  const travelAngle =
    Math.atan2(projectile.speedY, projectile.speedX) * (180 / Math.PI)
  const trailAngle = travelAngle + 180
  const spinOffset = projectile.id % 360
  const baseSize = 30
  const half = baseSize / 2

  return (
    <div
      className="absolute z-20 pointer-events-none"
      style={{
        left: positionAnchored ? 0 : `calc(${projectile.x}% - ${half}px)`,
        top: positionAnchored ? 0 : `${projectile.y}%`,
        width: baseSize,
        height: baseSize,
        transform: visualScale !== 1 ? `scale(${visualScale})` : undefined,
        transformOrigin: "center center",
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2"
          style={{
            width: 22 + i * 6,
            height: 4 - i * 0.5,
            transform: `translate(-50%, -50%) rotate(${trailAngle + (i - 1) * 4}deg) translateX(-${10 + i * 5}px)`,
            transformOrigin: "center center",
            opacity: 0.85 - i * 0.2,
          }}
        >
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent 0%, rgba(34,211,238,${0.35 - i * 0.08}) 30%, rgba(56,189,248,${0.85 - i * 0.15}) 70%, rgba(186,230,253,${0.95 - i * 0.1}) 100%)`,
              filter: `blur(${1 + i}px)`,
              animation: `stage2CrystalTrail ${0.35 + i * 0.08}s linear infinite`,
            }}
          />
        </div>
      ))}

      <div
        className="absolute -inset-3"
        style={{
          background:
            "radial-gradient(circle, rgba(34,211,238,0.8) 0%, rgba(14,165,233,0.45) 35%, rgba(2,132,199,0.15) 55%, transparent 70%)",
          filter: "blur(5px)",
          animation: "stage2CrystalBloom 0.55s ease-in-out infinite",
        }}
      />

      <div
        className="absolute inset-0"
        style={{
          animation: "stage2CrystalSpin 0.28s linear infinite",
          transform: `rotate(${spinOffset}deg)`,
        }}
      >
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            width: 18,
            height: 18,
            transform: "translate(-50%, -50%) rotate(45deg)",
            background:
              "linear-gradient(135deg, rgba(186,230,253,0.95) 0%, rgba(56,189,248,0.95) 35%, rgba(14,165,233,1) 65%, rgba(3,105,161,1) 100%)",
            clipPath: "polygon(50% 0%, 92% 50%, 50% 100%, 8% 50%)",
            boxShadow:
              "0 0 12px rgba(34,211,238,1), 0 0 24px rgba(14,165,233,0.85), 0 0 36px rgba(2,132,199,0.45)",
          }}
        />
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            width: 10,
            height: 10,
            transform: "translate(-50%, -50%) rotate(45deg)",
            background:
              "linear-gradient(135deg, rgba(255,255,255,1) 0%, rgba(224,242,254,0.95) 40%, rgba(125,211,252,0.9) 100%)",
            clipPath: "polygon(50% 0%, 92% 50%, 50% 100%, 8% 50%)",
            boxShadow:
              "0 0 10px rgba(255,255,255,0.95), 0 0 18px rgba(34,211,238,0.9)",
          }}
        />
        <div
          className="absolute left-1/2 top-[8%] w-[2px] h-[6px] -translate-x-1/2 rounded-full"
          style={{
            background:
              "linear-gradient(to bottom, rgba(255,255,255,1), rgba(34,211,238,0))",
            boxShadow: "0 0 6px rgba(34,211,238,1)",
          }}
        />
      </div>
    </div>
  )
}

/** Readability test tunables — visual/spin only; hitbox and gameplay unchanged. */
const SHURIKEN_SPIN_RATE_MULTIPLIER = 1.05
const STAGE2_CRIMSON_SHURIKEN_TEST_VISUAL_SCALE = 1.03
const STAGE1_GREEN_SPIN_RATE_MULTIPLIER = 1.06 * 1.1 * 1.1 * 1.15 * 1.15
const STAGE1_RED_SPIN_RATE_MULTIPLIER = 1.03 * 1.07 * 1.1 * 1.05 * 1.1

const STAGE1_PLASMA_BLADE_SPIN_S =
  0.5 / SHURIKEN_SPIN_RATE_MULTIPLIER / STAGE1_GREEN_SPIN_RATE_MULTIPLIER
const STAGE1_PLASMA_BLADE_VISUAL_SCALE = 1.04
const STAGE1_PLASMA_BLADE_ANGLES = [0, 120, 240]

/** PiDark Stage 1 — Concept D: 3-blade plasma weapon (24px anchor, gameplay unchanged). */
export function Stage1PlasmaBlade({ projectile }: { projectile: Projectile }) {
  const spinPhaseSec = ((projectile.id % 1000) / 1000) * STAGE1_PLASMA_BLADE_SPIN_S
  const travelAngle =
    Math.atan2(projectile.speedY, projectile.speedX) * (180 / Math.PI)
  const trailAngle = travelAngle + 180
  const seed = projectile.id % 7
  const glowId = `plasma-glow-${projectile.id % 977}`

  return (
    <div
      className="absolute w-6 h-6 z-20"
      style={{
        left: `calc(${projectile.x}% - 12px)`,
        top: `${projectile.y}%`,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          transform: `scale(${STAGE1_PLASMA_BLADE_VISUAL_SCALE})`,
          transformOrigin: "center center",
        }}
      >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2"
          style={{
            width: 2 + (2 - i) * 2,
            height: 1.5,
            borderRadius: 9999,
            transform: `translate(-50%, -50%) rotate(${trailAngle + (i - 1) * 8}deg) translateY(-${8 + i * 3}px)`,
            background: `linear-gradient(90deg, transparent, ${i === 0 ? "#d9f99d" : i === 1 ? "#4ade80" : "#22c55e"}, transparent)`,
            boxShadow: "0 0 8px rgba(74,222,128,1), 0 0 14px rgba(34,197,94,0.8)",
            opacity: 0.9 - i * 0.22,
            animation: `stage1PlasmaArcTrail ${0.42 + i * 0.08 + seed * 0.03}s ease-out infinite`,
            animationDelay: `${i * 0.05}s`,
          }}
        />
      ))}

      <div
        className="absolute -inset-4 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(74,222,128,0.98) 0%, rgba(52,211,153,0.6) 30%, rgba(34,197,94,0.25) 50%, transparent 72%)",
          filter: "blur(10px)",
          animation: `stage1PlasmaBladePulse ${0.78 + seed * 0.04}s ease-in-out infinite`,
        }}
      />
      <div
        className="absolute -inset-1.5 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(224,255,235,0.85) 0%, rgba(74,222,128,0.55) 38%, transparent 68%)",
          filter: "blur(5px)",
          animation: `stage1PlasmaBladePulse ${0.98 + seed * 0.03}s ease-in-out infinite reverse`,
        }}
      />

      <div
        className="relative w-6 h-6"
        style={{ transform: `rotate(${(projectile.id * 53) % 360}deg)` }}
      >
        <div
          className="relative w-6 h-6"
          style={{
            animation: `stage1PlasmaBladeSpin ${STAGE1_PLASMA_BLADE_SPIN_S}s linear infinite`,
            animationDelay: `-${spinPhaseSec}s`,
            willChange: "transform",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
            style={{
              filter: `url(#${glowId}) drop-shadow(0 0 7px rgba(74,222,128,1)) drop-shadow(0 0 12px rgba(110,231,183,0.9))`,
            }}
          >
            <defs>
              <linearGradient
                id={`plasma-blade-${projectile.id}`}
                x1="50%"
                y1="0%"
                x2="50%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#f0fdf4" />
                <stop offset="18%" stopColor="#bbf7d0" />
                <stop offset="45%" stopColor="#4ade80" />
                <stop offset="78%" stopColor="#16a34a" />
                <stop offset="100%" stopColor="#064e3b" />
              </linearGradient>
              <linearGradient
                id={`plasma-arc-${projectile.id}`}
                x1="50%"
                y1="0%"
                x2="50%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.2" />
              </linearGradient>
              <radialGradient id={`plasma-core-${projectile.id}`} cx="45%" cy="42%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="40%" stopColor="#a7f3d0" />
                <stop offset="100%" stopColor="#059669" />
              </radialGradient>
              <filter id={glowId} x="-100%" y="-100%" width="300%" height="300%">
                <feDropShadow dx="0" dy="0" stdDeviation="1.2" floodColor="#f0fdf4" floodOpacity="1" />
                <feDropShadow dx="0" dy="0" stdDeviation="2.8" floodColor="#4ade80" floodOpacity="1" />
                <feDropShadow dx="0" dy="0" stdDeviation="5" floodColor="#22c55e" floodOpacity="0.9" />
              </filter>
            </defs>
            {STAGE1_PLASMA_BLADE_ANGLES.map((angle) => (
              <g key={angle} transform={`rotate(${angle} 12 12)`}>
                <path
                  d="M12 12 L10.2 1.4 Q12 0.2 13.8 1.4 Q16.2 5.8 14.8 10.2 Q13.4 12.2 12 12 Z"
                  fill={`url(#plasma-blade-${projectile.id})`}
                  stroke="rgba(240,253,244,0.95)"
                  strokeWidth="0.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 12 L11.2 2.2 Q12 1.2 12.8 2.2 Q13.8 6.5 12.9 9.5"
                  fill="none"
                  stroke={`url(#plasma-arc-${projectile.id})`}
                  strokeWidth="0.55"
                  strokeLinecap="round"
                  style={{
                    animation: `stage1PlasmaArcFlicker ${0.35 + seed * 0.04}s ease-in-out infinite`,
                  }}
                />
              </g>
            ))}
            <circle
              cx="12"
              cy="12"
              r="4"
              fill="none"
              stroke={`url(#plasma-core-${projectile.id})`}
              strokeWidth="0.9"
              style={{ filter: "drop-shadow(0 0 4px rgba(110,231,183,1))" }}
            />
            <circle
              cx="12"
              cy="12"
              r="2.4"
              fill={`url(#plasma-core-${projectile.id})`}
              style={{ filter: "drop-shadow(0 0 5px rgba(74,222,128,1))" }}
            />
            <circle
              cx="12"
              cy="12"
              r="1.1"
              fill="#ffffff"
              style={{
                animation: `stage1PlasmaCorePulse ${0.48 + seed * 0.05}s ease-in-out infinite`,
                filter: "drop-shadow(0 0 4px rgba(163,230,53,1))",
              }}
            />
          </svg>
        </div>
      </div>
      </div>
    </div>
  )
}

const STAGE1_MAGENTA_CYCLONE_SPIN_S = 0.52 / STAGE1_RED_SPIN_RATE_MULTIPLIER
const STAGE1_MAGENTA_BLADE_ANGLES = [0, 72, 144, 216, 288]

/** PiBandit Stage 1 — 5-blade cyclone shape, Concept A crimson palette (28px anchor). */
export function Stage1MagentaCyclone({ projectile }: { projectile: Projectile }) {
  const spinPhaseSec =
    ((projectile.id % 1000) / 1000) * STAGE1_MAGENTA_CYCLONE_SPIN_S
  const seed = projectile.id % 7
  const glowId = `stage1-crimson-glow-${projectile.id % 991}`

  return (
    <div
      className="absolute w-7 h-7 z-20"
      style={{
        left: `calc(${projectile.x}% - 14px)`,
        top: `${projectile.y}%`,
      }}
    >
      <div
        className="absolute -inset-4 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,45,85,0.95) 0%, rgba(255,23,68,0.6) 34%, rgba(190,24,93,0.22) 52%, transparent 72%)",
          filter: "blur(9px)",
          animation: `stage1MagentaCyclonePulse ${0.95 + seed * 0.04}s ease-in-out infinite`,
        }}
      />
      <div
        className="absolute -inset-1 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,200,210,0.8) 0%, rgba(255,45,85,0.55) 40%, transparent 68%)",
          filter: "blur(5px)",
          animation: `stage1MagentaCyclonePulse ${1.15 + seed * 0.03}s ease-in-out infinite reverse`,
        }}
      />

      <div
        className="relative w-7 h-7"
        style={{ transform: `rotate(${(projectile.id * 29) % 360}deg)` }}
      >
        <div
          className="relative w-7 h-7"
          style={{
            animation: `stage1MagentaCycloneSpin ${STAGE1_MAGENTA_CYCLONE_SPIN_S}s linear infinite`,
            animationDelay: `-${spinPhaseSec}s`,
            willChange: "transform",
          }}
        >
          <svg
            viewBox="0 0 28 28"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
            style={{
              filter: `url(#${glowId}) drop-shadow(0 0 7px rgba(255,45,85,1)) drop-shadow(0 0 12px rgba(255,23,68,0.9))`,
            }}
          >
            <defs>
              <linearGradient
                id={`stage1-crimson-blade-${projectile.id}`}
                x1="50%"
                y1="0%"
                x2="50%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#fff0f3" />
                <stop offset="28%" stopColor="#ff6b8a" />
                <stop offset="55%" stopColor="#ff2d55" />
                <stop offset="100%" stopColor="#9f1239" />
              </linearGradient>
              <radialGradient id={`stage1-crimson-core-${projectile.id}`} cx="40%" cy="35%">
                <stop offset="0%" stopColor="#fff0f3" />
                <stop offset="50%" stopColor="#ff2d55" />
                <stop offset="100%" stopColor="#4c0519" />
              </radialGradient>
              <filter id={glowId} x="-90%" y="-90%" width="280%" height="280%">
                <feDropShadow dx="0" dy="0" stdDeviation="1.2" floodColor="#fff0f3" floodOpacity="0.95" />
                <feDropShadow dx="0" dy="0" stdDeviation="2.8" floodColor="#ff2d55" floodOpacity="1" />
                <feDropShadow dx="0" dy="0" stdDeviation="4.8" floodColor="#ff1744" floodOpacity="0.85" />
              </filter>
            </defs>
            {STAGE1_MAGENTA_BLADE_ANGLES.map((angle) => (
              <g key={angle} transform={`rotate(${angle} 14 14)`}>
                <path
                  d="M14 14 C14 9.2 13.6 4.2 15.2 2.8 C16.8 1.4 18.8 2.6 19.4 5.4 C20 8.2 18.6 11.2 16.4 12.8 C15.2 13.6 14 14 14 14 Z"
                  fill={`url(#stage1-crimson-blade-${projectile.id})`}
                  stroke="rgba(255,240,243,0.9)"
                  strokeWidth="0.35"
                  strokeLinejoin="round"
                />
              </g>
            ))}
            <circle
              cx="14"
              cy="14"
              r="4.2"
              fill="none"
              stroke={`url(#stage1-crimson-core-${projectile.id})`}
              strokeWidth="1.1"
              style={{ filter: "drop-shadow(0 0 4px rgba(255,45,85,1))" }}
            />
            <circle cx="14" cy="14" r="2.2" fill="rgba(26,4,12,0.92)" />
            <circle
              cx="14"
              cy="14"
              r="1.05"
              fill="#fff0f3"
              style={{ filter: "drop-shadow(0 0 3px rgba(255,45,85,1))" }}
            />
          </svg>
        </div>
      </div>
    </div>
  )
}

const STAGE2_CRIMSON_SHURIKEN_SPIN_S = 0.45 / SHURIKEN_SPIN_RATE_MULTIPLIER
const STAGE2_CRIMSON_BLADE_ANGLES = [0, 90, 180, 270]

/** PiDark Stage 2 — Concept A: 4-blade crimson ninja star (visuals only; same 26px anchor). */
export function Stage2CrimsonNinjaStar({
  projectile,
  visualScale = 1,
  positionAnchored = false,
}: {
  projectile: Projectile
  visualScale?: number
  positionAnchored?: boolean
}) {
  const renderScale = visualScale * STAGE2_CRIMSON_SHURIKEN_TEST_VISUAL_SCALE
  const spinPhaseSec =
    ((projectile.id % 1000) / 1000) * STAGE2_CRIMSON_SHURIKEN_SPIN_S
  const travelAngle =
    Math.atan2(projectile.speedY, projectile.speedX) * (180 / Math.PI)
  const trailAngle = travelAngle + 180
  const seed = projectile.id % 7
  const sizePx = 26
  const half = sizePx / 2
  const glowId = `crimson-glow-${projectile.id % 997}`

  return (
    <div
      className="absolute z-20 pointer-events-none"
      style={{
        left: positionAnchored ? 0 : `calc(${projectile.x}% - ${half}px)`,
        top: positionAnchored ? 0 : `${projectile.y}%`,
        width: sizePx,
        height: sizePx,
        transform: renderScale !== 1 ? `scale(${renderScale})` : undefined,
        transformOrigin: "center center",
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: 3.5 - i * 0.5,
            height: 3.5 - i * 0.5,
            transform: `translate(-50%, -50%) rotate(${trailAngle + (i - 1) * 5}deg) translateY(-${11 + i * 4}px)`,
            background: i === 0 ? "#ff8fab" : i === 1 ? "#ff2d55" : "#e11d48",
            boxShadow:
              "0 0 10px rgba(255,45,85,1), 0 0 18px rgba(255,23,68,0.85), 0 0 26px rgba(255,100,130,0.5)",
            opacity: 0.9 - i * 0.22,
            animation: `stage2CrimsonEmberTrail ${0.5 + i * 0.1 + seed * 0.03}s ease-out infinite`,
            animationDelay: `${i * 0.07}s`,
          }}
        />
      ))}

      <div
        className="absolute -inset-5 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,45,85,0.95) 0%, rgba(255,23,68,0.55) 32%, rgba(190,24,93,0.2) 52%, transparent 72%)",
          filter: "blur(10px)",
          animation: `stage2CrimsonShurikenPulse ${0.8 + seed * 0.04}s ease-in-out infinite`,
        }}
      />
      <div
        className="absolute -inset-2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,200,210,0.75) 0%, rgba(255,45,85,0.5) 38%, transparent 68%)",
          filter: "blur(5px)",
          animation: `stage2CrimsonShurikenPulse ${1.05 + seed * 0.03}s ease-in-out infinite reverse`,
        }}
      />

      <div
        className="relative w-full h-full"
        style={{ transform: `rotate(${(projectile.id * 37) % 360}deg)` }}
      >
        <div
          className="relative w-full h-full"
          style={{
            animation: `stage2CrimsonShurikenSpin ${STAGE2_CRIMSON_SHURIKEN_SPIN_S}s linear infinite`,
            animationDelay: `-${spinPhaseSec}s`,
            willChange: "transform",
          }}
        >
          <svg
            viewBox="0 0 26 26"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
            style={{ filter: `url(#${glowId}) drop-shadow(0 0 6px rgba(255,45,85,1))` }}
          >
            <defs>
              <linearGradient id={`crimson-blade-${projectile.id}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#fff0f3" />
                <stop offset="28%" stopColor="#ff6b8a" />
                <stop offset="55%" stopColor="#ff2d55" />
                <stop offset="100%" stopColor="#9f1239" />
              </linearGradient>
              <radialGradient id={`crimson-hub-${projectile.id}`} cx="40%" cy="35%">
                <stop offset="0%" stopColor="#4c0519" />
                <stop offset="55%" stopColor="#1a0208" />
                <stop offset="100%" stopColor="#0a0003" />
              </radialGradient>
              <filter id={glowId} x="-80%" y="-80%" width="260%" height="260%">
                <feDropShadow dx="0" dy="0" stdDeviation="1.2" floodColor="#fff0f3" floodOpacity="0.95" />
                <feDropShadow dx="0" dy="0" stdDeviation="2.8" floodColor="#ff2d55" floodOpacity="1" />
                <feDropShadow dx="0" dy="0" stdDeviation="5" floodColor="#ff1744" floodOpacity="0.75" />
              </filter>
            </defs>
            {STAGE2_CRIMSON_BLADE_ANGLES.map((angle) => (
              <g key={angle} transform={`rotate(${angle} 13 13)`}>
                <path
                  d="M13 13 L13 3.2 Q15.8 1.6 17.2 4.8 Q18.2 8.2 16.2 10.8 Q14.2 12.4 13 13 Z"
                  fill={`url(#crimson-blade-${projectile.id})`}
                  stroke="rgba(255,240,243,0.85)"
                  strokeWidth="0.35"
                  strokeLinejoin="round"
                />
              </g>
            ))}
            <circle cx="13" cy="13" r="3.1" fill={`url(#crimson-hub-${projectile.id})`} />
            <circle
              cx="13"
              cy="13"
              r="1.35"
              fill="none"
              stroke="rgba(255,45,85,0.9)"
              strokeWidth="0.5"
              style={{ filter: "drop-shadow(0 0 3px rgba(255,45,85,1))" }}
            />
          </svg>
        </div>
      </div>
    </div>
  )
}

export function Stage2LavaSpikedMine({
  projectile,
  variant,
  visualScale = 1,
  positionAnchored = false,
}: {
  projectile: Projectile
  variant: "pidark" | "pibandit"
  visualScale?: number
  positionAnchored?: boolean
}) {
  if (variant === "pidark") {
    return (
      <Stage2CrimsonNinjaStar
        projectile={projectile}
        visualScale={visualScale}
        positionAnchored={positionAnchored}
      />
    )
  }

  const redSpikeSpinDuration = 0.48
  const spinPhaseSec = ((projectile.id % 1000) / 1000) * redSpikeSpinDuration
  const travelAngle =
    Math.atan2(projectile.speedY, projectile.speedX) * (180 / Math.PI)
  const trailAngle = travelAngle + 180
  const seed = projectile.id % 7
  const sizePx = 28
  const half = sizePx / 2
  const spikeReach = 10
  const spikeAngles = [0, 45, 90, 135, 180, 225, 270, 315]

  return (
    <div
      className="absolute z-20 pointer-events-none"
      style={{
        left: positionAnchored ? 0 : `calc(${projectile.x}% - ${half}px)`,
        top: positionAnchored ? 0 : `${projectile.y}%`,
        width: sizePx,
        height: sizePx,
        transform: visualScale !== 1 ? `scale(${visualScale})` : undefined,
        transformOrigin: "center center",
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: 3 - i * 0.5,
            height: 3 - i * 0.5,
            transform: `translate(-50%, -50%) rotate(${trailAngle + (i - 1) * 6}deg) translateY(-${12 + i * 4}px)`,
            background: i === 0 ? "#d9f99d" : i === 1 ? "#4ade80" : "#16a34a",
            boxShadow: "0 0 8px rgba(74,222,128,1), 0 0 14px rgba(34,197,94,0.75)",
            opacity: 0.85 - i * 0.2,
            animation: `stage2LavaEmberTrail ${0.55 + i * 0.12 + seed * 0.03}s ease-out infinite`,
            animationDelay: `${i * 0.08}s`,
          }}
        />
      ))}

      <div
        className="absolute -inset-4 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(74,222,128,0.85) 0%, rgba(34,197,94,0.5) 35%, rgba(21,128,61,0.25) 55%, transparent 72%)",
          filter: "blur(8px)",
          animation: `stage2LavaMinePulse ${0.85 + seed * 0.05}s ease-in-out infinite`,
        }}
      />
      <div
        className="absolute -inset-2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(190,242,100,0.6) 0%, rgba(74,222,128,0.45) 40%, transparent 70%)",
          filter: "blur(5px)",
          animation: `stage2LavaMinePulse ${1.1 + seed * 0.04}s ease-in-out infinite reverse`,
        }}
      />

      <div
        className="relative w-full h-full"
        style={{ transform: `rotate(${projectile.id % 360}deg)` }}
      >
        <div
          className="relative w-full h-full"
          style={{
            animation: `redSpikeBombSpin ${redSpikeSpinDuration}s linear infinite`,
            animationDelay: `-${spinPhaseSec}s`,
            willChange: "transform",
          }}
        >
          {spikeAngles.map((angle) => (
            <div
              key={angle}
              className="absolute left-1/2 top-1/2"
              style={{
                width: 5,
                height: 11,
                transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${spikeReach}px)`,
                clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
                background:
                  "linear-gradient(to bottom, #ecfccb 0%, #4ade80 35%, #22c55e 70%, #166534 100%)",
                boxShadow:
                  "0 0 10px rgba(74,222,128,1), 0 0 16px rgba(34,197,94,0.9), 0 0 22px rgba(22,163,74,0.55)",
                filter: "drop-shadow(0 0 5px rgba(190,242,100,0.95))",
              }}
            />
          ))}

          <div
            className="absolute inset-[22%] rounded-full overflow-hidden"
            style={{
              background:
                "radial-gradient(circle at 40% 35%, #14532d 0%, #052e16 45%, #064e3b 75%, #166534 100%)",
              boxShadow:
                "inset 0 0 10px rgba(0,0,0,0.9), inset 0 0 6px rgba(74,222,128,0.45), 0 0 16px rgba(74,222,128,1), 0 0 28px rgba(34,197,94,0.75)",
            }}
          >
            <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full opacity-90" aria-hidden>
              <path
                d="M8 6 L14 10 M10 14 L16 8 M6 12 L18 12 M12 5 L12 17"
                stroke="rgba(74,222,128,0.9)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <path
                d="M9 9 L15 15 M15 9 L9 15"
                stroke="rgba(187,247,208,0.85)"
                strokeWidth="0.8"
                strokeLinecap="round"
              />
            </svg>
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background:
                  "radial-gradient(circle at 35% 30%, rgba(217,249,157,0.5) 0%, rgba(74,222,128,0.35) 25%, transparent 55%)",
                animation: `stage2LavaCoreFlicker ${0.6 + seed * 0.05}s ease-in-out infinite`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function ProjectileSprite({
  projectile,
  stage2Active,
  visualScale,
  positionAnchored = false,
}: {
  projectile: Projectile
  stage2Active: boolean
  /** Override gameplay scale (rules preview uses 1) */
  visualScale?: number
  positionAnchored?: boolean
}) {
  if (stage2Active) {
    const scale =
      visualScale ??
      (projectile.type === "green_orb"
        ? STAGE2_LAVA_GAMEPLAY_SCALE
        : STAGE2_CRYSTAL_GAMEPLAY_SCALE)
    if (projectile.type === "green_orb") {
      return (
        <Stage2LavaSpikedMine
          projectile={projectile}
          variant="pidark"
          visualScale={scale}
          positionAnchored={positionAnchored}
        />
      )
    }
    return (
      <Stage2BlueCrystalShard
        projectile={projectile}
        visualScale={scale}
        positionAnchored={positionAnchored}
      />
    )
  }

  if (projectile.type === "green_orb") {
    return <Stage1PlasmaBlade projectile={projectile} />
  }

  return <Stage1MagentaCyclone projectile={projectile} />
}

const RULES_PREVIEW: Projectile = {
  id: 42,
  type: "green_orb",
  x: 50,
  y: 50,
  speedX: 1.2,
  speedY: -0.8,
}

/** Rules modal — exact in-game projectile at miniature scale */
export function RulesProjectilePreview({
  stage,
  projectileType,
}: {
  stage: 1 | 2
  projectileType: "green_orb" | "red_spike"
}) {
  const preview: Projectile = {
    ...RULES_PREVIEW,
    type: projectileType,
    speedX: projectileType === "green_orb" ? 1.1 : -0.9,
    speedY: -0.7,
  }

  return (
    <div
      className="relative overflow-visible shrink-0 flex items-center justify-center"
      style={{ width: 36, height: 36 }}
    >
      <div
        className="absolute left-1/2 top-1/2 origin-center pointer-events-none"
        style={{ transform: "translate(-50%, -50%) scale(0.88)" }}
      >
        <ProjectileSprite projectile={preview} stage2Active={stage === 2} visualScale={1} />
      </div>
    </div>
  )
}
