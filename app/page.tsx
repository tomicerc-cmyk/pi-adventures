"use client"
import { useState, useEffect, useCallback, useRef, useMemo, memo, type CSSProperties } from "react"
import { Volume2, VolumeX, HelpCircle, X, LogIn, User, Loader2, Wallet, Trophy, Star } from "lucide-react"
import { Howl, Howler } from "howler"
import Script from "next/script"
import { usePiAuth, ENTRY_FEE_AMOUNT, PAYOUT_AMOUNT, WIN_THRESHOLD, type PaymentStatus } from "@/hooks/use-pi-auth"
import { PiAdventuresStartScreen } from "@/components/pi-adventures-start-screen"
import { PiAdventuresCountdown } from "@/components/pi-adventures-countdown"
import { PiAdventuresEndingCinematic } from "@/components/pi-adventures-ending-cinematic"
import { RulesOverlay } from "@/components/pi-adventures-rules-overlay"
import { ProjectileSprite } from "@/components/pi-adventure-projectiles"
import { GameplayShieldIcon } from "@/components/pi-adventures-gameplay-shield-icon"
import { mergePlayerBestIntoLeaderboard } from "@/lib/leaderboard-merge"
import {
  formatCompletionTime,
  formatLeaderboardDisplayTime,
  formatTimeHundredths,
  normalizeBestTimeToHundredths,
} from "@/lib/completion-time"
import {
  getCoinCollectPlayerAnimation,
  getHeroGameplayProfile,
  getUnlockHeroFamily,
  isElegantPickupTheme,
  isSpacePickupTheme,
  type HeroCoinSoundVariant,
  type HeroPickupTheme,
} from "@/lib/hero-gameplay"
import {
  piBobSkinToGameplayCharacter,
  readPiBobSkin,
  writePiBobSkin,
  type PiBobSkinId,
} from "@/lib/pibob-skin"
import {
  piLilySkinToGameplayCharacter,
  readPiLilySkin,
  writePiLilySkin,
  type PiLilySkinId,
} from "@/lib/pilily-skin"
import {
  installPatternDebugHelpers,
  isProjectilePatternDebugEnabled,
  logProjectilePatternSelection,
} from "@/lib/projectile-pattern-debug"
import {
  installShieldExpiryProjectileDebug,
  isShieldExpiryProjectileDebugEnabled,
  onShieldPickupForProjectileDebug,
  processShieldExpiryProjectileDebug,
  resetShieldExpiryProjectileDebug,
  type ShieldProjectileMotionUpdate,
} from "@/lib/shield-expiry-projectile-debug"
import {
  getStage1ProjectileSpeedMultiplier,
  integrateProjectilePercent,
  isValidArenaSize,
  rescaleProjectileForArenaResize,
  type ArenaSize,
} from "@/lib/projectile-arena-motion"
import {
  getPlayerSpritePresence,
  playerGameplaySpriteStyle,
  playerSpritePresenceStyle,
} from "@/lib/player-sprite-presence"
import {
  PLAYER_KEYBOARD_MOVE_SPEED,
  playerSpriteLeftTransition,
} from "@/lib/player-horizontal-movement"
// Helper to convert buffer to WAV data URL
function bufferToWavUrl(buffer: Float32Array, sampleRate: number): string {
  const numSamples = buffer.length
  const wavBuffer = new ArrayBuffer(44 + numSamples * 2)
  const view = new DataView(wavBuffer)
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }
  writeString(0, "RIFF")
  view.setUint32(4, 36 + numSamples * 2, true)
  writeString(8, "WAVE")
  writeString(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeString(36, "data")
  view.setUint32(40, numSamples * 2, true)
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.max(-1, Math.min(1, buffer[i]))
    view.setInt16(44 + i * 2, sample * 32767, true)
  }
  const blob = new Blob([wavBuffer], { type: "audio/wav" })
  return URL.createObjectURL(blob)
}
// Generate click sound - short pop
function generateClickSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.06
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = Math.sin(2 * Math.PI * 1000 * t) * 0.5
    sample += Math.sin(2 * Math.PI * 2000 * t) * 0.3
    sample += Math.sin(2 * Math.PI * 500 * t) * 0.2
    const envelope = Math.exp(-20 * t)
    buffer[i] = sample * envelope * 0.7
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Generate Mario-style coin sound with optional pitch multiplier
function generateCoinSound(pitchMultiplier: number = 1.0): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.12
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  // Base frequencies for the classic coin "bling" - B5 to E6
  const freq1 = 988 * pitchMultiplier
  const freq2 = 1319 * pitchMultiplier
  const switchTime = 0.05
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    const freq = t < switchTime ? freq1 : freq2
    // Main tone with harmonics for brightness
    let sample = Math.sin(2 * Math.PI * freq * t) * 0.6
    sample += Math.sin(2 * Math.PI * freq * 2 * t) * 0.25
    sample += Math.sin(2 * Math.PI * freq * 3 * t) * 0.1
    // Add sparkle
    sample += Math.sin(2 * Math.PI * freq * 4 * t) * 0.05
    // Sharp attack, smooth decay
    let envelope = 1
    if (t < 0.003) envelope = t / 0.003
    else envelope = Math.exp(-8 * (t - 0.003))
    buffer[i] = sample * envelope * 0.8
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Generate move/slide sound
function generateMoveSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.08
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = Math.sin(2 * Math.PI * 150 * t) * 0.3
    sample += (Math.random() - 0.5) * 0.15
    const envelope = Math.exp(-15 * t)
    buffer[i] = sample * envelope * 0.4
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Generate electric zap sound
function generateZapSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.4
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  let seed = 12345
  const seededRandom = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    const buzzFreq = 100
    let sample = Math.sin(2 * Math.PI * buzzFreq * t) * 0.4
    sample += Math.sin(2 * Math.PI * buzzFreq * 2 * t) * 0.3
    sample += Math.sin(2 * Math.PI * buzzFreq * 3 * t) * 0.2
    sample += Math.sin(2 * Math.PI * buzzFreq * 5 * t) * 0.1
    sample += (seededRandom() - 0.5) * 0.6
    sample *= 0.6 + 0.4 * Math.sin(2 * Math.PI * 50 * t)
    let envelope = 1
    if (t < 0.02) envelope = t / 0.02
    else if (t < 0.15) envelope = 1
    else envelope = Math.exp(-4 * (t - 0.15))
    buffer[i] = sample * envelope * 0.9
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Generate fun retro platformer music (Super Mario style, copyright-safe) — Stage 1 only
function generate8BitMusic(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const bpm = 140 // Upbeat tempo like classic platformers
  const beatsPerMeasure = 4
  const measuresInLoop = 8
  const secondsPerBeat = 60 / bpm
  const duration = secondsPerBeat * beatsPerMeasure * measuresInLoop
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  const notes: { [key: string]: number } = {
    C3: 131, D3: 147, E3: 165, F3: 175, G3: 196, A3: 220, B3: 247,
    C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494,
    C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988,
    C6: 1047,
  }
  // Bouncy, fun melody inspired by classic platformers
  const melody = [
    "C5", "C5", "", "C5", "", "C5", "D5", "E5", // Measure 1
    "E5", "D5", "C5", "E5", "G5", "", "G5", "", // Measure 2
    "A5", "", "A5", "", "G5", "", "E5", "",     // Measure 3
    "F5", "E5", "D5", "", "C5", "", "", "",     // Measure 4
    "G4", "G4", "A4", "B4", "C5", "C5", "D5", "E5", // Measure 5
    "D5", "C5", "B4", "C5", "D5", "", "G4", "", // Measure 6
    "E5", "E5", "D5", "D5", "C5", "", "G4", "", // Measure 7
    "C5", "", "E5", "", "G5", "", "C6", "",     // Measure 8
  ]
  // Funky bass line with movement
  const bass = [
    "C3", "", "G3", "", "C3", "", "E3", "",
    "C3", "", "G3", "", "E3", "", "G3", "",
    "F3", "", "C3", "", "F3", "", "A3", "",
    "G3", "", "D3", "", "G3", "", "B3", "",
    "C3", "", "E3", "", "G3", "", "C3", "",
    "G3", "", "B3", "", "D3", "", "G3", "",
    "A3", "", "E3", "", "F3", "", "G3", "",
    "C3", "E3", "G3", "C3", "E3", "G3", "C3", "",
  ]
  // Percussion pattern (kick and snare simulation)
  const drums = [
    1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 0, // 1=kick, 2=snare
    1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 2, 0,
    1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 0,
    1, 0, 0, 0, 2, 0, 0, 0, 1, 1, 2, 2, 1, 2, 1, 2,
  ]
  const sixteenthNoteDuration = secondsPerBeat / 4
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = 0
    const noteIndex = Math.floor(t / sixteenthNoteDuration)
    // Melody - square wave for that classic 8-bit sound
    const melodyNote = melody[noteIndex % melody.length]
    if (melodyNote && notes[melodyNote]) {
      const freq = notes[melodyNote]
      const phase = (freq * t) % 1
      // Square wave
      const squareWave = phase < 0.5 ? 1 : -1
      // Softer pulse wave blend
      const pulseWave = phase < 0.3 ? 1 : -1
      sample += (squareWave * 0.6 + pulseWave * 0.4) * 0.12
      const noteProgress = (t % sixteenthNoteDuration) / sixteenthNoteDuration
      const noteEnvelope = noteProgress < 0.05 ? noteProgress / 0.05 : Math.exp(-3 * (noteProgress - 0.05))
      sample *= noteEnvelope
    }
    // Bass - sawtooth wave
    const bassNote = bass[noteIndex % bass.length]
    if (bassNote && notes[bassNote]) {
      const freq = notes[bassNote]
      const phase = (freq * t) % 1
      // Sawtooth wave
      const sawWave = 2 * phase - 1
      sample += sawWave * 0.1
      const bassProgress = (t % sixteenthNoteDuration) / sixteenthNoteDuration
      const bassEnvelope = Math.exp(-2 * bassProgress)
      sample *= bassEnvelope
    }
    // Drums - noise-based percussion
    const drumHit = drums[noteIndex % drums.length]
    const drumProgress = (t % sixteenthNoteDuration) / sixteenthNoteDuration
    if (drumHit === 1 && drumProgress < 0.15) {
      // Kick drum - low frequency thump
      const kickFreq = 60 * Math.exp(-drumProgress * 30)
      sample += Math.sin(2 * Math.PI * kickFreq * t) * 0.15 * Math.exp(-drumProgress * 20)
    } else if (drumHit === 2 && drumProgress < 0.1) {
      // Snare - noise burst
      sample += (Math.random() - 0.5) * 0.12 * Math.exp(-drumProgress * 30)
    }
    buffer[i] = Math.max(-1, Math.min(1, sample * 0.6))
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Generate whoosh sound
function generateWhooshSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.18
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  let seed = 54321
  const seededRandom = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    const progress = t / duration
    const freq = 600 - progress * 400
    let sample = Math.sin(2 * Math.PI * freq * t) * 0.25
    sample += (seededRandom() - 0.5) * 0.4
    let envelope = 1
    if (progress < 0.05) envelope = progress / 0.05
    else if (progress > 0.6) envelope = (1 - progress) / 0.4
    buffer[i] = sample * envelope * 0.6
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Audio Manager Class
// Generate heart pickup sound (warm ascending chime)
function generateHeartSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.25
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    // Three ascending notes: C5 -> E5 -> G5 (major chord arpeggio)
    let sample = 0
    if (t < 0.08) {
      sample = Math.sin(2 * Math.PI * 523 * t) * 0.4
    } else if (t < 0.16) {
      sample = Math.sin(2 * Math.PI * 659 * t) * 0.35
    } else {
      sample = Math.sin(2 * Math.PI * 784 * t) * 0.3
    }
    // Add warmth with lower harmonic
    sample += Math.sin(2 * Math.PI * 262 * t) * 0.15
    const envelope = Math.min(1, (duration - t) / 0.05) * Math.min(1, t / 0.005)
    buffer[i] = sample * envelope * 0.8
  }
  return bufferToWavUrl(buffer, sampleRate)
}
/** Short positive reward chime for PiMimi unlock popup */
function generatePimimiUnlockRewardSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.4
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  const notes = [523, 659, 784, 988]
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = 0
    for (let n = 0; n < notes.length; n++) {
      const start = n * 0.06
      if (t < start) continue
      const localT = t - start
      const env = Math.exp(-6 * localT)
      sample += Math.sin(2 * Math.PI * notes[n] * localT) * env * 0.21
      sample += Math.sin(2 * Math.PI * notes[n] * 2 * localT) * env * 0.05
    }
    buffer[i] = Math.max(-1, Math.min(1, sample * 0.85))
  }
  return bufferToWavUrl(buffer, sampleRate)
}
/** Slightly brighter / higher coin chime for PiBob Space (testing identity). */
function generateCoinSoundSpace(): string {
  return generateCoinSound(1.14)
}
// Generate shield pickup sound (powerful whoosh with shimmer)
function generateShieldSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.5
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    // Rising sweep with shimmer
    const freq = 200 + t * 800 // Sweep from 200Hz to 600Hz
    let sample = Math.sin(2 * Math.PI * freq * t) * 0.3
    // Add shimmer harmonics
    sample += Math.sin(2 * Math.PI * freq * 2 * t) * 0.15
    sample += Math.sin(2 * Math.PI * 1200 * t) * Math.sin(t * 40) * 0.1 // Sparkle
    const envelope = Math.min(1, t / 0.02) * Math.max(0, 1 - t / duration)
    buffer[i] = sample * envelope * 0.9
  }
  return bufferToWavUrl(buffer, sampleRate)
}
// Generate thunder sound effect
function generateThunderSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 1.5
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    // Low rumble with noise
    let sample = Math.sin(2 * Math.PI * 40 * t) * 0.4
    sample += Math.sin(2 * Math.PI * 60 * t) * 0.3
    sample += (Math.random() - 0.5) * 0.5 // White noise
    // Envelope: quick attack, long decay
    const envelope = Math.exp(-t * 2) * Math.min(1, t / 0.05)
    buffer[i] = sample * envelope * 0.7
  }
  return bufferToWavUrl(buffer, sampleRate)
}
/** Short magical cue when difficulty tier increases */
function generateDifficultyUpSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.45
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  const freqs = [523, 659, 784, 988]
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = 0
    for (let n = 0; n < freqs.length; n++) {
      const noteStart = n * 0.07
      if (t < noteStart) continue
      const localT = t - noteStart
      const env = Math.exp(-6 * localT)
      sample += Math.sin(2 * Math.PI * freqs[n] * localT) * env * 0.22
      sample += Math.sin(2 * Math.PI * freqs[n] * 2 * localT) * env * 0.06
    }
    buffer[i] = Math.max(-1, Math.min(1, sample * 0.85))
  }
  return bufferToWavUrl(buffer, sampleRate)
}
/** Short arcade "ti" tick for 5?1 countdown */
function generateCountdownTickSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.09
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  const freq = 1520
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    const attack = Math.min(1, t / 0.004)
    const decay = Math.exp(-22 * t)
    let sample = Math.sin(2 * Math.PI * freq * t) * 0.55
    sample += Math.sin(2 * Math.PI * freq * 2.2 * t) * 0.18
    buffer[i] = sample * attack * decay * 0.85
  }
  return bufferToWavUrl(buffer, sampleRate)
}
/** Satisfying arcade reward chime for bonus gift packages */
function generateBonusRewardSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.62
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  const notes = [523, 659, 784, 988, 1319]
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = 0
    for (let n = 0; n < notes.length; n++) {
      const start = n * 0.065
      if (t < start) continue
      const localT = t - start
      const env = Math.exp(-5 * localT)
      sample += Math.sin(2 * Math.PI * notes[n] * localT) * env * 0.19
      sample += Math.sin(2 * Math.PI * notes[n] * 2 * localT) * env * 0.05
    }
    if (t < 0.025) {
      sample += (Math.random() - 0.5) * 0.18 * (1 - t / 0.025)
    }
    buffer[i] = Math.max(-1, Math.min(1, sample * 0.92))
  }
  return bufferToWavUrl(buffer, sampleRate)
}
/** Energetic arcade start cue for GO */
function generateCountdownGoSound(): string {
  if (typeof window === "undefined") return ""
  const sampleRate = 44100
  const duration = 0.55
  const numSamples = Math.floor(sampleRate * duration)
  const buffer = new Float32Array(numSamples)
  const chord = [523, 659, 784, 1047]
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = 0
    const sweepFreq = 380 + t * 1400
    const sweepEnv = Math.exp(-5 * t) * (t < 0.12 ? t / 0.012 : 1)
    sample += Math.sin(2 * Math.PI * sweepFreq * t) * 0.22 * sweepEnv
    if (t > 0.08) {
      const localT = t - 0.08
      const stabEnv = Math.exp(-7 * localT)
      for (const f of chord) {
        sample += Math.sin(2 * Math.PI * f * localT) * 0.14 * stabEnv
      }
    }
    if (t < 0.04) {
      sample += (Math.random() - 0.5) * 0.35 * (1 - t / 0.04)
    }
    const master = t < 0.006 ? t / 0.006 : 1
    buffer[i] = Math.max(-1, Math.min(1, sample * master * 0.9))
  }
  return bufferToWavUrl(buffer, sampleRate)
}
class GameAudioManager {
  private sounds: { [key: string]: Howl } = {}
  private musicVolume = 0.35
  private effectsVolume = 1.0
  private isMuted = false
  private isInitialized = false
  private generatedUrls: { [key: string]: string } = {}
  private consecutiveCoins = 0
  private lastCoinTime = 0
  private currentMusicRate = 1.0
  private stage2MusicRate = 1.0
  private musicSoundId: number | null = null
  private stage2MusicSoundId: number | null = null
  private activeMusicTrack: "gameplay" | "stage2" = "gameplay"
  private musicCrossfadeTimeout: ReturnType<typeof setTimeout> | null = null
  private paymentFadeTimeout: ReturnType<typeof setTimeout> | null = null
  private stageOneGoVoiceFallbackTimer: ReturnType<typeof setTimeout> | null = null
  private stageOneCompleteVoiceId: number | null = null
  private stageOneCompleteVoicePlayed = false
  private stageOneCompleteVoiceWasPaused = false
  private stageOneCompleteVoiceFallbackTimer: ReturnType<typeof setTimeout> | null = null
  private stageTwoGoVoiceId: number | null = null
  private stageTwoGoVoicePlayed = false
  private stageTwoGoVoiceWasPaused = false
  private stageTwoGoVoiceFallbackTimer: ReturnType<typeof setTimeout> | null = null
  private stage2GetReadyVoiceId: number | null = null
  private stage2GetReadyVoicePlayed = false
  private stage2GetReadyVoiceWasPaused = false
  private stage2GetReadyVoiceFallbackTimer: ReturnType<typeof setTimeout> | null = null
  private stage2GetReadyVoiceEndCallback: (() => void) | null = null
  private endingNarrationId: number | null = null
  private endingNarrationPlayed = false
  private endingNarrationWasPaused = false
  private musicVolumeBeforeVoiceDuck: number | null = null
  private gameMusicPaused = false
  private pausedMusicTrack: "gameplay" | "stage2" = "gameplay"
  private pausedMusicSoundId: number | null = null
  private musicPausedWithoutInstanceId = false
  private musicResumeVerifyTimer: ReturnType<typeof setTimeout> | null = null
  initialize() {
    if (this.isInitialized) return
    this.isInitialized = true
    Howler.autoUnlock = true
    this.generatedUrls.click = generateClickSound()
    this.generatedUrls.collect = generateCoinSound()
    this.generatedUrls.collectSpace = generateCoinSoundSpace()
    this.generatedUrls.shoot = generateWhooshSound()
    this.generatedUrls.impact = generateZapSound()
    this.generatedUrls.move = generateMoveSound()
    this.generatedUrls.heart = generateHeartSound()
    this.generatedUrls.shield = generateShieldSound()
    this.generatedUrls.thunder = generateThunderSound()
    this.generatedUrls.difficultyUp = generateDifficultyUpSound()
    this.generatedUrls.countdownTick = generateCountdownTickSound()
    this.generatedUrls.countdownGo = generateCountdownGoSound()
    this.generatedUrls.bonusReward = generateBonusRewardSound()
    this.generatedUrls.pimimiUnlock = generatePimimiUnlockRewardSound()
    this.generatedUrls.gameplay = generate8BitMusic()
    this.sounds.gameplay = new Howl({
      src: [this.generatedUrls.gameplay],
      loop: true,
      volume: this.musicVolume,
      format: ["wav"],
    })
    this.sounds.stage2 = new Howl({
      src: [STAGE2_MUSIC_URL],
      loop: true,
      volume: 0,
      preload: true,
      html5: true,
      format: ["mp3"],
    })
    this.sounds.gameplay?.load()
    this.sounds.stage2?.load()
    this.sounds.click = new Howl({
      src: [this.generatedUrls.click],
      volume: this.effectsVolume * 0.6,
      format: ["wav"],
      pool: 3,
    })
    this.sounds.shoot = new Howl({
      src: [this.generatedUrls.shoot],
      volume: this.effectsVolume * 0.8,
      format: ["wav"],
      pool: 5,
    })
    this.sounds.collect = new Howl({
      src: [this.generatedUrls.collect],
      volume: this.effectsVolume,
      format: ["wav"],
      pool: 8,
    })
    this.sounds.collectSpace = new Howl({
      src: [this.generatedUrls.collectSpace],
      volume: this.effectsVolume * 0.95,
      format: ["wav"],
      pool: 4,
    })
    this.sounds.impact = new Howl({
      src: [this.generatedUrls.impact],
      volume: this.effectsVolume * 1.5,
      format: ["wav"],
      pool: 3,
    })
    this.sounds.move = new Howl({
      src: [this.generatedUrls.move],
      volume: this.effectsVolume * 0.3,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.heart = new Howl({
      src: [this.generatedUrls.heart],
      volume: this.effectsVolume * 1.2,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.shield = new Howl({
      src: [this.generatedUrls.shield],
      volume: this.effectsVolume * 1.0,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.thunder = new Howl({
      src: [this.generatedUrls.thunder],
      volume: this.effectsVolume * 0.6,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.difficultyUp = new Howl({
      src: [this.generatedUrls.difficultyUp],
      volume: this.effectsVolume * 0.55,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.countdownTick = new Howl({
      src: [this.generatedUrls.countdownTick],
      volume: this.effectsVolume * 0.75,
      format: ["wav"],
      pool: 6,
    })
    this.sounds.countdownGo = new Howl({
      src: [this.generatedUrls.countdownGo],
      volume: this.effectsVolume * 1.1,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.stageOneGoVoice = new Howl({
      src: [STAGE_ONE_GO_VOICE_URL],
      volume: this.effectsVolume * 1.4,
      format: ["mp3"],
      preload: true,
      html5: false,
    })
    this.sounds.stageOneCompleteVoice = new Howl({
      src: [STAGE_ONE_COMPLETE_VOICE_URL],
      volume: this.effectsVolume * STAGE_ONE_COMPLETE_VOICE_VOLUME,
      format: ["mp3"],
      preload: true,
      html5: false,
    })
    this.sounds.stageTwoGoVoice = new Howl({
      src: [STAGE_TWO_GO_VOICE_URL],
      volume: this.effectsVolume * STAGE_TWO_GO_VOICE_VOLUME,
      format: ["mp3"],
      preload: true,
      html5: false,
    })
    this.sounds.stage2GetReadyVoice = new Howl({
      src: [STAGE2_GET_READY_VOICE_URL],
      volume: this.effectsVolume * STAGE2_GET_READY_VOICE_VOLUME,
      format: ["mp3"],
      preload: true,
      html5: true,
    })
    this.sounds.bonusReward = new Howl({
      src: [this.generatedUrls.bonusReward],
      volume: this.effectsVolume * 1.05,
      format: ["wav"],
      pool: 2,
    })
    this.sounds.pimimiUnlock = new Howl({
      src: [this.generatedUrls.pimimiUnlock],
      volume: this.effectsVolume * 1.15,
      format: ["wav"],
      pool: 1,
    })
    this.sounds.endingNarration = new Howl({
      src: [ENDING_NARRATION_URL],
      volume: this.effectsVolume * ENDING_NARRATION_VOLUME,
      format: ["mp3"],
      preload: true,
      html5: true,
    })
  }
  private lastPlayTime: { [key: string]: number } = {}
  private throttleMs: { [key: string]: number } = {
    click: 100,
    shoot: 120,
    collect: 80,
    impact: 300,
    move: 200,
    heart: 300,
    shield: 500,
    thunder: 2000,
    difficultyUp: 400,
    bonusReward: 350,
    pimimiUnlock: 1200,
  }
  private canPlay(soundName: string): boolean {
    const now = Date.now()
    const lastTime = this.lastPlayTime[soundName] || 0
    const throttle = this.throttleMs[soundName] || 100
    if (now - lastTime >= throttle) {
      this.lastPlayTime[soundName] = now
      return true
    }
    return false
  }
  private clearMusicCrossfadeTimeout() {
    if (this.musicCrossfadeTimeout) {
      clearTimeout(this.musicCrossfadeTimeout)
      this.musicCrossfadeTimeout = null
    }
  }
  private getActiveMusicHowl(): Howl | undefined {
    return this.activeMusicTrack === "stage2" ? this.sounds.stage2 : this.sounds.gameplay
  }
  private getActiveMusicSoundId(): number | null {
    return this.activeMusicTrack === "stage2" ? this.stage2MusicSoundId : this.musicSoundId
  }
  private unlockAudioContext() {
    const ctx = Howler.ctx as AudioContext | undefined
    if (ctx?.state === "suspended") {
      void ctx.resume()
    }
  }
  private async ensureAudioContextRunning(): Promise<void> {
    this.initialize()
    const ctx = Howler.ctx as AudioContext | undefined
    if (!ctx) return
    if (ctx.state === "suspended") {
      try {
        await ctx.resume()
      } catch {
        /* ignore — will retry on next user gesture */
      }
    }
  }
  private preparePlayback() {
    this.initialize()
    this.unlockAudioContext()
  }
  private restoreMusicVolume(sound: Howl, id?: number) {
    const vol = id != null ? sound.volume(id) : sound.volume()
    const target = this.musicVolume
    if (typeof vol === "number" && vol < target * 0.12) {
      if (id != null) {
        sound.volume(target, id)
      } else {
        sound.volume(target)
      }
    }
  }
  private isMusicAudible(sound: Howl, id: number | null): boolean {
    if (id != null) return sound.playing(id)
    return sound.playing()
  }
  /** Keep current track playing; prefer resuming the same Howl instance over restarting. */
  private ensureActiveMusicAudible(allowRestart = true) {
    if (this.isMuted) return
    const sound = this.getActiveMusicHowl()
    if (!sound) return
    const id = this.getActiveMusicSoundId()
    if (this.isMusicAudible(sound, id)) {
      this.restoreMusicVolume(sound, id ?? undefined)
      return
    }
    if (id != null) {
      sound.play(id)
      if (this.isMusicAudible(sound, id)) {
        this.restoreMusicVolume(sound, id)
        return
      }
    } else if (this.musicPausedWithoutInstanceId) {
      sound.play()
      if (sound.playing()) {
        this.restoreMusicVolume(sound)
        return
      }
    }
    if (!allowRestart) return
    if (this.activeMusicTrack === "stage2") {
      this.ensureStage2MusicPlaying()
    } else {
      this.playGameplayMusic()
    }
  }
  private clearMusicResumeVerifyTimer() {
    if (this.musicResumeVerifyTimer) {
      clearTimeout(this.musicResumeVerifyTimer)
      this.musicResumeVerifyTimer = null
    }
  }
  private async performResumeActiveMusic() {
    await this.ensureAudioContextRunning()
    if (this.isMuted) {
      this.gameMusicPaused = false
      return
    }
    const wasPaused = this.gameMusicPaused
    this.gameMusicPaused = false
    const sound = this.getActiveMusicHowl()
    const id = this.pausedMusicSoundId ?? this.getActiveMusicSoundId()
    if (wasPaused && sound) {
      if (id != null) {
        sound.play(id)
        this.restoreMusicVolume(sound, id)
        if (this.pausedMusicTrack === "stage2") {
          this.stage2MusicSoundId = id
        } else {
          this.musicSoundId = id
        }
      } else if (this.musicPausedWithoutInstanceId) {
        sound.play()
        this.restoreMusicVolume(sound)
      }
      if (this.stageOneCompleteVoiceWasPaused && this.sounds.stageOneCompleteVoice) {
        this.stageOneCompleteVoiceWasPaused = false
        void this.ensureAudioContextRunning().then(() => {
          this.sounds.stageOneCompleteVoice?.play(this.stageOneCompleteVoiceId ?? undefined)
        })
      }
      if (this.stageTwoGoVoiceWasPaused && this.sounds.stageTwoGoVoice) {
        this.stageTwoGoVoiceWasPaused = false
        void this.ensureAudioContextRunning().then(() => {
          this.sounds.stageTwoGoVoice?.play(this.stageTwoGoVoiceId ?? undefined)
        })
      }
      if (this.stage2GetReadyVoiceWasPaused && this.sounds.stage2GetReadyVoice) {
        this.stage2GetReadyVoiceWasPaused = false
        void this.ensureAudioContextRunning().then(() => {
          this.sounds.stage2GetReadyVoice?.play(this.stage2GetReadyVoiceId ?? undefined)
        })
      }
      if (this.endingNarrationWasPaused && this.sounds.endingNarration) {
        this.endingNarrationWasPaused = false
        void this.ensureAudioContextRunning().then(() => {
          this.sounds.endingNarration?.play(this.endingNarrationId ?? undefined)
        })
      }
      this.clearMusicResumeVerifyTimer()
      this.musicResumeVerifyTimer = window.setTimeout(() => {
        this.musicResumeVerifyTimer = null
        if (this.isMuted || this.gameMusicPaused) return
        const verifySound = this.getActiveMusicHowl()
        const verifyId = this.getActiveMusicSoundId()
        if (!verifySound || !this.isMusicAudible(verifySound, verifyId)) {
          this.ensureActiveMusicAudible(false)
          window.setTimeout(() => {
            if (!this.isMuted && !this.gameMusicPaused) {
              this.ensureActiveMusicAudible(true)
            }
          }, 120)
        }
      }, 160)
      return
    }
    this.ensureActiveMusicAudible()
  }
  /** Tab/window focus — restore context and music without restarting when possible */
  syncAudioOnFocus(gamePaused: boolean) {
    void this.ensureAudioContextRunning().then(() => {
      if (this.isMuted || gamePaused) return
      if (this.gameMusicPaused) {
        void this.performResumeActiveMusic()
        return
      }
      this.ensureActiveMusicAudible()
    })
  }
  /** Start screen uses the same loop as Stage 1 gameplay */
  playIntroMusic() {
    this.initialize()
    if (this.isMuted || !this.sounds.gameplay) return
    this.activeMusicTrack = "gameplay"
    if (this.sounds.stage2?.playing()) {
      this.sounds.stage2.stop()
      this.stage2MusicSoundId = null
    }
    if (this.sounds.gameplay.playing()) return
    this.sounds.gameplay.volume(0)
    this.musicSoundId = this.sounds.gameplay.play() ?? null
    if (this.musicSoundId != null) {
      this.sounds.gameplay.fade(0, this.musicVolume, 1200, this.musicSoundId)
    }
  }
  stopIntroMusic() {
    this.stopGameplayMusic()
  }
  /** @deprecated Use playIntroMusic ? kept for compatibility */
  playAmbient() {
    this.playIntroMusic()
  }
  stopAmbient() {
    this.stopIntroMusic()
  }
  playGameplayMusic() {
    this.initialize()
    if (this.isMuted) return
    if (this.activeMusicTrack === "stage2") {
      this.ensureStage2MusicPlaying()
      return
    }
    if (!this.sounds.gameplay) return
    if (this.sounds.gameplay.playing()) {
      const id = this.musicSoundId ?? undefined
      this.sounds.gameplay.fade(this.sounds.gameplay.volume() as number, this.musicVolume, 600, id)
      return
    }
    this.sounds.gameplay.volume(0)
    this.musicSoundId = this.sounds.gameplay.play() ?? null
    if (this.musicSoundId != null) {
      this.sounds.gameplay.fade(0, this.musicVolume, 700, this.musicSoundId)
    }
  }
  stopGameplayMusic() {
    this.gameMusicPaused = false
    this.clearMusicResumeVerifyTimer()
    if (this.paymentFadeTimeout) {
      clearTimeout(this.paymentFadeTimeout)
      this.paymentFadeTimeout = null
    }
    this.clearMusicCrossfadeTimeout()
    if (this.sounds.gameplay) {
      this.sounds.gameplay.stop()
    }
    if (this.sounds.stage2) {
      this.sounds.stage2.stop()
    }
    this.musicSoundId = null
    this.stage2MusicSoundId = null
    this.activeMusicTrack = "gameplay"
  }
  /** Pause active gameplay music without resetting position (for game pause menu) */
  pauseActiveMusic() {
    this.initialize()
    if (this.isMuted) return
    this.gameMusicPaused = true
    this.pausedMusicTrack = this.activeMusicTrack
    this.musicPausedWithoutInstanceId = false
    const sound = this.getActiveMusicHowl()
    const id = this.getActiveMusicSoundId()
    this.pausedMusicSoundId = id
    if (sound) {
      if (id != null) {
        sound.pause(id)
      } else if (sound.playing()) {
        sound.pause()
        this.musicPausedWithoutInstanceId = true
      }
    }
    const completeVoice = this.sounds.stageOneCompleteVoice
    if (completeVoice?.playing()) {
      completeVoice.pause()
      this.stageOneCompleteVoiceWasPaused = true
    }
    const stageTwoVoice = this.sounds.stageTwoGoVoice
    if (stageTwoVoice?.playing()) {
      stageTwoVoice.pause()
      this.stageTwoGoVoiceWasPaused = true
    }
    const getReadyVoice = this.sounds.stage2GetReadyVoice
    if (getReadyVoice?.playing()) {
      getReadyVoice.pause()
      this.stage2GetReadyVoiceWasPaused = true
    }
    const endingVoice = this.sounds.endingNarration
    if (endingVoice?.playing()) {
      endingVoice.pause()
      this.endingNarrationWasPaused = true
    }
  }
  /** Resume music from the same position after unpause */
  resumeActiveMusic() {
    this.initialize()
    if (this.isMuted) {
      this.gameMusicPaused = false
      return
    }
    void this.performResumeActiveMusic()
  }
  /** At 300π: fade out Stage 1 only; Stage 2 MP3 starts after "STAGE 2 GO!" voice */
  fadeOutStage1MusicForPhase2() {
    this.initialize()
    if (this.isMuted) return
    this.clearMusicCrossfadeTimeout()
    this.sounds.stage2?.stop()
    this.stage2MusicSoundId = null
    const fadeMs = 2200
    if (!this.sounds.gameplay?.playing()) {
      this.sounds.gameplay?.stop()
      this.musicSoundId = null
      return
    }
    const id = this.musicSoundId ?? undefined
    const vol =
      id != null
        ? (this.sounds.gameplay.volume(id) as number)
        : typeof this.sounds.gameplay.volume() === "number"
          ? (this.sounds.gameplay.volume() as number)
          : this.musicVolume
    this.sounds.gameplay.fade(vol, 0, fadeMs, id)
    this.musicCrossfadeTimeout = setTimeout(() => {
      this.sounds.gameplay?.stop(id)
      if (this.musicSoundId === id) this.musicSoundId = null
      this.musicCrossfadeTimeout = null
    }, fadeMs + 100)
  }
  /** Smooth crossfade into Stage 2 MP3 (after announcer voice) */
  crossfadeToStage2Music() {
    this.initialize()
    if (this.isMuted || !this.sounds.stage2) return
    void this.ensureAudioContextRunning()
    this.clearMusicCrossfadeTimeout()
    this.activeMusicTrack = "stage2"
    const fadeMs = 2200
    const fadeOutStage1 = () => {
      if (!this.sounds.gameplay?.playing()) {
        this.sounds.gameplay?.stop()
        this.musicSoundId = null
        return
      }
      const id = this.musicSoundId ?? undefined
      const vol =
        id != null
          ? (this.sounds.gameplay.volume(id) as number)
          : typeof this.sounds.gameplay.volume() === "number"
            ? (this.sounds.gameplay.volume() as number)
            : this.musicVolume
      this.sounds.gameplay.fade(vol, 0, fadeMs, id)
      this.musicCrossfadeTimeout = setTimeout(() => {
        this.sounds.gameplay?.stop(id)
        if (this.musicSoundId === id) this.musicSoundId = null
        this.musicCrossfadeTimeout = null
      }, fadeMs + 100)
    }
    const beginStage2 = () => {
      if (!this.sounds.stage2 || this.isMuted) return
      this.sounds.stage2.stop()
      this.stage2MusicRate = 1.0
      this.sounds.stage2.rate(1.0)
      this.stage2MusicSoundId = this.sounds.stage2.play() ?? null
      if (this.stage2MusicSoundId != null) {
        this.sounds.stage2.volume(0, this.stage2MusicSoundId)
        this.sounds.stage2.fade(0, this.musicVolume, fadeMs, this.stage2MusicSoundId)
      }
    }
    fadeOutStage1()
    const state = this.sounds.stage2.state()
    if (state === "loaded") {
      beginStage2()
    } else {
      this.sounds.stage2.once("load", beginStage2)
      this.sounds.stage2.once("loaderror", beginStage2)
      this.sounds.stage2.load()
    }
  }
  /** Return to Stage 1 melody (menu / new game) */
  crossfadeToStage1Music() {
    this.initialize()
    if (this.isMuted || !this.sounds.gameplay) return
    this.clearMusicCrossfadeTimeout()
    this.activeMusicTrack = "gameplay"
    const fadeMs = 1600
    if (this.sounds.stage2?.playing()) {
      const id = this.stage2MusicSoundId ?? undefined
      const vol =
        typeof this.sounds.stage2.volume() === "number"
          ? (this.sounds.stage2.volume() as number)
          : this.musicVolume
      this.sounds.stage2.fade(vol, 0, fadeMs, id)
      this.musicCrossfadeTimeout = setTimeout(() => {
        this.sounds.stage2?.stop(id)
        if (this.stage2MusicSoundId === id) this.stage2MusicSoundId = null
      }, fadeMs + 80)
    }
    this.currentMusicRate = 1.0
    this.sounds.gameplay.rate(1.0)
    this.musicSoundId = this.sounds.gameplay.play() ?? null
    if (this.musicSoundId != null) {
      this.sounds.gameplay.volume(0)
      this.sounds.gameplay.fade(0, this.musicVolume, fadeMs, this.musicSoundId)
    }
  }
  /** Stage 2 MP3 loop — fades in after "STAGE 2 GO!" voice ends */
  playStage2SoundtrackLoop() {
    this.crossfadeToStage2Music()
  }
  ensureStage2MusicPlaying() {
    this.initialize()
    if (this.isMuted || !this.sounds.stage2) return
    this.activeMusicTrack = "stage2"
    if (this.sounds.stage2.playing()) {
      const id = this.stage2MusicSoundId ?? undefined
      const vol =
        typeof this.sounds.stage2.volume() === "number"
          ? (this.sounds.stage2.volume() as number)
          : this.musicVolume
      if (vol < this.musicVolume * 0.5) {
        this.sounds.stage2.fade(vol, this.musicVolume, 800, id)
      }
      return
    }
    this.stage2MusicSoundId = this.sounds.stage2.play() ?? null
    if (this.stage2MusicSoundId != null) {
      this.sounds.stage2.volume(0)
      this.sounds.stage2.fade(0, this.musicVolume, 900, this.stage2MusicSoundId)
    }
  }
  /** Smooth fade for Pi payment sheet ? keeps countdown/GO SFX clear */
  fadeOutMusicForPayment(): Promise<void> {
    this.initialize()
    return new Promise((resolve) => {
      if (this.paymentFadeTimeout) {
        clearTimeout(this.paymentFadeTimeout)
        this.paymentFadeTimeout = null
      }
      if (this.isMuted) {
        this.stopGameplayMusic()
        resolve()
        return
      }
      const sound = this.getActiveMusicHowl()
      if (!sound?.playing()) {
        this.stopGameplayMusic()
        resolve()
        return
      }
      const id = this.getActiveMusicSoundId() ?? sound.play()
      const currentVol =
        typeof sound.volume() === "number" ? (sound.volume() as number) : this.musicVolume
      sound.fade(currentVol, 0, 500, id)
      this.paymentFadeTimeout = setTimeout(() => {
        sound.stop(id)
        if (this.activeMusicTrack === "stage2") {
          this.stage2MusicSoundId = null
        } else {
          this.musicSoundId = null
        }
        this.paymentFadeTimeout = null
        resolve()
      }, 520)
    })
  }
  playClick() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.click && this.canPlay("click")) {
      this.sounds.click.play()
    }
  }
  playShoot() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.shoot && this.canPlay("shoot")) {
      this.sounds.shoot.play()
    }
  }
  playCollect(coinSound: HeroCoinSoundVariant = "default") {
    this.preparePlayback()
    const howl =
      coinSound === "space" ? this.sounds.collectSpace : this.sounds.collect
    if (!this.isMuted && howl && this.canPlay("collect")) {
      const now = Date.now()
      // If coin collected within 800ms of last one, increase pitch
      if (now - this.lastCoinTime < 800) {
        this.consecutiveCoins = Math.min(this.consecutiveCoins + 1, 12)
      } else {
        this.consecutiveCoins = 0
      }
      this.lastCoinTime = now
      // Calculate pitch: starts at 1.0, increases by ~0.08 per consecutive coin
      // Max pitch around 2.0 for a satisfying rising scale
      const pitch = 1.0 + (this.consecutiveCoins * 0.08)
      howl.rate(pitch)
      howl.play()
    }
  }
  // Reset consecutive coin counter (call when player gets hit or game resets)
  resetCoinStreak() {
    this.consecutiveCoins = 0
  }
  playImpact() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.impact && this.canPlay("impact")) {
      this.sounds.impact.play()
      // Reset coin streak when hit
      this.resetCoinStreak()
    }
  }
  playMove() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.move && this.canPlay("move")) {
      this.sounds.move.play()
    }
  }
  playHeart() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.heart && this.canPlay("heart")) {
      this.sounds.heart.play()
    }
  }
  playShield() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.shield && this.canPlay("shield")) {
      this.sounds.shield.play()
    }
  }
  playThunder() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.thunder && this.canPlay("thunder")) {
      this.sounds.thunder.play()
    }
  }
  /** Phase 2 cinematic ? not throttled */
  playThunderCinematic() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.thunder) {
      this.sounds.thunder.volume(this.effectsVolume * 0.85)
      this.sounds.thunder.play()
    }
  }
  /** Keep Stage 1 melody during Stage 2 cinematic pause */
  ensureGameplayMusicPlaying() {
    this.initialize()
    if (this.isMuted) return
    if (this.activeMusicTrack === "stage2") {
      this.ensureStage2MusicPlaying()
      return
    }
    if (!this.sounds.gameplay) return
    if (this.sounds.gameplay.playing()) {
      const id = this.musicSoundId ?? undefined
      const vol =
        typeof this.sounds.gameplay.volume() === "number"
          ? (this.sounds.gameplay.volume() as number)
          : this.musicVolume
      if (vol < this.musicVolume * 0.5) {
        this.sounds.gameplay.fade(vol, this.musicVolume, 800, id)
      }
      return
    }
    this.playGameplayMusic()
  }
  playDifficultyUp() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.difficultyUp && this.canPlay("difficultyUp")) {
      this.sounds.difficultyUp.play()
    }
  }
  playBonusReward() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.bonusReward && this.canPlay("bonusReward")) {
      this.sounds.bonusReward.rate(1)
      this.sounds.bonusReward.play()
    }
  }
  playPimimiUnlockReward() {
    this.preparePlayback()
    if (!this.isMuted && this.sounds.pimimiUnlock && this.canPlay("pimimiUnlock")) {
      this.sounds.pimimiUnlock.rate(1)
      this.sounds.pimimiUnlock.play()
    }
  }
  /** Arcade "ti" ? step 5..1, slightly higher pitch as countdown nears GO */
  playCountdownTick(step: number) {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.countdownTick) return
    const clamped = Math.max(1, Math.min(5, step))
    const rate = 1 + (5 - clamped) * 0.045
    this.sounds.countdownTick.rate(rate)
    this.sounds.countdownTick.play()
  }
  /** Racing-style start sting when countdown hits GO */
  playCountdownGo() {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.countdownGo) return
    this.sounds.countdownGo.stop()
    this.sounds.countdownGo.rate(1)
    this.sounds.countdownGo.play()
  }
  /** Announcer "Stage One Complete" — once per Stage 1 victory cinematic at 300π. */
  private duckActiveMusicForVoice(duckMultiplier = 0.16) {
    const sound = this.getActiveMusicHowl()
    const id = this.getActiveMusicSoundId()
    if (!sound || !this.isMusicAudible(sound, id)) return
    const currentVol =
      id != null
        ? (sound.volume(id) as number)
        : typeof sound.volume() === "number"
          ? (sound.volume() as number)
          : this.musicVolume
    this.musicVolumeBeforeVoiceDuck = currentVol
    if (id != null) {
      sound.fade(currentVol, this.musicVolume * duckMultiplier, 350, id)
    } else {
      sound.fade(currentVol, this.musicVolume * duckMultiplier, 350)
    }
  }
  private restoreMusicAfterVoiceDuck() {
    if (this.musicVolumeBeforeVoiceDuck == null) return
    const sound = this.getActiveMusicHowl()
    const id = this.getActiveMusicSoundId()
    const target = this.musicVolumeBeforeVoiceDuck
    this.musicVolumeBeforeVoiceDuck = null
    if (!sound || this.isMuted) return
    const currentVol =
      id != null
        ? (sound.volume(id) as number)
        : typeof sound.volume() === "number"
          ? (sound.volume() as number)
          : target
    if (id != null) {
      sound.fade(currentVol, target, 500, id)
    } else {
      sound.fade(currentVol, target, 500)
    }
  }
  private clearStageOneCompleteVoiceFallback() {
    if (this.stageOneCompleteVoiceFallbackTimer) {
      clearTimeout(this.stageOneCompleteVoiceFallbackTimer)
      this.stageOneCompleteVoiceFallbackTimer = null
    }
  }
  /** Preload announcer voice lines before gameplay (mobile-safe). */
  preloadVoiceLines() {
    this.initialize()
    this.sounds.stageOneGoVoice?.load()
    this.sounds.stageOneCompleteVoice?.load()
    this.sounds.stageTwoGoVoice?.load()
    this.sounds.stage2GetReadyVoice?.load()
    this.sounds.stage2?.load()
    this.sounds.endingNarration?.load()
  }
  playStageOneCompleteVoice() {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.stageOneCompleteVoice) return
    if (this.stageOneCompleteVoicePlayed) return
    this.stageOneCompleteVoicePlayed = true
    const voice = this.sounds.stageOneCompleteVoice
    voice.stop()
    voice.off("end")
    this.clearStageOneCompleteVoiceFallback()
    this.duckActiveMusicForVoice()
    let voiceFinished = false
    const finishVoice = () => {
      if (voiceFinished) return
      voiceFinished = true
      voice.off("end", finishVoice)
      this.clearStageOneCompleteVoiceFallback()
      this.stageOneCompleteVoiceId = null
      this.restoreMusicAfterVoiceDuck()
    }
    voice.on("end", finishVoice)
    void this.ensureAudioContextRunning().then(() => {
      if (this.isMuted) {
        finishVoice()
        return
      }
      this.stageOneCompleteVoiceId = voice.play() ?? null
    })
    this.stageOneCompleteVoiceFallbackTimer = window.setTimeout(finishVoice, 8000)
  }
  stopStageOneCompleteVoice() {
    this.clearStageOneCompleteVoiceFallback()
    const voice = this.sounds.stageOneCompleteVoice
    if (voice) {
      voice.off("end")
      voice.stop()
    }
    this.stageOneCompleteVoiceId = null
    this.stageOneCompleteVoiceWasPaused = false
    this.restoreMusicAfterVoiceDuck()
  }
  resetStageOneCompleteVoice() {
    this.stageOneCompleteVoicePlayed = false
    this.stopStageOneCompleteVoice()
  }
  private clearStageTwoGoVoiceFallback() {
    if (this.stageTwoGoVoiceFallbackTimer) {
      clearTimeout(this.stageTwoGoVoiceFallbackTimer)
      this.stageTwoGoVoiceFallbackTimer = null
    }
  }
  /** Announcer "STAGE TWO... GO!" — once when Stage 2 gameplay begins. */
  playStageTwoGoVoice() {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.stageTwoGoVoice) return
    if (this.stageTwoGoVoicePlayed) return
    this.stageTwoGoVoicePlayed = true
    const voice = this.sounds.stageTwoGoVoice
    voice.stop()
    voice.off("end")
    this.clearStageTwoGoVoiceFallback()
    let voiceFinished = false
    const finishVoice = () => {
      if (voiceFinished) return
      voiceFinished = true
      voice.off("end", finishVoice)
      this.clearStageTwoGoVoiceFallback()
      this.stageTwoGoVoiceId = null
      this.musicVolumeBeforeVoiceDuck = null
      if (!this.isMuted) {
        this.crossfadeToStage2Music()
      }
    }
    voice.on("end", finishVoice)
    void this.ensureAudioContextRunning().then(() => {
      if (this.isMuted) {
        finishVoice()
        return
      }
      this.stageTwoGoVoiceId = voice.play() ?? null
    })
    this.stageTwoGoVoiceFallbackTimer = window.setTimeout(finishVoice, 9000)
  }
  stopStageTwoGoVoice() {
    this.clearStageTwoGoVoiceFallback()
    const voice = this.sounds.stageTwoGoVoice
    if (voice) {
      voice.off("end")
      voice.stop()
    }
    this.stageTwoGoVoiceId = null
    this.stageTwoGoVoiceWasPaused = false
    this.restoreMusicAfterVoiceDuck()
  }
  resetStageTwoGoVoice() {
    this.stageTwoGoVoicePlayed = false
    this.stopStageTwoGoVoice()
  }
  private clearStage2GetReadyVoiceFallback() {
    if (this.stage2GetReadyVoiceFallbackTimer) {
      clearTimeout(this.stage2GetReadyVoiceFallbackTimer)
      this.stage2GetReadyVoiceFallbackTimer = null
    }
  }
  /** "GET READY FOR STAGE 2" announcer — drives cinematic timing after Stage 1 complete. */
  playStage2GetReadyVoice(onEnd: () => void) {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.stage2GetReadyVoice) {
      onEnd()
      return
    }
    if (this.stage2GetReadyVoicePlayed) {
      onEnd()
      return
    }
    this.stage2GetReadyVoicePlayed = true
    this.stage2GetReadyVoiceEndCallback = onEnd
    const voice = this.sounds.stage2GetReadyVoice
    voice.stop()
    voice.off("end")
    this.clearStage2GetReadyVoiceFallback()
    let voiceFinished = false
    const finishVoice = () => {
      if (voiceFinished) return
      voiceFinished = true
      voice.off("end", finishVoice)
      this.clearStage2GetReadyVoiceFallback()
      this.stage2GetReadyVoiceId = null
      const cb = this.stage2GetReadyVoiceEndCallback
      this.stage2GetReadyVoiceEndCallback = null
      cb?.()
    }
    voice.on("end", finishVoice)
    void this.ensureAudioContextRunning().then(() => {
      if (this.isMuted) {
        finishVoice()
        return
      }
      this.stage2GetReadyVoiceId = voice.play() ?? null
    })
    const durationSec = voice.duration()
    const fallbackMs =
      typeof durationSec === "number" && durationSec > 0
        ? Math.ceil(durationSec * 1000) + 400
        : STAGE2_GET_READY_VOICE_FALLBACK_MS
    this.stage2GetReadyVoiceFallbackTimer = window.setTimeout(finishVoice, fallbackMs)
  }
  stopStage2GetReadyVoice() {
    this.clearStage2GetReadyVoiceFallback()
    const voice = this.sounds.stage2GetReadyVoice
    if (voice) {
      voice.off("end")
      voice.stop()
    }
    this.stage2GetReadyVoiceId = null
    this.stage2GetReadyVoiceWasPaused = false
    this.stage2GetReadyVoiceEndCallback = null
  }
  resetStage2GetReadyVoice() {
    this.stage2GetReadyVoicePlayed = false
    this.stopStage2GetReadyVoice()
  }
  /** Victory ending narration at 500 coins — main emotional soundtrack. */
  playEndingNarration() {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.endingNarration) return
    if (this.endingNarrationPlayed) return
    this.endingNarrationPlayed = true
    const music = this.getActiveMusicHowl()
    const musicId = this.getActiveMusicSoundId()
    if (music?.playing()) {
      const vol =
        musicId != null
          ? (music.volume(musicId) as number)
          : typeof music.volume() === "number"
            ? (music.volume() as number)
            : this.musicVolume
      if (musicId != null) {
        music.fade(vol, 0, 1200, musicId)
        window.setTimeout(() => {
          music.stop(musicId)
          if (this.getActiveMusicSoundId() === musicId) {
            if (this.activeMusicTrack === "stage2") this.stage2MusicSoundId = null
            else this.musicSoundId = null
          }
        }, 1250)
      } else {
        music.fade(vol, 0, 1200)
        window.setTimeout(() => music.stop(), 1250)
      }
    }
    const voice = this.sounds.endingNarration
    voice.stop()
    voice.off("end")
    voice.volume(this.effectsVolume * ENDING_NARRATION_VOLUME)
    const startNarration = () => {
      if (this.isMuted) return
      this.endingNarrationId = voice.play() ?? null
    }
    void this.ensureAudioContextRunning().then(() => {
      if (voice.state() === "loaded") {
        startNarration()
        return
      }
      voice.once("load", startNarration)
      voice.once("loaderror", () => {
        voice.load()
        voice.once("load", startNarration)
      })
      if (voice.state() === "unloaded") voice.load()
    })
  }
  stopEndingNarration() {
    const voice = this.sounds.endingNarration
    if (voice) {
      voice.off("end")
      voice.stop()
    }
    this.endingNarrationId = null
    this.endingNarrationWasPaused = false
  }
  resetEndingNarration() {
    this.endingNarrationPlayed = false
    this.stopEndingNarration()
  }
  /** Announcer "STAGE ONE... GO!" — plays once right after countdown 0 (keeps GO sting). */
  playStageOneGoVoice() {
    this.preparePlayback()
    if (this.isMuted || !this.sounds.stageOneGoVoice) return
    this.sounds.stageOneGoVoice.stop()
    window.setTimeout(() => {
      if (this.isMuted || !this.sounds.stageOneGoVoice) return
      this.sounds.stageOneGoVoice.play()
    }, 150)
  }
  stopStageOneGoVoice() {
    if (this.stageOneGoVoiceFallbackTimer) {
      clearTimeout(this.stageOneGoVoiceFallbackTimer)
      this.stageOneGoVoiceFallbackTimer = null
    }
    const voice = this.sounds.stageOneGoVoice
    if (voice) {
      voice.off("end")
      voice.off("play")
      voice.stop()
    }
  }
  /** Start gameplay music after announcer finishes so voice stays clear. */
  playGameplayMusicAfterStartVoice() {
    this.initialize()
    if (this.isMuted) {
      this.playGameplayMusic()
      return
    }
    const voice = this.sounds.stageOneGoVoice
    if (!voice) {
      this.playGameplayMusic()
      return
    }
    if (this.stageOneGoVoiceFallbackTimer) {
      clearTimeout(this.stageOneGoVoiceFallbackTimer)
      this.stageOneGoVoiceFallbackTimer = null
    }
    const startMusic = () => {
      if (this.stageOneGoVoiceFallbackTimer) {
        clearTimeout(this.stageOneGoVoiceFallbackTimer)
        this.stageOneGoVoiceFallbackTimer = null
      }
      voice.off("end", startMusic)
      voice.off("play", onVoicePlay)
      this.playGameplayMusic()
    }
    const onVoicePlay = () => {
      voice.off("play", onVoicePlay)
      voice.on("end", startMusic)
    }
    if (voice.playing()) {
      voice.on("end", startMusic)
    } else {
      voice.on("play", onVoicePlay)
      voice.on("end", startMusic)
    }
    this.stageOneGoVoiceFallbackTimer = window.setTimeout(startMusic, 5000)
  }
  // Update music playback rate based on score for intensity
  updateMusicIntensity(score: number) {
    const track = this.getActiveMusicHowl()
    if (!track) return
    const tier = getDifficultyTier(score)
    const progress = Math.min(tier / 12, 1)
    const targetRate = 1.0 + progress * 0.08
    if (this.activeMusicTrack === "stage2") {
      if (Math.abs(this.stage2MusicRate - targetRate) > 0.002) {
        this.stage2MusicRate += (targetRate - this.stage2MusicRate) * 0.03
        track.rate(this.stage2MusicRate)
      }
      return
    }
    if (Math.abs(this.currentMusicRate - targetRate) > 0.002) {
      this.currentMusicRate = this.currentMusicRate + (targetRate - this.currentMusicRate) * 0.03
      track.rate(this.currentMusicRate)
    }
  }
  // Reset music rate
  resetMusicIntensity() {
    this.currentMusicRate = 1.0
    this.stage2MusicRate = 1.0
    if (this.sounds.gameplay) {
      this.sounds.gameplay.rate(1.0)
    }
    if (this.sounds.stage2) {
      this.sounds.stage2.rate(1.0)
    }
  }
  setMuted(muted: boolean) {
    this.isMuted = muted
    Howler.mute(muted)
    if (muted) {
      this.stopIntroMusic()
      this.stopGameplayMusic()
    }
  }
  getMuted() {
    return this.isMuted
  }
  cleanup() {
    Object.values(this.sounds).forEach((sound) => {
      sound.unload()
    })
    this.sounds = {}
    this.isInitialized = false
    this.consecutiveCoins = 0
    this.currentMusicRate = 1.0
    this.stage2MusicRate = 1.0
    this.activeMusicTrack = "gameplay"
  }
}
// Singleton audio manager
let audioManagerInstance: GameAudioManager | null = null
function getAudioManager(): GameAudioManager {
  if (!audioManagerInstance) {
    audioManagerInstance = new GameAudioManager()
  }
  return audioManagerInstance
}
// Types
type GameState = "start" | "playing" | "paused" | "gameover"
type Character =
  | "pibob"
  | "pibobspace"
  | "pibobelegant"
  | "pilily"
  | "pililysport"
  | "pililygolden"
  | "pimimi"
const PIBOB_SPACE_IMAGE = "/start-screen-pibob-space.png"
const PIBOB_ELEGANT_IMAGE = "/start-screen-pibob-elegant.png"
const PILILY_SPORT_IMAGE = "/start-screen-pilily-sport.png"
const PILILY_GOLDEN_IMAGE = "/start-screen-pilily-golden.png"
const characters: { id: Character; name: string; image: string }[] = [
  {
    id: "pibob",
    name: "PiBob",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0420-Gupzu2QXRrbqrWRQYkYvRLgBaS3uws.png",
  },
  {
    id: "pibobspace",
    name: "PiBob Space",
    image: PIBOB_SPACE_IMAGE,
  },
  {
    id: "pibobelegant",
    name: "PiBob Elegant",
    image: PIBOB_ELEGANT_IMAGE,
  },
  {
    id: "pilily",
    name: "PiLily",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0421-uX2exehZZ679SteJCWOVtseaQLNaSB.png",
  },
  {
    id: "pililysport",
    name: "PiLily Sport",
    image: PILILY_SPORT_IMAGE,
  },
  {
    id: "pililygolden",
    name: "Golden PiLily",
    image: PILILY_GOLDEN_IMAGE,
  },
  {
    id: "pimimi",
    name: "Pimimi",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0424-pfHOz2cIwDvfqCW7rliylr3wzZ7B5p.png",
  },
]
const enemies = {
  pidark: {
    name: "PiDark",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0419-0fxG881jROqblnD2Q10BSDTt3ytSrt.png",
  },
  pibandit: {
    name: "PiBandit",
    image: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0422-FBlfI9ZMARr9KMLg7TjImhHsLfFw05.png",
  },
}
interface Coin {
  id: number
  x: number
  y: number
  speed: number
  rotation: number
}
interface Enemy {
  id: number
  type: "pidark" | "pibandit"
  x: number
  direction: number
  isShooting: boolean
}
interface Projectile {
  id: number
  type: "green_orb" | "red_spike"
  enemyId: number
  x: number
  y: number
  speedX: number
  speedY: number
  hasHit: boolean
}
interface HeartPickup {
  id: number
  x: number
  y: number
  speed: number
}
interface ShieldPickup {
  id: number
  x: number
  y: number
  speed: number
}
interface BonusPackage {
  id: number
  x: number
  y: number
  speed: number
  spawnTime: number
  tier: "normal" | "big"
  reward: number
}
interface RewardPopup {
  id: number
  x: number
  y: number
  label: string
  variant: "normal" | "big"
}
interface FlyingBird {
  id: number
  y: number
  startX: number
  direction: 1 | -1
  speed: number
  size: number
}
/** Difficulty tier increases every 25 Pi coins ? scales speed & timing only, never projectile count */
const COINS_PER_DIFFICULTY_TIER = 25
const MAX_DIFFICULTY_TIER = 24
/**
 * Stage 2 difficulty curve: total score maps to Stage-1-equivalent pressure.
 * 300? (Stage 2 start) ? 100? intensity; 500? ? 300? ? smooth ramp, not a reset to tier 0.
 */
const STAGE2_DIFFICULTY_BASE = 100
/** Stage 2 special ricochets after familiar post-100 patterns (keeps opening readable). */
const STAGE2_RICOCHET_MIN_EFFECTIVE = 215
function getEffectiveGameplayScore(score: number, stage2Active: boolean): number {
  if (!stage2Active) return score
  return Math.max(STAGE2_DIFFICULTY_BASE, score - PHASE2_SCORE + STAGE2_DIFFICULTY_BASE)
}
function getDifficultyTier(score: number): number {
  return Math.floor(Math.max(0, score) / COINS_PER_DIFFICULTY_TIER)
}
function getDifficultyParams(score: number) {
  const tier = Math.min(getDifficultyTier(score), MAX_DIFFICULTY_TIER)
  return {
    tier,
    spawnIntervalMs: Math.max(520, 980 - tier * 22),
    speedMultiplier: Math.min(1.48, 1 + tier * 0.035),
    diagonalChance: Math.min(0.32, tier * 0.035),
    enemyMoveMultiplier: Math.min(1.38, 1 + tier * 0.028),
    aimStrength: Math.min(0.5, 0.2 + tier * 0.015),
  }
}
type EnemyShotStyle = "normal" | "side" | "straight" | "diagonal" | "phase2_ricochet"
const PIMIMI_UNLOCK_SCORE = 200
const PIBOB_SPACE_UNLOCK_SCORE = 300
const PIBOB_ELEGANT_UNLOCK_SCORE = 500
const PHASE2_SCORE = 300
const PIMIMI_UNLOCK_STORAGE_KEY = "pi-adventures-unlocks-v1"
const PIBOB_SPACE_UNLOCK_STORAGE_KEY = "pi-adventures-pibob-space-unlocks-v1"
const PIBOB_ELEGANT_UNLOCK_STORAGE_KEY = "pi-adventures-pibob-elegant-unlocks-v1"
const PILILY_SPORT_UNLOCK_STORAGE_KEY = "pi-adventures-pilily-sport-unlocks-v1"
const PILILY_GOLDEN_UNLOCK_STORAGE_KEY = "pi-adventures-pilily-golden-unlocks-v1"
const PIMIMI_UNLOCK_POPUP_MS = 1800
const PIBOB_SPACE_UNLOCK_POPUP_MS = 1800
const PIBOB_ELEGANT_UNLOCK_POPUP_MS = 4000
const PILILY_SPORT_UNLOCK_POPUP_MS = 1800
const PILILY_GOLDEN_UNLOCK_POPUP_MS = 4000
const VICTORY_THANK_YOU_POPUP_MS = 4000
const PHASE2_TRANSITION_MS = 12000
const PHASE2_TEXT_GET_READY_MS = 4000
const PHASE2_BG_SWAP_MS = 10000
const PHASE2_FADE_OUT_MS = 800
const STAGE1_BACKGROUND_URL =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0339-OpZnv73qFruOKhLEcmF5BzWXqmPYpJ.png"
const STAGE2_BACKGROUND_URL = "/background-stage2.png"
/** Identical framing for Stage 1 & 2 — same ground crop and playfield feel */
const GAMEPLAY_BACKGROUND_STYLE: CSSProperties = {
  backgroundSize: "cover",
  backgroundPosition: "center bottom",
  backgroundRepeat: "no-repeat",
}
/** Stage 2 art is wider; zoom to match Stage 1 ground scale (visual only) */
const STAGE2_BACKGROUND_STYLE: CSSProperties = {
  ...GAMEPLAY_BACKGROUND_STYLE,
  backgroundPosition: "center 88%",
}
/** Custom Stage 2 BGM (loops); Stage 1 stays procedural WAV */
const STAGE2_MUSIC_URL = "/stage2-soundtrack.mp3"
const STAGE_ONE_GO_VOICE_URL = "/stage-one-go.mp3"
const STAGE_ONE_COMPLETE_VOICE_URL = "/stage-one-complete.mp3"
const STAGE_ONE_COMPLETE_VOICE_VOLUME = 0.85
const STAGE_TWO_GO_VOICE_URL = "/stage-two-go.mp3"
const STAGE_TWO_GO_VOICE_VOLUME = 0.85
const STAGE2_GET_READY_VOICE_URL = "/stage2-get-ready.mp3"
const STAGE2_GET_READY_VOICE_VOLUME = 0.85
const STAGE2_GET_READY_VOICE_FALLBACK_MS = 45000
const ENDING_NARRATION_URL = "/ending-narration.mp3"
const ENDING_NARRATION_VOLUME = 1
const VICTORY_END_SCORE = 500
const ENDING_GAMEPLAY_FADE_MS = 900
const POST100_SCORE = 100
const POST100_STRAIGHT_ONLY_UNTIL = 160
const POST100_SINGLE_ADVANCED_UNTIL = 200
const POST100_PIDARK_WIDE_ANGLE_FROM = 200
const POST100_LATE_SPEED_FROM = 270
const POST100_LATE_SPEED_BONUS = 1.07
const POST100_SHOT_POLL_MS = 70
const POST100_MIN_GAP_MS = 900
const POST100_MAX_ACTIVE_PER_ENEMY = 2
const BONUS_PACKAGE_SPAWN_MAX_SCORE = 480
const BONUS_PACKAGE_COIN_INTERVAL = 50
const BONUS_PACKAGE_REWARD = 5
const BONUS_PACKAGE_LIFETIME_MS = 11000
const MAX_ACTIVE_BONUS_PACKAGES = 1
const BIG_BONUS_MILESTONES = [250, 450] as const
const BIG_BONUS_REWARD = 10
const BIG_BONUS_LIFETIME_MS = 14000
function createBonusPackage(tier: "normal" | "big"): BonusPackage {
  return {
    id: Date.now() + Math.random() + (tier === "big" ? 8888 : 7777),
    x: Math.random() * 70 + 15,
    y: -6,
    speed: tier === "big" ? 0.24 + Math.random() * 0.05 : 0.26 + Math.random() * 0.06,
    spawnTime: Date.now(),
    tier,
    reward: tier === "big" ? BIG_BONUS_REWARD : BONUS_PACKAGE_REWARD,
  }
}
/** Side / diagonal mix for post-100 advanced tiers */
function pickPost100AdvancedStyle(): EnemyShotStyle {
  return Math.random() < 0.55 ? "side" : "diagonal"
}
/** Single-bullet style while drifting ? score 100+ only */
function pickPost100ShotStyle(score: number, enemyId: 1 | 2): EnemyShotStyle {
  // 100?159: both enemies ? straight / horizontal only
  if (score < POST100_STRAIGHT_ONLY_UNTIL) {
    return "straight"
  }
  // 160?199: PiDark straight, PiBandit mixes side / diagonal
  if (score < POST100_SINGLE_ADVANCED_UNTIL) {
    if (enemyId === 1) return "straight"
    return pickPost100AdvancedStyle()
  }
  // 200+: both may alternate straight with side / diagonal
  const roll = Math.random()
  if (roll < 0.42) return "straight"
  return pickPost100AdvancedStyle()
}
/** Phase 2 weapon ? wall-aimed ricochets mixed with familiar angles */
function pickPhase2ShotStyle(enemyId: 1 | 2): EnemyShotStyle {
  const roll = Math.random()
  if (roll < 0.38) return "phase2_ricochet"
  if (roll < 0.58) return "straight"
  if (roll < 0.82) return enemyId === 1 ? "diagonal" : "side"
  return "side"
}
function pickMovingShotStyle(
  score: number,
  enemyId: 1 | 2,
  stage2Active: boolean
): EnemyShotStyle {
  const effectiveScore = getEffectiveGameplayScore(score, stage2Active)
  if (stage2Active && effectiveScore >= STAGE2_RICOCHET_MIN_EFFECTIVE) {
    return pickPhase2ShotStyle(enemyId)
  }
  if (effectiveScore >= POST100_SCORE) return pickPost100ShotStyle(effectiveScore, enemyId)
  return "normal"
}
/** Bullet count & trajectory by score — one bullet per enemy until tier 3 */
function getShootingParams(score: number, enemyId: 1 | 2, patternEnemy: 1 | 2) {
  if (score < 25) {
    return { bulletCount: 1, shotStyle: "normal" as EnemyShotStyle }
  }
  if (score < 50) {
    return {
      bulletCount: 1,
      shotStyle: (enemyId === patternEnemy ? "side" : "straight") as EnemyShotStyle,
    }
  }
  if (score < 75) {
    return {
      bulletCount: enemyId === patternEnemy ? 2 : 1,
      shotStyle: "normal" as EnemyShotStyle,
    }
  }
  return { bulletCount: 2, shotStyle: "normal" as EnemyShotStyle }
}
/** After 100 coins: +4% bullet speed per 25 coins (patterns unchanged) */
function getPost100BulletSpeedMultiplier(score: number): number {
  if (score < 100) return 1
  const tiersAfter100 = Math.floor((score - 100) / 25)
  let multiplier = 1 + tiersAfter100 * 0.04
  if (score >= POST100_LATE_SPEED_FROM) {
    multiplier *= POST100_LATE_SPEED_BONUS
  }
  return multiplier
}
function buildProjectileVolley(
  enemyId: 1 | 2,
  bulletCount: number,
  originX: number,
  type: "green_orb" | "red_spike",
  baseSpeedY: number,
  playerX: number,
  idSeed: number,
  shotStyle: EnemyShotStyle,
  score?: number
): Projectile[] {
  const projectiles: Projectile[] = []
  const playerDir = playerX > originX ? 1 : -1
  const widePiDarkAngles =
    score !== undefined &&
    score >= POST100_PIDARK_WIDE_ANGLE_FROM &&
    enemyId === 1 &&
    (shotStyle === "side" || shotStyle === "diagonal")
  for (let i = 0; i < bulletCount; i++) {
    let spreadX: number
    if (shotStyle === "phase2_ricochet") {
      const towardWall = originX < 50 ? -1 : 1
      spreadX = towardWall * (0.5 + Math.random() * 0.2)
    } else if (shotStyle === "straight") {
      spreadX = (Math.random() - 0.5) * 0.06
    } else if (shotStyle === "diagonal") {
      if (widePiDarkAngles) {
        const towardWall = -1
        spreadX =
          towardWall * (0.4 + Math.random() * 0.16) + playerDir * (0.06 + Math.random() * 0.06)
      } else {
        const towardPlayer = playerDir * (0.14 + Math.random() * 0.1)
        const laneBias = originX < 50 ? 0.2 + Math.random() * 0.08 : -(0.2 + Math.random() * 0.08)
        spreadX = towardPlayer + laneBias
      }
    } else if (shotStyle === "side") {
      if (widePiDarkAngles) {
        const towardWall = -1
        spreadX =
          towardWall * (0.46 + Math.random() * 0.18) + playerDir * (0.05 + Math.random() * 0.05)
      } else {
        spreadX = playerDir * (0.32 + Math.random() * 0.14)
      }
    } else if (bulletCount === 2) {
      spreadX = (i === 0 ? -0.2 : 0.2) + (Math.random() - 0.5) * 0.08
    } else {
      spreadX = (Math.random() - 0.5) * 0.22
    }
    projectiles.push({
      id: idSeed + i,
      type,
      enemyId,
      x: originX,
      y: 10,
      speedX: spreadX,
      speedY: baseSpeedY,
      hasHit: false,
    })
  }
  return projectiles
}
interface LeaderboardEntry {
  id?: string
  name: string
  score: number
  date: string
  pi_username?: string
  best_time?: number
  completion_time?: string
  created_at?: string
  selected_hero?: string
}
function mapLeaderboardRows(
  rows: {
    id?: string
    username?: string | null
    player_name?: string | null
    pi_username?: string | null
    score: number
    created_at: string
    best_time?: number | null
  }[]
): LeaderboardEntry[] {
  return rows.map((entry) => {
    const identity =
      entry.pi_username?.trim() ||
      entry.player_name?.trim() ||
      entry.username?.trim() ||
      "Anonymous"
    const bestTime =
      entry.best_time !== undefined && entry.best_time !== null
        ? normalizeBestTimeToHundredths(entry.best_time)
        : undefined
    return {
      id: entry.id,
      name: identity,
      score: entry.score,
      date: new Date(entry.created_at).toLocaleDateString(),
      pi_username: identity,
      created_at: entry.created_at,
      best_time: bestTime,
      completion_time:
        bestTime !== undefined ? formatCompletionTime(bestTime) : undefined,
    }
  })
}
interface GameStats {
  total_games: number
  total_coins: number
  best_score: number
  best_time: number | null
  current_streak: number
  best_streak: number
  pimimi_unlocked?: boolean
  pibob_space_unlocked?: boolean
  pibob_elegant_unlocked?: boolean
  pilily_sport_unlocked?: boolean
  pilily_golden_unlocked?: boolean
}
async function savePimimiUnlockToSupabase(piUsername: string): Promise<boolean> {
  try {
    const res = await fetch("/api/game-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pi_username: piUsername,
        piUsername,
        setPimimiUnlocked: true,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[GameStats] PiMimi unlock save failed:", data.error ?? res.statusText)
      if (data.debug) console.error("[GameStats]", data.debug)
      return false
    }
    console.log(`[GameStats] PiMimi unlock persisted for ${piUsername}`)
    return true
  } catch (err) {
    console.error("[GameStats] PiMimi unlock save network error:", err)
    return false
  }
}
async function savePibobSpaceUnlockToSupabase(piUsername: string): Promise<boolean> {
  try {
    const res = await fetch("/api/game-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pi_username: piUsername,
        piUsername,
        setPibobSpaceUnlocked: true,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[GameStats] PiBob Space unlock save failed:", data.error ?? res.statusText)
      if (data.debug) console.error("[GameStats]", data.debug)
      return false
    }
    console.log(`[GameStats] PiBob Space unlock persisted for ${piUsername}`)
    return true
  } catch (err) {
    console.error("[GameStats] PiBob Space unlock save network error:", err)
    return false
  }
}
async function savePibobElegantUnlockToSupabase(piUsername: string): Promise<boolean> {
  try {
    const res = await fetch("/api/game-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pi_username: piUsername,
        piUsername,
        setPibobElegantUnlocked: true,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[GameStats] PiBob Elegant unlock save failed:", data.error ?? res.statusText)
      if (data.debug) console.error("[GameStats]", data.debug)
      return false
    }
    console.log(`[GameStats] PiBob Elegant unlock persisted for ${piUsername}`)
    return true
  } catch (err) {
    console.error("[GameStats] PiBob Elegant unlock save network error:", err)
    return false
  }
}
async function savePililySportUnlockToSupabase(piUsername: string): Promise<boolean> {
  try {
    const res = await fetch("/api/game-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pi_username: piUsername,
        piUsername,
        setPililySportUnlocked: true,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[GameStats] PiLily Sport unlock save failed:", data.error ?? res.statusText)
      if (data.debug) console.error("[GameStats]", data.debug)
      return false
    }
    console.log(`[GameStats] PiLily Sport unlock persisted for ${piUsername}`)
    return true
  } catch (err) {
    console.error("[GameStats] PiLily Sport unlock save network error:", err)
    return false
  }
}
async function savePililyGoldenUnlockToSupabase(piUsername: string): Promise<boolean> {
  try {
    const res = await fetch("/api/game-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pi_username: piUsername,
        piUsername,
        setPililyGoldenUnlocked: true,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[GameStats] PiLily Golden unlock save failed:", data.error ?? res.statusText)
      if (data.debug) console.error("[GameStats]", data.debug)
      return false
    }
    console.log(`[GameStats] PiLily Golden unlock persisted for ${piUsername}`)
    return true
  } catch (err) {
    console.error("[GameStats] PiLily Golden unlock save network error:", err)
    return false
  }
}
// Fetch leaderboard from Supabase (real data only ? never cached)
async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch(`/api/leaderboard?limit=10&_=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[Leaderboard] Supabase fetch failure (client):", data.error ?? res.statusText)
      if (data.debug) console.error("[Leaderboard]", data.debug)
      return []
    }
    const rows = mapLeaderboardRows(data.leaderboard || [])
    console.log(`[Leaderboard] Supabase fetch success (client): ${rows.length} entries`)
    if (rows.length > 0) {
      console.log(
        "[Leaderboard] Top scores:",
        rows.map((r) => `${r.pi_username || "Anonymous"}-${r.score}`).join(", ")
      )
    }
    return rows
  } catch (err) {
    console.error("[Leaderboard] Supabase fetch failure (network):", err)
    return []
  }
}
// Submit score to Supabase ? returns fresh leaderboard and whether it was a new high score
async function submitScore(
  playerName: string,
  piUsername: string | undefined,
  score: number,
  gameTime: number,
  selectedHero: string,
  completionTimeCentis?: number | null
): Promise<{
  leaderboard: LeaderboardEntry[]
  isNewHighScore: boolean
  scoreUpdated: boolean
}> {
  try {
    const res = await fetch(`/api/leaderboard?_=${Date.now()}`, {
      
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
      body: JSON.stringify({
        playerName,
        pi_username: piUsername,
        score,
        gameTime,
        selectedHero,
        completionTimeCentis:
          completionTimeCentis !== undefined && completionTimeCentis !== null
            ? completionTimeCentis
            : undefined,
      }),
      credentials: "include",
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[Leaderboard] Score save failed:", data.error ?? res.statusText)
      if (data.debug) console.error("[Leaderboard]", data.debug)
      return { leaderboard: await fetchLeaderboard(), isNewHighScore: false, scoreUpdated: false }
    }
    if (data.action === "insert") {
      console.log(`[Leaderboard] Score saved: ${data.savedScore}`)
    } else if (data.action === "update") {
      console.log(`[Leaderboard] Score updated: ${data.previousScore ?? "?"} ? ${data.savedScore}`)
    } else {
      console.log(`[Leaderboard] Score unchanged (still ${data.previousScore ?? data.savedScore})`)
    }
    const leaderboard = await fetchLeaderboard()
    try {
      const statsRes = await fetch("/api/game-stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pi_username: piUsername,
          piUsername,
          score,
          coins: score,
          currentStreak: 0,
          bestStreak: 0,
          gameTime,
        }),
      })
      const statsData = await statsRes.json().catch(() => ({}))
      if (!statsRes.ok) {
        console.error("[GameStats] Save failed (client):", statsData.error ?? statsRes.statusText)
        if (statsData.debug) console.error("[GameStats]", statsData.debug)
      } else {
        console.log(`[GameStats] Saved (${statsData.action ?? "ok"}) for ${piUsername ?? playerName}`)
      }
    } catch (statsErr) {
      console.error("[GameStats] Save network error:", statsErr)
    }
    return {
      leaderboard,
      isNewHighScore: Boolean(data.isNewHighScore),
      scoreUpdated: Boolean(data.scoreUpdated),
    }
  } catch (err) {
    console.error("[Leaderboard] Score save network error:", err)
    return { leaderboard: await fetchLeaderboard(), isNewHighScore: false, scoreUpdated: false }
  }
}
// Fetch player game stats
async function fetchGameStats(piUsername: string): Promise<GameStats | null> {
  try {
    const res = await fetch(`/api/game-stats?piUsername=${encodeURIComponent(piUsername)}`)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error("[GameStats] Fetch failed (client):", data.error ?? res.statusText)
      if (data.debug) console.error("[GameStats]", data.debug)
      return null
    }
    return data.stats ?? null
  } catch (err) {
    console.error("[GameStats] Fetch network error:", err)
    return null
  }
}
/** Small sparkles orbiting the golden head glow during PiBob Elegant coin pickup. */
const ELEGANT_GLOW_SPARKLES: { dx: number; dy: number }[] = [
  { dx: -13, dy: -5 },
  { dx: 13, dy: -5 },
  { dx: -9, dy: -10 },
  { dx: 9, dy: -10 },
  { dx: 0, dy: -12 },
  { dx: -15, dy: 2 },
  { dx: 15, dy: 2 },
]

// Player character component
function PlayerCharacter({
  x,
  character,
  facingDirection,
  isHit,
  collectFeedbackKey,
  collectAnimActive,
  collectGlanceTurn,
  isPaused = false,
}: {
  x: number
  character: Character
  facingDirection: number
  isHit: boolean
  collectFeedbackKey: number
  /** True only while the coin-pickup sprite animation is playing. */
  collectAnimActive: boolean
  collectGlanceTurn: number
  isPaused?: boolean
}) {
  const charData = characters.find((c) => c.id === character) || characters[0]
  const faceScale = facingDirection
  const spacePickup = isSpacePickupTheme(character)
  const elegantPickup = isElegantPickupTheme(character)
  const coinCollectAnim = collectAnimActive ? getCoinCollectPlayerAnimation(character) : null
  const outerCollectAnim =
    coinCollectAnim && coinCollectAnim.target === "outer" ? coinCollectAnim : null
  const innerCollectAnim =
    coinCollectAnim && coinCollectAnim.target === "inner" ? coinCollectAnim : null
  const spritePresence = getPlayerSpritePresence(character)
  const isGlanceCollect = outerCollectAnim?.name === "playerCollectGlance"
  const applyMovementFlip = !outerCollectAnim && !isGlanceCollect
  const spriteStyle = playerGameplaySpriteStyle(spritePresence)
  return (
    <div
      key={collectFeedbackKey > 0 ? `player-collect-${collectFeedbackKey}` : "player-idle"}
      className="absolute w-20 h-20 z-30 pointer-events-none"
      style={{
        left: `calc(${x}% - 40px)`,
        bottom: "8px",
        ["--face" as string]: faceScale,
        ["--glance-dir" as string]: facingDirection,
        ["--glance-deg" as string]: "10deg",
        transform: applyMovementFlip ? `scaleX(${faceScale})` : undefined,
        transformOrigin: applyMovementFlip ? "center bottom" : isGlanceCollect ? "center bottom" : undefined,
        transition: playerSpriteLeftTransition(isPaused),
        willChange: isPaused ? "auto" : "left, transform",
        animation: outerCollectAnim
          ? `${outerCollectAnim.name} ${outerCollectAnim.durationSec}s ${
              isGlanceCollect ? "cubic-bezier(0.42, 0.05, 0.24, 1)" : "ease-out"
            }`
          : "none",
      }}
    >
      {elegantPickup && collectAnimActive && (
        <div
          key={`elegant-head-vfx-${collectFeedbackKey}`}
          className="absolute left-1/2 -top-2 z-[2] w-[4.75rem] h-12 -translate-x-1/2 pointer-events-none"
          aria-hidden
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 70% 65% at 50% 100%, rgba(253,224,71,0.92) 0%, rgba(251,191,36,0.45) 42%, rgba(168,85,247,0.12) 68%, transparent 88%)",
              animation: "elegantHeadGlow 0.58s ease-out forwards",
            }}
          />
          <div
            className="absolute inset-0 overflow-hidden"
            style={{
              background:
                "linear-gradient(108deg, transparent 36%, rgba(255,251,235,0.42) 47%, rgba(253,224,71,0.28) 50%, transparent 62%)",
              animation: "elegantHeadShimmer 0.58s ease-in-out forwards",
            }}
          />
          <div className="absolute left-1/2 top-1/2 w-px h-px">
            {ELEGANT_GLOW_SPARKLES.map((sparkle, i) => (
              <span
                key={i}
                className="absolute left-0 top-0 block h-[3px] w-[3px] rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, #fffbeb 0%, #fde68a 45%, #fbbf24 70%, transparent 100%)",
                  boxShadow: "0 0 5px rgba(253, 224, 71, 0.65)",
                  ["--dx" as string]: sparkle.dx,
                  ["--dy" as string]: sparkle.dy,
                  animation: "elegantGlowSparkle 0.56s ease-out forwards",
                  animationDelay: `${0.06 + i * 0.032}s`,
                }}
              />
            ))}
          </div>
        </div>
      )}
      {isHit && (
        <div
          className="absolute inset-[-4px] rounded-full animate-pulse"
          style={{
            background: "radial-gradient(circle, rgba(239, 68, 68, 0.8) 0%, transparent 70%)",
            boxShadow: "0 0 20px rgba(239, 68, 68, 0.9), 0 0 40px rgba(239, 68, 68, 0.6)",
          }}
        />
      )}
      {collectAnimActive && (
        <div
          key={`collect-glow-${collectFeedbackKey}`}
          className="absolute inset-[-8px] rounded-full pointer-events-none"
          style={{
            background: spacePickup
              ? "radial-gradient(circle, rgba(34, 211, 238, 0.9) 0%, rgba(168, 85, 247, 0.4) 45%, transparent 72%)"
              : elegantPickup
                ? "radial-gradient(circle, rgba(253, 224, 71, 0.75) 0%, rgba(251, 191, 36, 0.35) 45%, transparent 72%)"
                : "radial-gradient(circle, rgba(250, 204, 21, 0.85) 0%, rgba(251, 191, 36, 0.35) 45%, transparent 72%)",
            animation: "collectGlow 0.34s ease-out forwards",
          }}
        />
      )}
      <div className="relative w-full h-full" style={spriteStyle}>
        <div
          className="relative w-full h-full"
          style={{
            animation: innerCollectAnim
              ? `${innerCollectAnim.name} ${innerCollectAnim.durationSec}s cubic-bezier(0.52, 0.14, 0.16, 1)`
              : "none",
            transformOrigin: elegantPickup ? "50% 88%" : "50% 78%",
          }}
        >
          <img
            src={charData.image}
            alt={charData.name}
            className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
            style={{
              filter: isHit ? "brightness(1.5) saturate(0.5) sepia(1) hue-rotate(-30deg)" : "none",
              opacity: isHit ? 0.8 : 1,
              transition: "filter 0.1s, opacity 0.1s",
            }}
            draggable={false}
          />
        </div>
      </div>
    </div>
  )
}
// Pi Coin component — lite mode drops blur/pulse during Stage 2 for smoother motion
const PiCoin = memo(function PiCoin({
  x,
  y,
  rotation,
  lite,
}: {
  x: number
  y: number
  rotation: number
  lite?: boolean
}) {
  return (
    <div
      className="absolute w-12 h-12 z-20"
      style={{
        left: `calc(${x}% - 24px)`,
        top: `${y}%`,
        transform: `translate3d(0,0,0) rotate(${rotation}deg)`,
      }}
    >
      {!lite && (
        <div className="absolute inset-0 rounded-full bg-yellow-400/30 blur-md animate-pulse" />
      )}
      <div className="relative w-12 h-12 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-600 shadow-[0_0_15px_rgba(234,179,8,0.6)] border-2 border-yellow-500">
        <div className="absolute inset-1 rounded-full bg-gradient-to-br from-yellow-400 via-amber-500 to-yellow-700 flex items-center justify-center">
          <span
            className="text-yellow-200 font-bold text-xl drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]"
            style={{ fontFamily: "serif" }}
          >
            {"\u03C0"}
          </span>
        </div>
        <div className="absolute top-1 left-2 w-3 h-3 bg-white/50 rounded-full blur-sm" />
        <div className="absolute top-2 left-3 w-1.5 h-1.5 bg-white/70 rounded-full" />
      </div>
    </div>
  )
})
// Heart pickup component
function HeartPickupSprite({ x, y }: { x: number; y: number }) {
  return (
    <div
      className="absolute w-10 h-10 z-20"
      style={{
        left: `calc(${x}% - 20px)`,
        top: `${y}%`,
        animation: "heartFloat 1.5s ease-in-out infinite, heartGlow 2s ease-in-out infinite",
      }}
    >
      <div
        className="absolute inset-[-4px] rounded-full blur-md"
        style={{
          background: "radial-gradient(circle, rgba(239, 68, 68, 0.6) 0%, transparent 70%)",
          animation: "heartPulseGlow 1s ease-in-out infinite",
        }}
      />
      <div className="relative w-10 h-10 flex items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-8 h-8 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]"
        >
          <path
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            fill="url(#heartGradient)"
            stroke="#dc2626"
            strokeWidth="0.5"
          />
          <defs>
            <linearGradient id="heartGradient" x1="2" y1="3" x2="22" y2="21">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="50%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute top-1 left-3 w-2 h-2 bg-white/50 rounded-full blur-[1px]" />
      </div>
    </div>
  )
}
// Shield pickup component
function ShieldPickupSprite({ x, y }: { x: number; y: number }) {
  return (
    <div
      className="absolute w-12 h-12 z-20"
      style={{
        left: `calc(${x}% - 24px)`,
        top: `${y}%`,
        animation: "shieldFloat 2s ease-in-out infinite, shieldGlow 1.5s ease-in-out infinite",
      }}
    >
      <div
        className="absolute inset-[-6px] rounded-full blur-lg pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(59, 130, 246, 0.6) 0%, transparent 70%)",
          animation: "shieldPulseGlow 1.2s ease-in-out infinite",
        }}
        aria-hidden
      />
      <GameplayShieldIcon size="md" glow={false} gradientIdPrefix="pickup-shield" />
    </div>
  )
}
function GiftBoxSvg({ seed, className, filter }: { seed: number; className: string; filter: string }) {
  return (
    <svg
      viewBox="0 0 40 44"
      className={className}
      style={{ overflow: "visible", filter }}
    >
      <defs>
        <linearGradient id={`giftTop-${seed}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="100%" stopColor="#fde047" />
        </linearGradient>
        <linearGradient id={`giftFront-${seed}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#ca8a04" />
        </linearGradient>
        <linearGradient id={`giftSide-${seed}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#a16207" />
        </linearGradient>
        <linearGradient id={`ribbon-${seed}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="100%" stopColor="#b91c1c" />
        </linearGradient>
      </defs>
      <polygon
        points="6,20 28,20 32,14 10,14"
        fill={`url(#giftTop-${seed})`}
        stroke="#ca8a04"
        strokeWidth="0.5"
      />
      <polygon
        points="28,20 32,14 32,36 28,42"
        fill={`url(#giftSide-${seed})`}
        stroke="#92400e"
        strokeWidth="0.5"
      />
      <rect x="6" y="20" width="22" height="22" rx="1.5" fill={`url(#giftFront-${seed})`} stroke="#ca8a04" strokeWidth="0.6" />
      <line x1="6" y1="26" x2="28" y2="26" stroke="#ca8a04" strokeWidth="0.4" opacity="0.55" />
      <rect x="16.5" y="20" width="3" height="22" fill={`url(#ribbon-${seed})`} />
      <rect x="6" y="29.5" width="22" height="3" fill={`url(#ribbon-${seed})`} />
      <text
        x="17"
        y="37.5"
        textAnchor="middle"
        fontSize="11"
        fontWeight="bold"
        fill="#78350f"
        fontFamily="serif"
        style={{ filter: "drop-shadow(0 0 2px rgba(255,255,255,0.5))" }}
      >
        {"\u03C0"}
      </text>
      <ellipse cx="13" cy="11.5" rx="4" ry="3.2" fill="#ef4444" stroke="#991b1b" strokeWidth="0.4" />
      <ellipse cx="23" cy="11.5" rx="4" ry="3.2" fill="#ef4444" stroke="#991b1b" strokeWidth="0.4" />
      <circle cx="18" cy="12.5" r="2.2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.35" />
      <rect x="17.2" y="12" width="1.6" height="7" fill="#b91c1c" rx="0.4" />
    </svg>
  )
}
// Mystery reward package ? small isometric 3D gift box
function BonusPackageSprite({ x, y }: { x: number; y: number }) {
  const seed = Math.round(x * 10 + y) % 360
  return (
    <div
      className="absolute z-[22] pointer-events-none"
      style={{
        left: `calc(${x}% - 20px)`,
        top: `${y}%`,
        width: 40,
        height: 44,
        animation: `bonusGiftFloat 2.2s ease-in-out infinite`,
        animationDelay: `${(seed % 40) / 100}s`,
      }}
    >
      <div
        className="absolute inset-x-0 top-2 bottom-0 rounded-md"
        style={{
          background:
            "radial-gradient(ellipse 80% 70% at 50% 55%, rgba(168,85,247,0.22) 0%, transparent 70%)",
          filter: "blur(4px)",
          animation: "bonusGiftGlow 2.4s ease-in-out infinite",
        }}
      />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute w-1 h-1 rounded-full bg-yellow-100"
          style={{
            left: i === 0 ? 2 : i === 1 ? 34 : 18,
            top: i === 0 ? 6 : i === 1 ? 14 : 38,
            boxShadow: "0 0 4px rgba(253,224,71,0.85)",
            animation: `bonusGiftSparkle ${1.15 + i * 0.2}s ease-in-out infinite`,
            animationDelay: `${i * 0.3}s`,
          }}
        />
      ))}
      <div
        style={{
          animation: `bonusGiftBounce 1.75s ease-in-out infinite`,
          animationDelay: `${(seed % 60) / 100}s`,
        }}
      >
        <GiftBoxSvg
          seed={seed}
          className="w-10 h-11"
          filter="drop-shadow(0 3px 4px rgba(120,53,15,0.45)) drop-shadow(0 0 10px rgba(250,204,21,0.55))"
        />
      </div>
    </div>
  )
}
// Rare big bonus ? larger premium gift with stronger magical glow
function BigBonusPackageSprite({ x, y }: { x: number; y: number }) {
  const seed = Math.round(x * 10 + y) % 360
  return (
    <div
      className="absolute z-[23] pointer-events-none"
      style={{
        left: `calc(${x}% - 24px)`,
        top: `${y}%`,
        width: 48,
        height: 52,
        animation: `bonusGiftFloat 2s ease-in-out infinite`,
        animationDelay: `${(seed % 40) / 100}s`,
      }}
    >
      <div
        className="absolute -inset-2 rounded-lg"
        style={{
          background:
            "radial-gradient(ellipse 90% 80% at 50% 50%, rgba(168,85,247,0.35) 0%, rgba(250,204,21,0.15) 45%, transparent 72%)",
          filter: "blur(6px)",
          animation: "bonusBigGiftGlow 2s ease-in-out infinite",
        }}
      />
      <div
        className="absolute inset-x-0 top-1 bottom-0 rounded-md"
        style={{
          background:
            "radial-gradient(ellipse 85% 75% at 50% 55%, rgba(253,224,71,0.45) 0%, transparent 70%)",
          filter: "blur(5px)",
          animation: "bonusGiftGlow 1.8s ease-in-out infinite reverse",
        }}
      />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: i % 2 === 0 ? 4 : 3,
            height: i % 2 === 0 ? 4 : 3,
            left: i === 0 ? 0 : i === 1 ? 40 : i === 2 ? 20 : i === 3 ? 8 : i === 4 ? 32 : 22,
            top: i === 0 ? 4 : i === 1 ? 10 : i === 2 ? 44 : i === 3 ? 22 : i === 4 ? 6 : 36,
            background: i % 3 === 0 ? "rgba(250,204,21,0.95)" : "rgba(216,180,254,0.9)",
            boxShadow:
              i % 3 === 0
                ? "0 0 8px rgba(253,224,71,0.95), 0 0 14px rgba(251,191,36,0.5)"
                : "0 0 8px rgba(168,85,247,0.85)",
            animation: `bonusGiftSparkle ${0.9 + i * 0.15}s ease-in-out infinite`,
            animationDelay: `${i * 0.22}s`,
          }}
        />
      ))}
      <div
        style={{
          animation: `bonusGiftBounce 1.5s ease-in-out infinite`,
          animationDelay: `${(seed % 60) / 100}s`,
        }}
      >
        <GiftBoxSvg
          seed={seed + 1000}
          className="w-12 h-[52px]"
          filter="drop-shadow(0 4px 6px rgba(120,53,15,0.5)) drop-shadow(0 0 16px rgba(250,204,21,0.75)) drop-shadow(0 0 24px rgba(168,85,247,0.45))"
        />
      </div>
    </div>
  )
}
// Enemy component
function EnemySprite({ enemy, side }: { enemy: Enemy; side: "left" | "right" }) {
  const enemyData = enemies[enemy.type]
  const glowColor = enemy.type === "pidark" ? "rgba(74, 222, 128, 0.9)" : "rgba(239, 68, 68, 0.9)"
  const borderColor = enemy.type === "pidark" ? "border-green-400" : "border-red-500"
  // Unique animation delay per enemy type so they don't sync
  const floatDelay = enemy.type === "pidark" ? "0s" : "0.5s"
  return (
    <div
      className="absolute w-16 h-16 z-25"
      style={{
        left: `calc(${enemy.x}% - 32px)`,
        top: "12px",
        transition: "left 0.1s linear",
        // Idle floating animation
        animation: enemy.isShooting ? "none" : "enemyFloat 2s ease-in-out infinite",
        animationDelay: floatDelay,
      }}
    >
      {enemy.isShooting && (
        <div
          className="absolute inset-[-8px] rounded-full"
          style={{
            background: `radial-gradient(circle, ${glowColor} 0%, transparent 70%)`,
            animation: "enemyShootFlash 0.3s ease-out",
          }}
        />
      )}
      <div
        className={`relative w-full h-full rounded-full transition-all duration-150 ${
          enemy.isShooting ? `ring-4 ${borderColor} ring-opacity-100` : ""
        }`}
        style={{
          boxShadow: enemy.isShooting ? `0 0 25px ${glowColor}, 0 0 50px ${glowColor}` : "none",
          transform: enemy.isShooting ? "scale(1.2) translateY(-3px)" : "scale(1)",
          transition: "transform 0.15s ease-out, box-shadow 0.15s ease-out",
          // Subtle breathing effect
          animation: enemy.isShooting ? "none" : `enemyBreathe 2.5s ease-in-out infinite`,
          animationDelay: floatDelay,
        }}
      >
        <img
          src={enemyData.image}
          alt={enemyData.name}
          className="w-full h-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
          style={{ transform: side === "right" ? "scaleX(-1)" : "scaleX(1)" }}
          draggable={false}
        />
      </div>
    </div>
  )
}
// ProjectileSprite imported from @/components/pi-adventure-projectiles
// Character Selection Card
function CharacterCard({
  character,
  isSelected,
  onClick,
}: {
  character: { id: Character; name: string; image: string }
  isSelected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center transition-all duration-300 ${
        isSelected ? "scale-110" : "scale-100 opacity-70 hover:opacity-90"
      }`}
    >
      {isSelected && (
        <div className="absolute inset-0 -m-2 rounded-full bg-yellow-400/40 blur-xl animate-pulse"></div>
      )}
      <div
        className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 ${
          isSelected ? "ring-4 ring-yellow-400 shadow-[0_0_30px_rgba(251,191,36,0.6)]" : "ring-2 ring-white/30"
        }`}
        style={{
          background: isSelected ? "radial-gradient(circle, rgba(251,191,36,0.3) 0%, transparent 70%)" : "transparent",
        }}
      >
        <img src={character.image} alt={character.name} className="w-20 h-20 object-contain drop-shadow-lg" draggable={false} />
      </div>
      <span className={`mt-2 font-bold text-sm transition-colors ${isSelected ? "text-yellow-400" : "text-white/70"}`}>
        {character.name}
      </span>
      {isSelected && (
        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(251,191,36,0.8)]"></div>
      )}
    </button>
  )
}
// Game Logo
function GameLogo() {
  return (
    <div className="flex flex-col items-center">
      <div
        className="text-8xl font-bold text-yellow-400 mb-2 animate-pulse"
        style={{
          fontFamily: "serif",
          textShadow:
            "0 0 20px rgba(251, 191, 36, 1), 0 0 40px rgba(251, 191, 36, 0.8), 0 0 60px rgba(251, 191, 36, 0.6), 0 0 80px rgba(251, 191, 36, 0.4)",
          filter: "drop-shadow(0 0 10px rgba(251, 191, 36, 0.8))",
        }}
      >
        {"\u03C0"}
      </div>
      <h1
        className="text-4xl font-extrabold tracking-wider"
        style={{
          background: "linear-gradient(180deg, #fde047 0%, #f59e0b 50%, #d97706 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          textShadow: "0 0 30px rgba(251, 191, 36, 0.5)",
          filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.5)) drop-shadow(0 0 20px rgba(251, 191, 36, 0.3))",
        }}
      >
        PI ADVENTURES
      </h1>
    </div>
  )
}
// Yellow objective pill — shared layout for Stage 1 & Stage 2 HUD
function StageGoalBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-center mt-1.5 pointer-events-none min-h-[22px]">
      <p
        className="text-[10px] font-semibold tracking-wide text-center px-3 py-1 rounded-full border border-yellow-500/25 bg-slate-900/40 backdrop-blur-sm"
        style={{
          color: "rgba(253,224,71,0.9)",
          textShadow: "0 0 10px rgba(251,191,36,0.4), 0 0 18px rgba(168,85,247,0.22)",
          boxShadow: "0 0 14px rgba(168,85,247,0.12), inset 0 0 10px rgba(251,191,36,0.04)",
        }}
      >
        {children}
      </p>
    </div>
  )
}
// Stage 2 dimension — lightweight magical ambient (CSS-only, mobile-safe)
function Stage2AmbientBackground({ paused }: { paused: boolean }) {
  const freezeStyle = paused ? ({ animationPlayState: "paused" } as const) : undefined
  const sparkles = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        id: i,
        left: (i * 17 + 5) % 95,
        top: (i * 23 + 8) % 85,
        delay: i * 0.35,
        duration: 2 + (i % 4) * 0.4,
        bright: i % 4 === 0,
      })),
    []
  )
  const particles = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        left: (i * 11 + 6) % 90,
        top: (i * 19 + 10) % 80,
        size: 2 + (i % 2),
        delay: i * 0.5,
        duration: 8 + (i % 5),
      })),
    []
  )
  const glowDots = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        left: (i * 18 + 12) % 85,
        top: (i * 27 + 15) % 75,
        size: 5 + (i % 2) * 3,
        delay: i * 1.1,
        duration: 10 + (i % 3) * 2,
      })),
    []
  )
  const portalRings = useMemo(
    () =>
      [100, 150, 200].map((size, i) => ({
        id: i,
        size,
        delay: i * 0.5,
        duration: 5 + i * 0.8,
      })),
    []
  )
  const floatLights = useMemo(
    () => [
      { left: 18, top: 28, size: 36, delay: 0 },
      { left: 72, top: 38, size: 28, delay: 2.2 },
      { left: 42, top: 58, size: 32, delay: 4.5 },
    ],
    []
  )
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden z-[2]"
      style={{ ...freezeStyle, contain: "layout paint", transform: "translateZ(0)" }}
      aria-hidden
    >
      <div
        className="absolute inset-x-0 bottom-0 h-[38%] opacity-30"
        style={{
          background: "linear-gradient(to top, rgba(59,7,100,0.5), rgba(88,28,135,0.12), transparent)",
        }}
      />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 32%, rgba(168,85,247,0.18) 0%, transparent 70%)",
          animation: "stage2EnergyPulse 10s ease-in-out infinite",
        }}
      />
      <div className="absolute left-1/2 top-[14%] -translate-x-1/2 -translate-y-1/2 scale-90">
        {portalRings.map((ring) => (
          <div
            key={ring.id}
            className="absolute left-1/2 top-1/2 rounded-full"
            style={{
              width: ring.size,
              height: ring.size,
              marginLeft: -ring.size / 2,
              marginTop: -ring.size / 2,
              border: `1px solid rgba(192,132,252,${0.2 + ring.id * 0.08})`,
              boxShadow: `0 0 ${8 + ring.id * 4}px rgba(168,85,247,0.28)`,
              animation: `stage2PortalPulse ${ring.duration}s ease-in-out infinite`,
              animationDelay: `${ring.delay}s`,
            }}
          />
        ))}
        <div
          className="absolute left-1/2 top-1/2 w-48 h-48 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(168,85,247,0.28) 0%, rgba(124,58,237,0.1) 45%, transparent 72%)",
            animation: "stage2PortalCorePulse 4s ease-in-out infinite",
          }}
        />
        <div
          className="absolute left-1/2 top-1/2 w-0 h-0"
          style={{ animation: "stage2PortalOrbit 18s linear infinite" }}
        >
          {[0, 90, 180, 270].map((angle) => (
            <span
              key={angle}
              className="absolute left-0 top-0 block w-1 h-1 rounded-full bg-violet-100/90"
              style={{
                marginLeft: -2,
                marginTop: -2,
                transform: `rotate(${angle}deg) translateY(-72px)`,
                boxShadow: "0 0 6px rgba(168,85,247,0.85)",
              }}
            />
          ))}
        </div>
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
          style={{
            fontFamily: "serif",
            fontSize: "clamp(2.5rem, 10vw, 4rem)",
            fontWeight: 800,
            lineHeight: 1,
            color: "rgba(233,213,255,0.35)",
            textShadow: "0 0 24px rgba(168,85,247,0.55), 0 0 48px rgba(124,58,237,0.25)",
            animation: "stage2PiAuraPulse 3.5s ease-in-out infinite",
          }}
        >
          π
        </div>
      </div>
      {floatLights.map((light) => (
        <div
          key={`${light.left}-${light.top}`}
          className="absolute rounded-full"
          style={{
            left: `${light.left}%`,
            top: `${light.top}%`,
            width: light.size,
            height: light.size,
            background:
              "radial-gradient(circle, rgba(167,139,250,0.22) 0%, rgba(124,58,237,0.06) 50%, transparent 72%)",
            animation: `stage2OrbFloat ${12 + light.delay}s ease-in-out infinite`,
            animationDelay: `${light.delay}s`,
          }}
        />
      ))}
      {glowDots.map((g) => (
        <div
          key={`glow-${g.id}`}
          className="absolute rounded-full"
          style={{
            left: `${g.left}%`,
            top: `${g.top}%`,
            width: g.size,
            height: g.size,
            background:
              "radial-gradient(circle, rgba(216,180,254,0.45) 0%, rgba(168,85,247,0.12) 50%, transparent 72%)",
            animation: `stage2GlowPulse ${g.duration}s ease-in-out infinite`,
            animationDelay: `${g.delay}s`,
          }}
        />
      ))}
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute rounded-full bg-violet-200/80"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            boxShadow: "0 0 6px rgba(168,85,247,0.65)",
            animation: `stage2MagicalDrift ${p.duration}s ease-in-out infinite`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
      {sparkles.map((s) => (
        <span
          key={`sparkle-${s.id}`}
          className="absolute rounded-full"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.bright ? 2 : 1.5,
            height: s.bright ? 2 : 1.5,
            background: s.bright ? "rgba(255,255,255,0.9)" : "rgba(216,180,254,0.85)",
            boxShadow: s.bright
              ? "0 0 6px rgba(255,255,255,0.9)"
              : "0 0 5px rgba(233,213,255,0.85)",
            animation: `stage2SparkleTwinkle ${s.duration}s ease-in-out infinite`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </div>
  )
}
function StartScreen({
  onStart: _onStart,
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
  audioManager,
  piUser,
  piIsLoading,
  piIsInitializing,
  piError,
  onPiSignIn,
  paymentStatus,
  paymentError,
  onPayEntryFee,
  leaderboard,
  isPimimiUnlocked,
  isPibobSpaceUnlocked,
  isPibobElegantUnlocked,
  isPililySportUnlocked,
  isPililyGoldenUnlocked,
}: {
  onStart: () => void
  selectedCharacter: Character
  selectedPiBobSkin: PiBobSkinId
  selectedPiLilySkin: PiLilySkinId
  onSelectCharacter: (char: Character) => void
  onSelectPiBobSkin: (skin: PiBobSkinId) => void
  onSelectPiLilySkin: (skin: PiLilySkinId) => void
  soundEnabled: boolean
  onToggleSound: () => void
  playerName: string
  onPlayerNameChange: (name: string) => void
  audioManager: GameAudioManager
  piUser: { uid: string; username: string } | null
  piIsLoading: boolean
  piIsInitializing: boolean
  piError: string | null
  onPiSignIn: () => void
  paymentStatus: PaymentStatus
  paymentError: string | null
  onPayEntryFee: () => Promise<void>
  leaderboard: LeaderboardEntry[]
  isPimimiUnlocked: boolean
  isPibobSpaceUnlocked: boolean
  isPibobElegantUnlocked: boolean
  isPililySportUnlocked: boolean
  isPililyGoldenUnlocked: boolean
}) {
  return (
    <PiAdventuresStartScreen
      selectedCharacter={selectedCharacter}
      selectedPiBobSkin={selectedPiBobSkin}
      selectedPiLilySkin={selectedPiLilySkin}
      onSelectCharacter={(char) => {
        if (char === "pimimi" && !isPimimiUnlocked) return
        onSelectCharacter(char)
      }}
      onSelectPiBobSkin={(skin) => {
        if (skin === "space" && !isPibobSpaceUnlocked) return
        if (skin === "elegant" && !isPibobElegantUnlocked) return
        onSelectPiBobSkin(skin)
      }}
      onSelectPiLilySkin={(skin) => {
        if (skin === "sport" && !isPililySportUnlocked) return
        if (skin === "golden" && !isPililyGoldenUnlocked) return
        onSelectPiLilySkin(skin)
      }}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      playerName={playerName}
      onPlayerNameChange={onPlayerNameChange}
      onPlayClick={onPayEntryFee}
      onPlaySound={() => {
        audioManager.playClick()
      }}
      piUser={piUser}
      piIsLoading={piIsLoading}
      piIsInitializing={piIsInitializing}
      piError={piError}
      onPiSignIn={onPiSignIn}
      paymentStatus={paymentStatus}
      paymentError={paymentError}
      leaderboard={leaderboard}
      isPimimiUnlocked={isPimimiUnlocked}
      isPibobSpaceUnlocked={isPibobSpaceUnlocked}
      isPibobElegantUnlocked={isPibobElegantUnlocked}
      isPililySportUnlocked={isPililySportUnlocked}
      isPililyGoldenUnlocked={isPililyGoldenUnlocked}
    />
  )
}
// Game Screen Component
function GameScreen({
  coins,
  hearts,
  shields,
  piDark,
  piBandit,
  projectiles,
  score,
  lives,
  playerX,
  facingDirection,
  isPaused,
  character,
  soundEnabled,
  isPlayerHit,
  collectFeedbackKey,
  collectAnimActive,
  collectGlanceTurn,
  coinArenaShakeKey,
  isShieldActive,
  shieldTimeLeft,
  gameTime,
  gameElapsedHundredths,
  birds,
  isThunderActive,
  isPhase2Cinematic,
  isPhase2Active,
  isStage2BackgroundVisible,
  particles,
  screenShake,
  coinCollectEffects,
  bonusPackages,
  rewardPopups,
  onDragMove,
  onPause,
  onResume,
  onToggleSound,
  showRules,
  onToggleRules,
  difficultyPulseKey,
  audioManager,
  onArenaMetricsChange,
}: {
  coins: Coin[]
  hearts: HeartPickup[]
  shields: ShieldPickup[]
  piDark: Enemy
  piBandit: Enemy
  projectiles: Projectile[]
  score: number
  lives: number
  playerX: number
  facingDirection: number
  isPaused: boolean
  character: Character
  soundEnabled: boolean
  isPlayerHit: boolean
  collectFeedbackKey: number
  collectAnimActive: boolean
  collectGlanceTurn: number
  coinArenaShakeKey: number
  isShieldActive: boolean
  shieldTimeLeft: number
  gameTime: number
  gameElapsedHundredths: number
  birds: FlyingBird[]
  isThunderActive: boolean
  isPhase2Cinematic: boolean
  isPhase2Active: boolean
  isStage2BackgroundVisible: boolean
  particles: { id: number; x: number; y: number; vx: number; vy: number }[]
  screenShake: boolean
  coinCollectEffects: { id: number; x: number; y: number }[]
  bonusPackages: BonusPackage[]
  rewardPopups: RewardPopup[]
  onDragMove: (x: number) => void
  onPause: () => void
  onResume: () => void
  onToggleSound: () => void
  showRules: boolean
  onToggleRules: () => void
  difficultyPulseKey: number
  audioManager: GameAudioManager
  onArenaMetricsChange?: (size: ArenaSize) => void
}) {
  const gameContainerRef = useRef<HTMLDivElement>(null)
  const gameArenaRef = useRef<HTMLDivElement>(null)
  const inputLockedUntilRef = useRef(0)
  const [showMoveHint, setShowMoveHint] = useState(true)
  useEffect(() => {
    if (gameTime === 0) setShowMoveHint(true)
    if (gameTime >= 7) setShowMoveHint(false)
  }, [gameTime])
  useEffect(() => {
    const el = gameArenaRef.current
    if (!el || !onArenaMetricsChange) return
    const report = () => {
      const rect = el.getBoundingClientRect()
      onArenaMetricsChange({ width: rect.width, height: rect.height })
    }
    report()
    const observer = new ResizeObserver(report)
    observer.observe(el)
    return () => observer.disconnect()
  }, [onArenaMetricsChange])
  const showStageGoal = !isPhase2Active && !isStage2BackgroundVisible && score < PHASE2_SCORE
  const showStage2Goal =
    isStage2BackgroundVisible &&
    !isPhase2Cinematic &&
    score >= PHASE2_SCORE &&
    score < VICTORY_END_SCORE
  const stage1FloatDots = useMemo(
    () =>
      Array.from({ length: 15 }, (_, i) => ({
        left: (i * 17 + 7) % 100,
        top: (i * 23 + 11) % 100,
        delay: (i * 0.35) % 3,
        duration: 3 + (i % 3),
      })),
    []
  )
  const coinBurstCount = isStage2BackgroundVisible ? 4 : 6
  const moveHintActive = showMoveHint && !isPaused && !isPhase2Cinematic
  const moveHintOpacity = moveHintActive
    ? gameTime >= 5
      ? Math.max(0, 0.55 * (1 - (gameTime - 5) / 2))
      : 0.55
    : 0
  const lockPointerInput = useCallback((ms = 300) => {
    inputLockedUntilRef.current = Date.now() + ms
  }, [])
  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPaused || isPhase2Cinematic) return
    if (Date.now() < inputLockedUntilRef.current) return
    const arena = gameArenaRef.current
    if (!arena) return
    const rect = arena.getBoundingClientRect()
    const relativeX = e.clientX - rect.left
    const percentX = (relativeX / rect.width) * 100
    const clampedX = Math.max(8, Math.min(92, percentX))
    if (Math.abs(clampedX - playerX) > 2) {
      audioManager.playMove()
    }
    onDragMove(clampedX)
  }
  const handlePause = () => {
    lockPointerInput(350)
    audioManager.playClick()
    onPause()
  }
  const handleResume = () => {
    lockPointerInput(350)
    onResume()
    audioManager.playClick()
  }
  const handleToggleRulesClick = () => {
    audioManager.playClick()
    onToggleRules()
  }
  const handleToggleSoundClick = () => {
    audioManager.playClick()
    onToggleSound()
  }
  return (
    <div
      ref={gameContainerRef}
      className="relative w-full h-full flex flex-col overflow-hidden touch-none"
    >
      <div className="absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url('${STAGE1_BACKGROUND_URL}')`,
            ...GAMEPLAY_BACKGROUND_STYLE,
            opacity: isStage2BackgroundVisible ? 0 : 1,
            transition: isPhase2Cinematic ? "opacity 0s" : "opacity 1.8s ease-in-out",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url('${STAGE2_BACKGROUND_URL}')`,
            ...STAGE2_BACKGROUND_STYLE,
            opacity: isStage2BackgroundVisible ? 1 : 0,
            transition: isPhase2Cinematic ? "opacity 0s" : "opacity 1.8s ease-in-out",
          }}
        />
      </div>
      <div
        className={`absolute inset-0 pointer-events-none transition-colors duration-[1800ms] bg-gradient-to-b from-purple-900/20 via-transparent to-purple-950/30`}
      />
      {!isStage2BackgroundVisible && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-10">
          {stage1FloatDots.map((dot) => (
            <div
              key={dot.left}
              className="absolute w-1.5 h-1.5 bg-purple-300 rounded-full animate-float"
              style={{
                left: `${dot.left}%`,
                top: `${dot.top}%`,
                animationDelay: `${dot.delay}s`,
                animationDuration: `${dot.duration}s`,
              }}
            />
          ))}
        </div>
      )}
      <div className="relative z-40 px-4 pt-[env(safe-area-inset-top,12px)] pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap min-h-[2.75rem]">
          <div className="flex items-center gap-2 bg-slate-900/70 backdrop-blur-sm rounded-full px-3 py-1.5 border border-yellow-500/50 flex-shrink-0">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-yellow-300 to-yellow-600 flex items-center justify-center">
              <span className="text-[10px] font-bold text-yellow-900" style={{ fontFamily: "serif" }}>
                {"\u03C0"}
              </span>
            </div>
            <span className="text-white font-bold text-sm">{score}</span>
          </div>
          {/* Game Timer */}
          <div className="bg-slate-900/70 backdrop-blur-sm rounded-full px-2.5 py-1 border border-cyan-500/50 flex-shrink-0">
            <span className="text-cyan-400 font-mono font-bold text-xs tabular-nums">
              {formatTimeHundredths(gameElapsedHundredths)}
            </span>
          </div>
          <div className="flex gap-1.5 flex-shrink-0">
            <button
              onClick={handleToggleRulesClick}
              className="w-7 h-7 rounded-full bg-slate-900/70 backdrop-blur-sm border border-purple-500/50 flex items-center justify-center text-white hover:bg-slate-800/80 transition-all"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleToggleSoundClick}
              className="w-7 h-7 rounded-full bg-slate-900/70 backdrop-blur-sm border border-purple-500/50 flex items-center justify-center text-white hover:bg-slate-800/80 transition-all"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            </button>
          </div>
          <div className="flex items-center gap-0.5 bg-slate-900/70 backdrop-blur-sm rounded-full px-2.5 py-1 border border-red-500/50 flex-shrink-0">
            {[...Array(5)].map((_, i) => (
              <span key={i} className={`text-xs ${i < lives ? "" : "opacity-30 grayscale"}`}>
                &#x2764;&#xFE0F;
              </span>
            ))}
          </div>
          {/* Shield indicator — fixed slot so expiry does not reflow the arena */}
          <div className="w-[5.75rem] flex-shrink-0 flex items-center justify-center">
            <div
              className={`bg-blue-900/80 backdrop-blur-sm rounded-full px-2.5 py-1 border border-blue-400/70 ${
                isShieldActive ? "" : "invisible pointer-events-none"
              }`}
              style={
                isShieldActive
                  ? { animation: "shieldIndicatorPulse 1s ease-in-out infinite" }
                  : undefined
              }
              aria-hidden={!isShieldActive}
            >
              <span className="text-blue-300 font-bold text-xs whitespace-nowrap">
                SHIELD {shieldTimeLeft}s
              </span>
            </div>
          </div>
        </div>
        {showStageGoal && (
          <StageGoalBanner>
            Collect 300 <span style={{ fontFamily: "serif" }}>{"\u03C0"}</span> coins to reach Stage 2
          </StageGoalBanner>
        )}
        {showStage2Goal && (
          <StageGoalBanner>
            Collect 500 <span style={{ fontFamily: "serif" }}>{"\u03C0"}</span> coins to finish the game
          </StageGoalBanner>
        )}
      </div>
      <div
        ref={gameArenaRef}
        className={`relative flex-1 mx-3 mb-20 border-4 border-yellow-500/50 rounded-2xl overflow-hidden shadow-[0_0_20px_rgba(234,179,8,0.3)] touch-none ${
          isPaused ? "game-frozen pointer-events-none" : ""
        }`}
        style={screenShake && !isPaused ? { animation: "screenShake 0.15s ease-in-out" } : {}}
        onPointerMove={isPaused ? undefined : handlePointerMove}
        onPointerDown={isPaused ? undefined : handlePointerMove}
      >
        {isStage2BackgroundVisible && (
          <Stage2AmbientBackground paused={isPaused} />
        )}
        {coinArenaShakeKey > 0 && !isPaused && (
          <div
            key={`coin-shake-${coinArenaShakeKey}`}
            className="absolute inset-0 pointer-events-none z-[46]"
            style={{ animation: "coinArenaShake 0.28s ease-out" }}
            aria-hidden
          />
        )}
        {difficultyPulseKey > 0 && (
          <div
            key={difficultyPulseKey}
            className="absolute inset-0 pointer-events-none z-[45] animate-difficulty-flash"
            aria-hidden
          />
        )}
        {difficultyPulseKey > 0 && (
          <div
            key={`glow-${difficultyPulseKey}`}
            className="absolute inset-0 pointer-events-none z-[44] animate-difficulty-glow rounded-2xl"
            aria-hidden
          />
        )}
        <div className="absolute inset-0 bg-purple-950/10 pointer-events-none"></div>
        {/* Thunder/Lightning effect - Stage 1 only (heavy DOM + filters) */}
        {isThunderActive && !isStage2BackgroundVisible && (
          <>
            {/* Screen darkening before flash */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                zIndex: 100,
                background: "rgba(10,5,30,0.8)",
                animation: "thunderDarken 1.2s ease-out forwards",
              }}
            />
            {/* Bright lightning flash */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                zIndex: 101,
                background: "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(200,220,255,0.8) 30%, rgba(150,180,255,0.5) 70%, rgba(100,150,255,0.2) 100%)",
                animation: "thunderFlash 1s ease-out forwards",
              }}
            />
            {/* Lightning bolt SVG */}
            <svg
              className="absolute pointer-events-none"
              style={{
                zIndex: 102,
                top: "5%",
                left: "40%",
                width: "80px",
                height: "250px",
                animation: "lightningBolt 0.4s ease-out forwards",
                filter: "drop-shadow(0 0 30px rgba(255,255,255,1)) drop-shadow(0 0 60px rgba(147,197,253,0.9))",
              }}
              viewBox="0 0 60 200"
            >
              <path
                d="M30 0 L20 60 L35 60 L15 120 L40 120 L10 200 L50 100 L25 100 L45 50 L25 50 Z"
                fill="rgba(255,255,255,1)"
                stroke="rgba(147,197,253,1)"
                strokeWidth="3"
              />
            </svg>
            {/* Second lightning bolt offset */}
            <svg
              className="absolute pointer-events-none"
              style={{
                zIndex: 102,
                top: "10%",
                left: "55%",
                width: "50px",
                height: "180px",
                animation: "lightningBolt 0.3s ease-out forwards",
                animationDelay: "0.1s",
                filter: "drop-shadow(0 0 20px rgba(255,255,255,0.9)) drop-shadow(0 0 40px rgba(147,197,253,0.7))",
                opacity: 0.8,
              }}
              viewBox="0 0 60 200"
            >
              <path
                d="M30 0 L22 50 L38 50 L18 110 L42 110 L15 180 L48 95 L28 95 L43 45 L28 45 Z"
                fill="rgba(255,255,255,0.95)"
                stroke="rgba(147,197,253,0.9)"
                strokeWidth="2"
              />
            </svg>
            {/* Rain particles during storm */}
            {[...Array(30)].map((_, i) => (
              <div
                key={i}
                className="absolute w-0.5 h-5 bg-blue-200/50 pointer-events-none"
                style={{
                  zIndex: 99,
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 50}%`,
                  animation: `stormRain 0.6s linear forwards`,
                  animationDelay: `${i * 0.025}s`,
                }}
              />
            ))}
          </>
        )}
        {/* Flying birds — Stage 1 only */}
        {!isStage2BackgroundVisible &&
          birds.map((bird) => (
            <div
              key={bird.id}
              className="absolute z-5 pointer-events-none"
              style={{
                left: `${bird.startX}%`,
                top: `${bird.y}%`,
                transform: `scaleX(${bird.direction}) scale(${bird.size})`,
                opacity: 0.7,
              }}
            >
              <svg viewBox="0 0 24 12" className="w-6 h-3 text-slate-600">
                <path
                  d="M12 6 C8 2, 4 4, 1 2 M12 6 C8 8, 4 6, 1 8 M12 6 C16 2, 20 4, 23 2 M12 6 C16 8, 20 6, 23 8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                  style={{ animation: "birdWing 0.3s ease-in-out infinite alternate" }}
                />
              </svg>
            </div>
          ))}
        {/* Ambient particles — Stage 1 only */}
        {!isStage2BackgroundVisible &&
          particles.map((p) => (
            <div
              key={p.id}
              className="absolute w-1 h-1 rounded-full bg-yellow-400/30 pointer-events-none"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                animation: "particleFade 4s ease-out forwards",
              }}
            />
          ))}
        {/* Fireflies / floating dust — Stage 1 only */}
        {!isStage2BackgroundVisible &&
          [...Array(8)].map((_, i) => (
            <div
              key={`firefly-${i}`}
              className="absolute w-1.5 h-1.5 rounded-full pointer-events-none"
              style={{
                left: `${10 + (i * 12)}%`,
                top: `${20 + (i % 3) * 25}%`,
                background: i % 2 === 0 ? "rgba(250,204,21,0.6)" : "rgba(147,197,253,0.5)",
                boxShadow:
                  i % 2 === 0
                    ? "0 0 8px rgba(250,204,21,0.8), 0 0 16px rgba(250,204,21,0.4)"
                    : "0 0 8px rgba(147,197,253,0.8), 0 0 16px rgba(147,197,253,0.4)",
                animation: `fireflyFloat ${3 + (i % 3)}s ease-in-out infinite, fireflyGlow ${2 + (i % 2)}s ease-in-out infinite`,
                animationDelay: `${i * 0.5}s`,
              }}
            />
          ))}
        {/* Subtle fog layers */}
        <div
          className="absolute inset-x-0 bottom-[15%] h-20 pointer-events-none opacity-30"
          style={{
            background: "linear-gradient(to top, rgba(100,100,150,0.4), transparent)",
            animation: "fogDrift 8s ease-in-out infinite",
          }}
        />
        <EnemySprite enemy={piDark} side="left" />
        <EnemySprite enemy={piBandit} side="right" />
        {coins.map((coin) => (
          <PiCoin
            key={coin.id}
            x={coin.x}
            y={coin.y}
            rotation={coin.rotation}
            lite={isStage2BackgroundVisible}
          />
        ))}
        {hearts.map((heart) => (
          <HeartPickupSprite key={heart.id} x={heart.x} y={heart.y} />
        ))}
        {shields.map((shield) => (
          <ShieldPickupSprite key={shield.id} x={shield.x} y={shield.y} />
        ))}
        {bonusPackages.map((pkg) =>
          pkg.tier === "big" ? (
            <BigBonusPackageSprite key={pkg.id} x={pkg.x} y={pkg.y} />
          ) : (
            <BonusPackageSprite key={pkg.id} x={pkg.x} y={pkg.y} />
          )
        )}
        {projectiles.map((proj) => (
          <ProjectileSprite key={proj.id} projectile={proj} stage2Active={isPhase2Active} />
        ))}
        {rewardPopups.map((popup) => (
          <div
            key={popup.id}
            className="absolute pointer-events-none z-40"
            style={{
              left: `calc(${popup.x}% - ${popup.variant === "big" ? 56 : 48}px)`,
              top: `${popup.y}%`,
            }}
          >
            <span
              className={`block text-center font-black tracking-wide drop-shadow-[0_0_10px_rgba(250,204,21,0.9)] ${
                popup.variant === "big"
                  ? "text-sm text-yellow-100"
                  : "text-xs text-yellow-300"
              }`}
              style={{
                animation:
                  popup.variant === "big"
                    ? "bigRewardPopupFloat 1.2s ease-out forwards"
                    : "rewardPopupFloat 1s ease-out forwards",
                textShadow:
                  popup.variant === "big"
                    ? "0 0 14px rgba(250,204,21,0.95), 0 0 22px rgba(168,85,247,0.55)"
                    : undefined,
              }}
            >
              {popup.label}
            </span>
          </div>
        ))}
        <PlayerCharacter
          x={playerX}
          character={character}
          facingDirection={facingDirection}
          isHit={isPlayerHit}
          collectFeedbackKey={collectFeedbackKey}
          collectAnimActive={collectAnimActive}
          collectGlanceTurn={collectGlanceTurn}
          isPaused={isPaused}
        />
        {/* Coin collect burst effects */}
        {coinCollectEffects.map((effect) => {
          const spaceBurst = effect.theme === "space"
          const elegantBurst = effect.theme === "elegant"
          return (
            <div
              key={effect.id}
              className="absolute pointer-events-none z-[32]"
              style={{
                left: `calc(${effect.x}% - 20px)`,
                top: `calc(${effect.y}% - 12px)`,
                width: 40,
                height: 40,
              }}
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: spaceBurst
                    ? "radial-gradient(circle, rgba(34, 211, 238, 0.95) 0%, rgba(168, 85, 247, 0.45) 40%, transparent 70%)"
                    : elegantBurst
                      ? "radial-gradient(circle, rgba(253, 224, 71, 0.95) 0%, rgba(251, 191, 36, 0.5) 38%, rgba(168, 85, 247, 0.18) 58%, transparent 72%)"
                      : "radial-gradient(circle, rgba(253, 224, 71, 0.95) 0%, rgba(250, 204, 21, 0.4) 40%, transparent 70%)",
                  animation: "coinPickupFlash 0.38s ease-out forwards",
                }}
              />
              {[...Array(coinBurstCount)].map((_, i) => (
                <div
                  key={i}
                  className={`absolute left-1/2 top-1/2 w-2 h-2 rounded-full ${
                    spaceBurst
                      ? i % 2 === 0
                        ? "bg-cyan-300"
                        : "bg-purple-400"
                      : elegantBurst
                        ? i % 2 === 0
                          ? "bg-amber-200"
                          : "bg-yellow-400"
                        : "bg-yellow-300"
                  }`}
                  style={{
                    animation: `coinBurst 0.55s ease-out forwards`,
                    animationDelay: `${i * 0.025}s`,
                    transform: `rotate(${(i * 360) / coinBurstCount}deg) translate(-50%, -50%) translateY(-10px)`,
                    boxShadow: spaceBurst
                      ? "0 0 6px rgba(34,211,238,0.95)"
                      : elegantBurst
                        ? "0 0 7px rgba(251,191,36,0.95)"
                        : "0 0 6px rgba(250,204,21,0.95)",
                  }}
                />
              ))}
              <div
                className={`absolute left-1/2 top-1/2 w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                  spaceBurst
                    ? "border-cyan-200/80"
                    : elegantBurst
                      ? "border-amber-100/90"
                      : "border-amber-200/80"
                }`}
                style={{ animation: "coinRing 0.45s ease-out forwards" }}
              />
              <span
                className={`absolute left-1/2 top-0 -translate-x-1/2 text-[10px] font-black whitespace-nowrap ${
                  spaceBurst ? "text-cyan-100" : elegantBurst ? "text-amber-50" : "text-amber-100"
                }`}
                style={{
                  fontFamily: "serif",
                  textShadow: spaceBurst
                    ? "0 0 8px rgba(34,211,238,1), 0 0 12px rgba(168,85,247,0.65), 0 1px 2px rgba(0,0,0,0.8)"
                    : elegantBurst
                      ? "0 0 9px rgba(253,224,71,1), 0 0 14px rgba(251,191,36,0.75), 0 1px 2px rgba(0,0,0,0.8)"
                      : "0 0 8px rgba(251,191,36,1), 0 1px 2px rgba(0,0,0,0.8)",
                  animation: "coinPickupFloat 0.65s ease-out forwards",
                }}
              >
                +1 π
              </span>
            </div>
          )
        })}
        {/* Shield bubble around player - proportional and clean */}
        {isShieldActive && (
          <div
            className="absolute z-35 pointer-events-none"
            style={{
              left: `calc(${playerX}% - 58px)`,
              bottom: "0%",
              width: "116px",
              height: "116px",
            }}
          >
            {/* Outer glow ring */}
            <div
              className="absolute inset-[-12px] rounded-full"
              style={{
                background: "radial-gradient(circle, rgba(59,130,246,0.5) 0%, rgba(59,130,246,0.15) 50%, transparent 70%)",
                animation: "shieldOuterPulse 1.2s ease-in-out infinite",
              }}
            />
            {/* Main shield bubble - glass effect */}
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.3) 0%, rgba(147,197,253,0.3) 15%, rgba(59,130,246,0.18) 40%, rgba(59,130,246,0.08) 70%, transparent 100%)",
                border: "3px solid rgba(96,165,250,0.85)",
                boxShadow: "0 0 35px rgba(59,130,246,0.7), 0 0 70px rgba(59,130,246,0.4), inset 0 0 30px rgba(147,197,253,0.5), inset 0 -20px 40px rgba(59,130,246,0.2)",
                animation: "shieldBubble 1.5s ease-in-out infinite",
                ...(isStage2BackgroundVisible ? {} : { backdropFilter: "blur(2px)" }),
              }}
            />
            {/* Top highlight shine */}
            <div
              className="absolute top-4 left-6 w-6 h-8 bg-white/45 rounded-full blur-sm"
              style={{ transform: "rotate(-25deg)", animation: "shieldShine 2s ease-in-out infinite" }}
            />
            {/* Rotating edge shimmer */}
            <div
              className="absolute inset-1 rounded-full pointer-events-none overflow-hidden"
              style={{ animation: "shieldRotate 4s linear infinite" }}
            >
              <div
                className="absolute w-8 h-full"
                style={{
                  left: "50%",
                  background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)",
                  transform: "translateX(-50%)",
                }}
              />
            </div>
            {/* Energy particles orbiting */}
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-full bg-blue-200"
                style={{
                  top: "50%",
                  left: "50%",
                  boxShadow: "0 0 8px rgba(147,197,253,0.9), 0 0 16px rgba(59,130,246,0.5)",
                  animation: `shieldOrbit 3s linear infinite`,
                  animationDelay: `${i * 0.5}s`,
                  transformOrigin: "0 0",
                }}
              />
            ))}
          </div>
        )}
      </div>
      <div className="absolute bottom-0 left-0 right-0 z-40 flex items-center justify-center px-6 pb-4 pt-3 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/40 to-transparent"></div>
        <div className="relative flex flex-col items-center gap-1.5 z-10">
          {moveHintActive && (
            <p
              className="text-[10px] font-medium uppercase tracking-[0.16em] transition-opacity duration-500 pointer-events-none mb-0.5"
              style={{
                color: "rgba(255,255,255,0.72)",
                opacity: moveHintOpacity,
                textShadow: "0 0 12px rgba(168,85,247,0.35), 0 1px 2px rgba(0,0,0,0.4)",
              }}
            >
              Tap anywhere to move
            </p>
          )}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
            }}
            onClick={(e) => {
              e.stopPropagation()
              handlePause()
            }}
            className="pointer-events-auto w-14 h-14 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95"
            style={{
              background: "linear-gradient(145deg, rgba(251, 191, 36, 0.9) 0%, rgba(217, 119, 6, 0.95) 100%)",
              boxShadow: "0 4px 15px rgba(251, 191, 36, 0.4), inset 0 2px 0 rgba(255, 255, 255, 0.3)",
              border: "2px solid rgba(253, 224, 71, 0.6)",
            }}
            aria-label="Pause game"
          >
            <div className="flex gap-1">
              <div className="w-2 h-5 bg-slate-800 rounded-sm"></div>
              <div className="w-2 h-5 bg-slate-800 rounded-sm"></div>
            </div>
          </button>
        </div>
      </div>
      {isPaused && (
        <div
          className="absolute inset-0 z-[60] flex items-center justify-center touch-none"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" />
          <div className="relative bg-slate-800/90 backdrop-blur-sm rounded-2xl p-6 text-center border border-slate-600 shadow-[0_0_40px_rgba(168,85,247,0.25)]">
            <h2 className="text-2xl font-bold text-white mb-4">Paused</h2>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation()
                e.preventDefault()
              }}
              onClick={(e) => {
                e.stopPropagation()
                handleResume()
              }}
              className="px-8 py-3 rounded-xl font-bold text-slate-900"
              style={{
                background: "linear-gradient(to bottom, #fcd34d, #f59e0b, #d97706)",
                boxShadow: "0 0 20px rgba(251, 191, 36, 0.5)",
              }}
            >
              Resume
            </button>
          </div>
        </div>
      )}
      {showRules && <RulesOverlay onClose={handleToggleRulesClick} />}
    </div>
  )
}
// Game Over Screen
function GameOverScreen({
  score,
  character,
  playerName,
  piUsername,
  leaderboard,
  gameStats,
  isNewHighScore,
  finalGameTime,
  onRestart,
  onMainMenu,
  audioManager,
  paymentStatus,
}: {
  score: number
  character: Character
  playerName: string
  piUsername?: string
  leaderboard: LeaderboardEntry[]
  gameStats: GameStats | null
  isNewHighScore: boolean
  finalGameTime: number
  onRestart: () => void
  onMainMenu: () => void
  audioManager: GameAudioManager
  paymentStatus: PaymentStatus
}) {
  const won = false // Endless mode
  const charData = characters.find((c) => c.id === character) || characters[0]
  const isPayoutProcessing = paymentStatus === "processing" || paymentStatus === "approved"
  const payoutCompleted = paymentStatus === "completed"
  const handleRestart = () => {
    audioManager.playClick()
    onRestart()
  }
  const handleMainMenu = () => {
    audioManager.playClick()
    onMainMenu()
  }
  // Find player rank in leaderboard
  const playerRank = leaderboard.findIndex((e) => e.pi_username === (leaderboard.find((l) => l.name === playerName)?.pi_username || playerName)) + 1
  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-start px-4 overflow-y-auto py-6"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(30, 10, 60, 0.85), rgba(20, 10, 40, 0.95)), url('https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0339-OpZnv73qFruOKhLEcmF5BzWXqmPYpJ.png')`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="w-full max-w-sm flex flex-col items-center gap-4">
        {/* NEW HIGH SCORE animated banner */}
        {isNewHighScore && (
          <div className="relative w-full">
            <div
              className="relative flex items-center justify-center gap-2 px-6 py-3 rounded-2xl border-2 border-yellow-400/70 overflow-hidden"
              style={{
                background: "linear-gradient(135deg, rgba(250,204,21,0.15) 0%, rgba(251,191,36,0.05) 50%, rgba(250,204,21,0.15) 100%)",
                animation: "highScorePulse 2s ease-in-out infinite",
              }}
            >
              <div
                className="absolute inset-0 opacity-30"
                style={{
                  background: "linear-gradient(90deg, transparent, rgba(250,204,21,0.4), transparent)",
                  animation: "highScoreSweep 2.5s ease-in-out infinite",
                }}
              />
              <Star className="w-5 h-5 text-yellow-400 flex-shrink-0" style={{ animation: "highScoreStar 1s ease-in-out infinite" }} />
              <span
                className="text-yellow-300 font-black text-lg uppercase tracking-wider"
                style={{ animation: "highScoreText 1.5s ease-in-out infinite", textShadow: "0 0 20px rgba(250,204,21,0.6)" }}
              >
                New High Score!
              </span>
              <Star className="w-5 h-5 text-yellow-400 flex-shrink-0" style={{ animation: "highScoreStar 1s ease-in-out infinite 0.5s" }} />
            </div>
            {/* Particle bursts */}
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="absolute w-1.5 h-1.5 rounded-full"
                style={{
                  left: `${12 + i * 11}%`,
                  top: "-4px",
                  background: i % 2 === 0 ? "#fbbf24" : "#a855f7",
                  animation: `highScoreParticle 2s ease-out infinite ${i * 0.2}s`,
                }}
              />
            ))}
          </div>
        )}
        {/* Character + Score header */}
        <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl p-5 text-center border border-slate-600 w-full">
          <div className="w-16 h-16 mx-auto mb-2 overflow-visible">
            <img
              src={charData.image}
              alt={charData.name}
              className={`w-full h-full object-contain ${won ? "" : "grayscale opacity-70"}`}
              style={playerSpritePresenceStyle(getPlayerSpritePresence(character))}
            />
          </div>
          <h1 className={`text-2xl font-bold mb-1 ${won ? "text-yellow-400" : "text-red-400"}`}>
            {won ? "Victory!" : "Game Over"}
          </h1>
          {playerName && <p className="text-slate-300 text-sm mb-3">Well played, {playerName}!</p>}
          {/* Payout notification for winners */}
          {won && (
            <div className={`mb-3 px-4 py-2 rounded-xl border ${
              payoutCompleted
                ? "bg-green-900/40 border-green-500/50"
                : isPayoutProcessing
                  ? "bg-yellow-900/40 border-yellow-500/50"
                  : "bg-slate-800/50 border-slate-600"
            }`}>
              {isPayoutProcessing ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 text-yellow-400 animate-spin" />
                  <span className="text-yellow-300 text-sm font-medium">PROCESSING PAYOUT...</span>
                </div>
              ) : payoutCompleted ? (
                <div className="flex items-center justify-center gap-2">
                  <Wallet className="w-4 h-4 text-green-400" />
                  <span className="text-green-300 text-sm font-medium">
                    {"You won"} {PAYOUT_AMOUNT} {"Pi!"}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <Wallet className="w-4 h-4 text-yellow-400" />
                  <span className="text-yellow-300 text-sm font-medium">
                    {"Win Reward:"} {PAYOUT_AMOUNT} {"Pi"}
                  </span>
                </div>
              )}
            </div>
          )}
          {/* Score and Time display */}
          <div className="flex items-center justify-center gap-8">
            <div className="text-center">
              <p className="text-slate-400 text-xs mb-1">Your Score</p>
              <div className="flex items-center justify-center gap-1">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-yellow-300 to-yellow-600 flex items-center justify-center">
                  <span className="text-xs font-bold text-yellow-900" style={{ fontFamily: "serif" }}>
                    {"\u03C0"}
                  </span>
                </div>
                <span className="text-3xl font-bold text-yellow-400 tabular-nums">{score}</span>
              </div>
            </div>
            <div className="text-center">
              <p className="text-slate-400 text-xs mb-1">Time</p>
              <span className="text-2xl font-bold text-cyan-400 font-mono tabular-nums">
                {formatTimeHundredths(finalGameTime)}
              </span>
            </div>
          </div>
        </div>
        {/* Game Stats card */}
        {gameStats && (
          <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl px-5 py-4 border border-purple-500/30 w-full">
            <h3 className="text-purple-400 text-sm font-bold mb-4 uppercase tracking-widest text-center">
              Your Stats
            </h3>
            <div className="grid grid-cols-3 gap-3 text-center max-w-[280px] mx-auto">
              <div className="bg-slate-900/60 rounded-xl py-3 px-2 border border-slate-700/50">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider mb-1">Games</p>
                <p className="text-white font-bold text-lg tabular-nums">{gameStats.total_games}</p>
              </div>
              <div className="bg-slate-900/60 rounded-xl py-3 px-2 border border-slate-700/50">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider mb-1">
                  Total <span style={{ fontFamily: "serif" }}>{"\u03C0"}</span>
                </p>
                <p className="text-yellow-400 font-bold text-lg tabular-nums">{gameStats.total_coins}</p>
              </div>
              <div className="bg-slate-900/60 rounded-xl py-3 px-2 border border-purple-500/25">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider mb-1">Best Score</p>
                <p className="text-purple-400 font-bold text-lg tabular-nums">{gameStats.best_score}</p>
              </div>
            </div>
          </div>
        )}
        {/* Leaderboard */}
        <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl p-4 border border-yellow-500/30 w-full">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <h3 className="text-yellow-400 text-sm font-bold uppercase tracking-widest">Global Top 10</h3>
            <Trophy className="w-5 h-5 text-yellow-400" />
          </div>
          {console.log("GAMEOVER LEADERBOARD", leaderboard)}
          {leaderboard.length > 0 ? (
            <div className="space-y-1.5">
              {leaderboard.slice(0, 10).map((entry, index) => {
                window.__debugLeaderboard = leaderboard;
                console.log(entry)
                const isCurrentPlayer =
                  (piUsername && entry.pi_username === piUsername) ||
                  entry.pi_username === playerName ||
                  entry.pi_username === piUsername ||
                  (entry.pi_username || entry.username) === playerName ||
                  entry.username === playerName
                const medalIcons = ["\u{1F947}", "\u{1F948}", "\u{1F949}"]
                const displayTime = formatLeaderboardDisplayTime(entry)
                return (
                  <div
                    key={entry.id ?? `${entry.pi_username ??entry.player_name }-${index}`}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg transition-all ${
                      isCurrentPlayer
                        ? "bg-yellow-500/15 border border-yellow-500/40 shadow-[0_0_12px_rgba(250,204,21,0.15)]"
                        : index < 3
                          ? "bg-slate-800/70 border border-slate-700/50"
                          : "bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex-shrink-0 w-7 text-center">
                        {index < 3 ? (
                          <span className="text-base">{medalIcons[index]}</span>
                        ) : (
                          <span className="text-sm font-bold text-slate-500">{index + 1}</span>
                        )}
                      </span>
                      <span className={`text-sm  ${isCurrentPlayer ? "text-yellow-300 font-semibold" : "text-white"}`}>
                      {String(
  entry.name ||
  entry.pi_username ||
  entry.username ||
  entry.player_name ||
  entry.user ||
  "Anonymous"
)}
                        {isCurrentPlayer && <span className="text-yellow-500 text-xs ml-1">(you)</span>}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                      {displayTime ? (
                        <span className="text-[10px] font-mono tabular-nums text-cyan-400/90">
                          {displayTime}
                        </span>
                      ) : null}
                      <span className="text-xs text-yellow-900 font-bold bg-gradient-to-br from-yellow-300 to-yellow-500 rounded-full w-5 h-5 flex items-center justify-center" style={{ fontFamily: "serif" }}>
                        {"\u03C0"}
                      </span>
                      <span className={`text-sm font-bold tabular-nums ${index < 3 ? "text-yellow-400" : "text-slate-300"}`}>
                        {entry.score}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-slate-500 text-sm text-center py-4">Loading leaderboard...</p>
          )}
          {playerRank > 10 && (
            <div className="mt-3 pt-3 border-t border-slate-700 text-center">
              <span className="text-slate-400 text-xs">Your rank: </span>
              <span className="text-yellow-400 text-sm font-bold">#{playerRank}</span>
            </div>
          )}
        </div>
        {/* Action buttons */}
        <div className="flex gap-3 w-full">
          <button
            onClick={handleMainMenu}
            className="flex-1 px-4 py-3 rounded-xl text-base font-bold text-white transition-all hover:scale-105 active:scale-95 bg-slate-700 hover:bg-slate-600 border border-slate-500"
          >
            Main Menu
          </button>
          <button
            onClick={handleRestart}
            className="flex-1 px-4 py-3 rounded-xl text-base font-bold text-slate-900 transition-all hover:scale-105 active:scale-95"
            style={{
              background: "linear-gradient(to bottom, #fcd34d, #f59e0b, #d97706)",
              boxShadow: "0 0 25px rgba(251, 191, 36, 0.5)",
            }}
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  )
}
// Main Game Component
export default function PiNetworkAdventures() {
  const [gameState, setGameState] = useState<GameState>("start")
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(5)
  const [playerX, setPlayerX] = useState(50)
  const [facingDirection, setFacingDirection] = useState(1)
  const [coins, setCoins] = useState<Coin[]>([])
  const [hearts, setHearts] = useState<HeartPickup[]>([])
  const [shields, setShields] = useState<ShieldPickup[]>([])
  const [projectiles, setProjectiles] = useState<Projectile[]>([])
  const [isShieldActive, setIsShieldActive] = useState(false)
  const [shieldTimeLeft, setShieldTimeLeft] = useState(0)
  const [gameTime, setGameTime] = useState(0) // Whole seconds (move-hint logic only)
  const [gameElapsedHundredths, setGameElapsedHundredths] = useState(0) // Display + completion (1/100 s)
  const [birds, setBirds] = useState<FlyingBird[]>([])
  const [isThunderActive, setIsThunderActive] = useState(false)
  const [isPhase2Cinematic, setIsPhase2Cinematic] = useState(false)
  const [stage2CinematicText, setStage2CinematicText] = useState<
    "stage1_complete" | "get_ready" | null
  >(null)
  const [stage2FadeOut, setStage2FadeOut] = useState(false)
  const [isPhase2Active, setIsPhase2Active] = useState(false)
  const [isStage2BackgroundVisible, setIsStage2BackgroundVisible] = useState(false)
  const [isVictoryEndingCinematic, setIsVictoryEndingCinematic] = useState(false)
  const [victoryEndingGameplayFade, setVictoryEndingGameplayFade] = useState(false)
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; vx: number; vy: number }[]>([])
  const [screenShake, setScreenShake] = useState(false)
  const [difficultyPulseKey, setDifficultyPulseKey] = useState(0)
  const lastDifficultyTierRef = useRef(0)
  const [coinCollectEffects, setCoinCollectEffects] = useState<
    { id: number; x: number; y: number; theme: HeroPickupTheme }[]
  >([])
  const [bonusPackages, setBonusPackages] = useState<BonusPackage[]>([])
  const [rewardPopups, setRewardPopups] = useState<RewardPopup[]>([])
  const [finalGameTime, setFinalGameTime] = useState(0) // Final run time in hundredths when game ends
  const [selectedCharacter, setSelectedCharacter] = useState<Character>("pibob")
  const [selectedPiBobSkin, setSelectedPiBobSkin] = useState<PiBobSkinId>("classic")
  const [selectedPiLilySkin, setSelectedPiLilySkin] = useState<PiLilySkinId>("classic")
  const selectedPiBobSkinRef = useRef<PiBobSkinId>("classic")
  const selectedPiLilySkinRef = useRef<PiLilySkinId>("classic")
  const selectedCharacterRef = useRef<Character>("pibob")
  const [isPimimiUnlocked, setIsPimimiUnlocked] = useState(false)
  const [isPibobSpaceUnlocked, setIsPibobSpaceUnlocked] = useState(false)
  const [isPibobElegantUnlocked, setIsPibobElegantUnlocked] = useState(false)
  const [isPililySportUnlocked, setIsPililySportUnlocked] = useState(false)
  const [isPililyGoldenUnlocked, setIsPililyGoldenUnlocked] = useState(false)
  const [showPimimiUnlockPopup, setShowPimimiUnlockPopup] = useState(false)
  const [showPibobSpaceUnlockPopup, setShowPibobSpaceUnlockPopup] = useState(false)
  const [showPibobElegantUnlockPopup, setShowPibobElegantUnlockPopup] = useState(false)
  const [showPililySportUnlockPopup, setShowPililySportUnlockPopup] = useState(false)
  const [showPililyGoldenUnlockPopup, setShowPililyGoldenUnlockPopup] = useState(false)
  const [showVictoryThankYouPopup, setShowVictoryThankYouPopup] = useState(false)
  const [stageAnnouncementText, setStageAnnouncementText] = useState<string | null>(null)
  const [showStage1Go, setShowStage1Go] = useState(false)
  const isPimimiUnlockedRef = useRef(false)
  const isPibobSpaceUnlockedRef = useRef(false)
  const isPibobElegantUnlockedRef = useRef(false)
  const isPililySportUnlockedRef = useRef(false)
  const isPililyGoldenUnlockedRef = useRef(false)
  const pendingPimimiUnlockRef = useRef(false)
  const pendingPibobSpaceUnlockRef = useRef(false)
  const pendingPibobElegantUnlockRef = useRef(false)
  const pendingPililySportUnlockRef = useRef(false)
  const pendingPililyGoldenUnlockRef = useRef(false)
  const stageAnnouncementTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevCountdownRef = useRef<number | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [showRules, setShowRules] = useState(false)
  const [isPlayerHit, setIsPlayerHit] = useState(false)
  const [collectFeedbackKey, setCollectFeedbackKey] = useState(0)
  const [collectAnimActive, setCollectAnimActive] = useState(false)
  const collectAnimClearRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [collectGlanceTurn, setCollectGlanceTurn] = useState(0)
  const [coinArenaShakeKey, setCoinArenaShakeKey] = useState(0)
  const coinCollectEffectIdRef = useRef(0)
  const [playerName, setPlayerName] = useState("")
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [gameStats, setGameStats] = useState<GameStats | null>(null)
  const [isNewHighScore, setIsNewHighScore] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null) // null = off; 5?0 = pre-game countdown after payment
  // Pi Network authentication and payments
  const {
    user: piUser,
    isLoading: piIsLoading,
    isInitializing: piIsInitializing,
    error: piError,
    signIn: piSignIn,
    paymentStatus,
    paymentError,
    createEntryPayment,
    createWinnerPayout,
    resetPaymentStatus,
  } = usePiAuth()
  
  // Track if payout has been triggered for current game
  const [payoutTriggered, setPayoutTriggered] = useState(false)
  // Signal a win from inside setScore callback (cannot run async from setState)
  const [pendingWin, setPendingWin] = useState<number | null>(null)
  const audioManagerRef = useRef<GameAudioManager | null>(null)
  if (!audioManagerRef.current) {
    audioManagerRef.current = getAudioManager()
  }
  const audioManager = audioManagerRef.current
  const leaderboardFetchGenRef = useRef(0)
  const applyLeaderboard = useCallback((entries: LeaderboardEntry[], source: string, fetchGen: number) => {
    if (fetchGen !== leaderboardFetchGenRef.current) {
      console.log(
        `[Leaderboard] Ignoring stale refresh from "${source}" (gen ${fetchGen} ? ${leaderboardFetchGenRef.current})`
      )
      return
    }
    
    const fixedEntries = entries.map((entry) => ({
      ...entry,
      pi_username:
        entry.pi_username?.trim() ||
        (entry as { player_name?: string }).player_name?.trim() ||
        entry.name?.trim() ||
        "Anonymous",
    }))
    setLeaderboard(fixedEntries)
    console.log(`[Leaderboard] Leaderboard refreshed (${source})`)
  }, [])
  const refreshLeaderboardState = useCallback(
    async (source: string): Promise<LeaderboardEntry[]> => {
      const fetchGen = ++leaderboardFetchGenRef.current
      console.log(`[Leaderboard] Fetching latest from Supabase (${source})?`)
      const entries = await fetchLeaderboard()
      applyLeaderboard(entries, source, fetchGen)
      return entries
    },
    [applyLeaderboard]
  )

  const showStageAnnouncement = useCallback((text: string, durationMs = 1250) => {
    if (stageAnnouncementTimerRef.current) {
      clearTimeout(stageAnnouncementTimerRef.current)
      stageAnnouncementTimerRef.current = null
    }
    setStageAnnouncementText(text)
    stageAnnouncementTimerRef.current = setTimeout(() => {
      setStageAnnouncementText(null)
      stageAnnouncementTimerRef.current = null
    }, durationMs)
  }, [])

  const cachePimimiUnlock = useCallback((username?: string) => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem(PIMIMI_UNLOCK_STORAGE_KEY)
      const parsed = raw
        ? (JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] })
        : { unlocked: false, unlockedUsers: [] as string[] }
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (username && !unlockedUsers.includes(username)) {
        unlockedUsers.push(username)
      }
      window.localStorage.setItem(
        PIMIMI_UNLOCK_STORAGE_KEY,
        JSON.stringify({ unlocked: true, unlockedUsers })
      )
    } catch {
      // Cache only; Supabase is source of truth.
    }
  }, [])

  const applyPimimiUnlockedState = useCallback((unlocked: boolean) => {
    isPimimiUnlockedRef.current = unlocked
    setIsPimimiUnlocked(unlocked)
  }, [])

  const syncPimimiUnlockFromServer = useCallback(
    async (username: string) => {
      if (pendingPimimiUnlockRef.current) {
        const saved = await savePimimiUnlockToSupabase(username)
        if (saved) {
          pendingPimimiUnlockRef.current = false
          applyPimimiUnlockedState(true)
          cachePimimiUnlock(username)
          return
        }
      }

      const stats = await fetchGameStats(username)
      if (stats?.pimimi_unlocked) {
        applyPimimiUnlockedState(true)
        cachePimimiUnlock(username)
      } else if (!pendingPimimiUnlockRef.current) {
        applyPimimiUnlockedState(false)
      }
    },
    [applyPimimiUnlockedState, cachePimimiUnlock]
  )

  const unlockPimimi = useCallback(() => {
    if (isPimimiUnlockedRef.current) return false
    applyPimimiUnlockedState(true)
    const username = piUser?.username
    if (username) {
      void savePimimiUnlockToSupabase(username).then((saved) => {
        if (saved) cachePimimiUnlock(username)
        else pendingPimimiUnlockRef.current = true
      })
    } else {
      pendingPimimiUnlockRef.current = true
    }
    return true
  }, [applyPimimiUnlockedState, cachePimimiUnlock, piUser?.username])

  const cachePibobSpaceUnlock = useCallback((username?: string) => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem(PIBOB_SPACE_UNLOCK_STORAGE_KEY)
      const parsed = raw
        ? (JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] })
        : { unlocked: false, unlockedUsers: [] as string[] }
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (username && !unlockedUsers.includes(username)) {
        unlockedUsers.push(username)
      }
      window.localStorage.setItem(
        PIBOB_SPACE_UNLOCK_STORAGE_KEY,
        JSON.stringify({ unlocked: true, unlockedUsers })
      )
    } catch {
      // Cache only; Supabase is source of truth.
    }
  }, [])

  const applyPibobSpaceUnlockedState = useCallback((unlocked: boolean) => {
    isPibobSpaceUnlockedRef.current = unlocked
    setIsPibobSpaceUnlocked(unlocked)
  }, [])

  const syncPibobSpaceUnlockFromServer = useCallback(
    async (username: string) => {
      if (pendingPibobSpaceUnlockRef.current) {
        const saved = await savePibobSpaceUnlockToSupabase(username)
        if (saved) {
          pendingPibobSpaceUnlockRef.current = false
          applyPibobSpaceUnlockedState(true)
          cachePibobSpaceUnlock(username)
          return
        }
      }

      const stats = await fetchGameStats(username)
      if (stats?.pibob_space_unlocked) {
        applyPibobSpaceUnlockedState(true)
        cachePibobSpaceUnlock(username)
      } else if (!pendingPibobSpaceUnlockRef.current) {
        applyPibobSpaceUnlockedState(false)
      }
    },
    [applyPibobSpaceUnlockedState, cachePibobSpaceUnlock]
  )

  const unlockPibobSpace = useCallback(() => {
    if (isPibobSpaceUnlockedRef.current) return false
    applyPibobSpaceUnlockedState(true)
    const username = piUser?.username
    if (username) {
      void savePibobSpaceUnlockToSupabase(username).then((saved) => {
        if (saved) cachePibobSpaceUnlock(username)
        else pendingPibobSpaceUnlockRef.current = true
      })
    } else {
      pendingPibobSpaceUnlockRef.current = true
    }
    return true
  }, [applyPibobSpaceUnlockedState, cachePibobSpaceUnlock, piUser?.username])

  const cachePibobElegantUnlock = useCallback((username?: string) => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem(PIBOB_ELEGANT_UNLOCK_STORAGE_KEY)
      const parsed = raw
        ? (JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] })
        : { unlocked: false, unlockedUsers: [] as string[] }
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (username && !unlockedUsers.includes(username)) {
        unlockedUsers.push(username)
      }
      window.localStorage.setItem(
        PIBOB_ELEGANT_UNLOCK_STORAGE_KEY,
        JSON.stringify({ unlocked: true, unlockedUsers })
      )
    } catch {
      // Cache only; Supabase is source of truth.
    }
  }, [])

  const applyPibobElegantUnlockedState = useCallback((unlocked: boolean) => {
    isPibobElegantUnlockedRef.current = unlocked
    setIsPibobElegantUnlocked(unlocked)
  }, [])

  const syncPibobElegantUnlockFromServer = useCallback(
    async (username: string) => {
      if (pendingPibobElegantUnlockRef.current) {
        const saved = await savePibobElegantUnlockToSupabase(username)
        if (saved) {
          pendingPibobElegantUnlockRef.current = false
          applyPibobElegantUnlockedState(true)
          cachePibobElegantUnlock(username)
          return
        }
      }

      const stats = await fetchGameStats(username)
      if (stats?.pibob_elegant_unlocked) {
        applyPibobElegantUnlockedState(true)
        cachePibobElegantUnlock(username)
      } else if (!pendingPibobElegantUnlockRef.current) {
        applyPibobElegantUnlockedState(false)
      }
    },
    [applyPibobElegantUnlockedState, cachePibobElegantUnlock]
  )

  const unlockPibobElegant = useCallback(() => {
    if (isPibobElegantUnlockedRef.current) return false
    applyPibobElegantUnlockedState(true)
    const username = piUser?.username
    if (username) {
      void savePibobElegantUnlockToSupabase(username).then((saved) => {
        if (saved) cachePibobElegantUnlock(username)
        else pendingPibobElegantUnlockRef.current = true
      })
    } else {
      pendingPibobElegantUnlockRef.current = true
    }
    return true
  }, [applyPibobElegantUnlockedState, cachePibobElegantUnlock, piUser?.username])

  const cachePililySportUnlock = useCallback((username?: string) => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem(PILILY_SPORT_UNLOCK_STORAGE_KEY)
      const parsed = raw
        ? (JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] })
        : { unlocked: false, unlockedUsers: [] as string[] }
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (username && !unlockedUsers.includes(username)) {
        unlockedUsers.push(username)
      }
      window.localStorage.setItem(
        PILILY_SPORT_UNLOCK_STORAGE_KEY,
        JSON.stringify({ unlocked: true, unlockedUsers })
      )
    } catch {
      // Cache only; Supabase is source of truth.
    }
  }, [])

  const applyPililySportUnlockedState = useCallback((unlocked: boolean) => {
    isPililySportUnlockedRef.current = unlocked
    setIsPililySportUnlocked(unlocked)
  }, [])

  const syncPililySportUnlockFromServer = useCallback(
    async (username: string) => {
      if (pendingPililySportUnlockRef.current) {
        const saved = await savePililySportUnlockToSupabase(username)
        if (saved) {
          pendingPililySportUnlockRef.current = false
          applyPililySportUnlockedState(true)
          cachePililySportUnlock(username)
          return
        }
      }

      const stats = await fetchGameStats(username)
      if (stats?.pilily_sport_unlocked) {
        applyPililySportUnlockedState(true)
        cachePililySportUnlock(username)
      } else if (!pendingPililySportUnlockRef.current) {
        applyPililySportUnlockedState(false)
      }
    },
    [applyPililySportUnlockedState, cachePililySportUnlock]
  )

  const unlockPililySport = useCallback(() => {
    if (isPililySportUnlockedRef.current) return false
    applyPililySportUnlockedState(true)
    const username = piUser?.username
    if (username) {
      void savePililySportUnlockToSupabase(username).then((saved) => {
        if (saved) cachePililySportUnlock(username)
        else pendingPililySportUnlockRef.current = true
      })
    } else {
      pendingPililySportUnlockRef.current = true
    }
    return true
  }, [applyPililySportUnlockedState, cachePililySportUnlock, piUser?.username])

  const cachePililyGoldenUnlock = useCallback((username?: string) => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem(PILILY_GOLDEN_UNLOCK_STORAGE_KEY)
      const parsed = raw
        ? (JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] })
        : { unlocked: false, unlockedUsers: [] as string[] }
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (username && !unlockedUsers.includes(username)) {
        unlockedUsers.push(username)
      }
      window.localStorage.setItem(
        PILILY_GOLDEN_UNLOCK_STORAGE_KEY,
        JSON.stringify({ unlocked: true, unlockedUsers })
      )
    } catch {
      // Cache only; Supabase is source of truth.
    }
  }, [])

  const applyPililyGoldenUnlockedState = useCallback((unlocked: boolean) => {
    isPililyGoldenUnlockedRef.current = unlocked
    setIsPililyGoldenUnlocked(unlocked)
  }, [])

  const syncPililyGoldenUnlockFromServer = useCallback(
    async (username: string) => {
      if (pendingPililyGoldenUnlockRef.current) {
        const saved = await savePililyGoldenUnlockToSupabase(username)
        if (saved) {
          pendingPililyGoldenUnlockRef.current = false
          applyPililyGoldenUnlockedState(true)
          cachePililyGoldenUnlock(username)
          return
        }
      }

      const stats = await fetchGameStats(username)
      if (stats?.pilily_golden_unlocked) {
        applyPililyGoldenUnlockedState(true)
        cachePililyGoldenUnlock(username)
      } else if (!pendingPililyGoldenUnlockRef.current) {
        applyPililyGoldenUnlockedState(false)
      }
    },
    [applyPililyGoldenUnlockedState, cachePililyGoldenUnlock]
  )

  const unlockPililyGolden = useCallback(() => {
    if (isPililyGoldenUnlockedRef.current) return false
    applyPililyGoldenUnlockedState(true)
    const username = piUser?.username
    if (username) {
      void savePililyGoldenUnlockToSupabase(username).then((saved) => {
        if (saved) cachePililyGoldenUnlock(username)
        else pendingPililyGoldenUnlockRef.current = true
      })
    } else {
      pendingPililyGoldenUnlockRef.current = true
    }
    return true
  }, [applyPililyGoldenUnlockedState, cachePililyGoldenUnlock, piUser?.username])

  useEffect(() => {
    isPimimiUnlockedRef.current = isPimimiUnlocked
  }, [isPimimiUnlocked])

  useEffect(() => {
    isPibobSpaceUnlockedRef.current = isPibobSpaceUnlocked
  }, [isPibobSpaceUnlocked])

  useEffect(() => {
    isPibobElegantUnlockedRef.current = isPibobElegantUnlocked
  }, [isPibobElegantUnlocked])

  useEffect(() => {
    isPililySportUnlockedRef.current = isPililySportUnlocked
  }, [isPililySportUnlocked])

  useEffect(() => {
    isPililyGoldenUnlockedRef.current = isPililyGoldenUnlocked
  }, [isPililyGoldenUnlocked])

  useEffect(() => {
    if (typeof window === "undefined") return
    const username = piUser?.username
    if (!username) return
    try {
      const raw = window.localStorage.getItem(PIMIMI_UNLOCK_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] } | null
      if (!parsed) return
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (unlockedUsers.includes(username)) {
        applyPimimiUnlockedState(true)
      }
    } catch {
      // Ignore malformed cache.
    }
  }, [piUser?.username, applyPimimiUnlockedState])

  useEffect(() => {
    if (typeof window === "undefined") return
    const username = piUser?.username
    if (!username) return
    try {
      const raw = window.localStorage.getItem(PIBOB_SPACE_UNLOCK_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] } | null
      if (!parsed) return
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (unlockedUsers.includes(username)) {
        applyPibobSpaceUnlockedState(true)
      }
    } catch {
      // Ignore malformed cache.
    }
  }, [piUser?.username, applyPibobSpaceUnlockedState])

  useEffect(() => {
    if (typeof window === "undefined") return
    const username = piUser?.username
    if (!username) return
    try {
      const raw = window.localStorage.getItem(PIBOB_ELEGANT_UNLOCK_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] } | null
      if (!parsed) return
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (unlockedUsers.includes(username)) {
        applyPibobElegantUnlockedState(true)
      }
    } catch {
      // Ignore malformed cache.
    }
  }, [piUser?.username, applyPibobElegantUnlockedState])

  useEffect(() => {
    if (typeof window === "undefined") return
    const username = piUser?.username
    if (!username) return
    try {
      const raw = window.localStorage.getItem(PILILY_SPORT_UNLOCK_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] } | null
      if (!parsed) return
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (unlockedUsers.includes(username)) {
        applyPililySportUnlockedState(true)
      }
    } catch {
      // Ignore malformed cache.
    }
  }, [piUser?.username, applyPililySportUnlockedState])

  useEffect(() => {
    if (typeof window === "undefined") return
    const username = piUser?.username
    if (!username) return
    try {
      const raw = window.localStorage.getItem(PILILY_GOLDEN_UNLOCK_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { unlocked?: boolean; unlockedUsers?: string[] } | null
      if (!parsed) return
      const unlockedUsers = Array.isArray(parsed.unlockedUsers) ? parsed.unlockedUsers : []
      if (unlockedUsers.includes(username)) {
        applyPililyGoldenUnlockedState(true)
      }
    } catch {
      // Ignore malformed cache.
    }
  }, [piUser?.username, applyPililyGoldenUnlockedState])

  useEffect(() => {
    let storedSkin = readPiBobSkin()
    if (storedSkin === "elegant" && !isPibobElegantUnlockedRef.current) {
      storedSkin = "classic"
      writePiBobSkin("classic")
    }
    setSelectedPiBobSkin(storedSkin)
    setSelectedCharacter((current) => {
      if (current === "pibob" || current === "pibobspace" || current === "pibobelegant") {
        return piBobSkinToGameplayCharacter(storedSkin, {
          elegantUnlocked: isPibobElegantUnlockedRef.current,
        })
      }
      return current
    })
  }, [])

  /** Load saved skin label only; do not downgrade until Supabase unlock sync finishes. */
  useEffect(() => {
    setSelectedPiLilySkin(readPiLilySkin())
  }, [])

  const reconcilePiLilySkinFromUnlocks = useCallback(() => {
    let storedSkin = readPiLilySkin()
    if (storedSkin === "golden" && !isPililyGoldenUnlockedRef.current) {
      storedSkin = "classic"
      writePiLilySkin("classic")
    } else if (storedSkin === "sport" && !isPililySportUnlockedRef.current) {
      storedSkin = "classic"
      writePiLilySkin("classic")
    }
    setSelectedPiLilySkin(storedSkin)
    setSelectedCharacter((current) => {
      if (current === "pilily" || current === "pililysport" || current === "pililygolden") {
        return piLilySkinToGameplayCharacter(storedSkin, {
          goldenUnlocked: isPililyGoldenUnlockedRef.current,
        })
      }
      return current
    })
  }, [])

  const handleSelectPiBobSkin = useCallback((skin: PiBobSkinId) => {
    if (skin === "space" && !isPibobSpaceUnlockedRef.current) return
    if (skin === "elegant" && !isPibobElegantUnlockedRef.current) return
    writePiBobSkin(skin)
    setSelectedPiBobSkin(skin)
    setSelectedCharacter(
      piBobSkinToGameplayCharacter(skin, {
        elegantUnlocked: isPibobElegantUnlockedRef.current,
      })
    )
  }, [])

  const handleSelectPiLilySkin = useCallback((skin: PiLilySkinId) => {
    if (skin === "sport" && !isPililySportUnlockedRef.current) return
    if (skin === "golden" && !isPililyGoldenUnlockedRef.current) return
    writePiLilySkin(skin)
    setSelectedPiLilySkin(skin)
    setSelectedCharacter(
      piLilySkinToGameplayCharacter(skin, {
        goldenUnlocked: isPililyGoldenUnlockedRef.current,
      })
    )
  }, [])

  useEffect(() => {
    if (isPibobElegantUnlocked) return
    if (selectedPiBobSkin !== "elegant" && selectedCharacter !== "pibobelegant") return
    writePiBobSkin("classic")
    setSelectedPiBobSkin("classic")
    if (selectedCharacter === "pibobelegant") {
      setSelectedCharacter("pibob")
    }
  }, [isPibobElegantUnlocked, selectedPiBobSkin, selectedCharacter])

  useEffect(() => {
    if (isPibobSpaceUnlocked) return
    if (selectedPiBobSkin !== "space" && selectedCharacter !== "pibobspace") return
    writePiBobSkin("classic")
    setSelectedPiBobSkin("classic")
    if (selectedCharacter === "pibobspace") {
      setSelectedCharacter("pibob")
    }
  }, [isPibobSpaceUnlocked, selectedPiBobSkin, selectedCharacter])

  useEffect(() => {
    if (isPililyGoldenUnlocked) return
    if (selectedPiLilySkin !== "golden" && selectedCharacter !== "pililygolden") return
    writePiLilySkin("classic")
    setSelectedPiLilySkin("classic")
    if (selectedCharacter === "pililygolden") {
      setSelectedCharacter("pilily")
    }
  }, [isPililyGoldenUnlocked, selectedPiLilySkin, selectedCharacter])

  useEffect(() => {
    if (isPililySportUnlocked) return
    if (selectedPiLilySkin !== "sport" && selectedCharacter !== "pililysport") return
    writePiLilySkin("classic")
    setSelectedPiLilySkin("classic")
    if (selectedCharacter === "pililysport") {
      setSelectedCharacter("pilily")
    }
  }, [isPililySportUnlocked, selectedPiLilySkin, selectedCharacter])

  useEffect(() => {
    if (!isPimimiUnlocked && selectedCharacter === "pimimi") {
      setSelectedCharacter(piBobSkinToGameplayCharacter(selectedPiBobSkin))
    }
  }, [isPimimiUnlocked, selectedCharacter, selectedPiBobSkin])

  useEffect(() => {
    void refreshLeaderboardState("initial-load")
  }, [refreshLeaderboardState])
  // Poll only on main menu ? avoid racing game-over save with a stale GET
  useEffect(() => {
    if (gameState !== "start") return
    void refreshLeaderboardState("main-menu-open")
    const refreshInterval = setInterval(() => {
      void refreshLeaderboardState("main-menu-poll")
    }, 5000)
    return () => clearInterval(refreshInterval)
  }, [gameState, refreshLeaderboardState])
  // Fetch player stats + unlock flags when Pi user is authenticated
  useEffect(() => {
    const username = piUser?.username
    if (!username) return

    void fetchGameStats(username).then((stats) => {
      if (stats) setGameStats(stats)
    })

    let cancelled = false
    void (async () => {
      await Promise.all([
        syncPimimiUnlockFromServer(username),
        syncPibobSpaceUnlockFromServer(username),
        syncPibobElegantUnlockFromServer(username),
        syncPililySportUnlockFromServer(username),
        syncPililyGoldenUnlockFromServer(username),
      ])
      if (!cancelled) {
        reconcilePiLilySkinFromUnlocks()
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    piUser,
    syncPimimiUnlockFromServer,
    syncPibobSpaceUnlockFromServer,
    syncPibobElegantUnlockFromServer,
    syncPililySportUnlockFromServer,
    syncPililyGoldenUnlockFromServer,
    reconcilePiLilySkinFromUnlocks,
  ])
  const isPaymentInProgress =
    paymentStatus === "processing" || paymentStatus === "approved"
  const hadPreGameCountdownRef = useRef(false)
  useEffect(() => {
    audioManager.setMuted(!soundEnabled)
    if (!soundEnabled) return
    if (gameState === "start" && !isPaymentInProgress) {
      audioManager.playIntroMusic()
    } else if (gameState === "gameover") {
      audioManager.stopGameplayMusic()
    }
  }, [soundEnabled, gameState, audioManager, isPaymentInProgress])
  // Gameplay music only after countdown reaches GO ? not during payment or 5?0
  useEffect(() => {
    if (countdown !== null) {
      hadPreGameCountdownRef.current = true
    }
  }, [countdown])
  useEffect(() => {
    if (
      countdown !== null ||
      gameState !== "playing" ||
      !soundEnabled ||
      !hadPreGameCountdownRef.current
    ) {
      return
    }
    hadPreGameCountdownRef.current = false
    audioManager.playGameplayMusicAfterStartVoice()
  }, [countdown, gameState, soundEnabled, audioManager])
  const [piDark, setPiDark] = useState<Enemy>({
    id: 1,
    type: "pidark",
    x: 20,
    direction: 1,
    isShooting: false,
  })
  const [piBandit, setPiBandit] = useState<Enemy>({
    id: 2,
    type: "pibandit",
    x: 80,
    direction: -1,
    isShooting: false,
  })
  const piDarkXRef = useRef(piDark.x)
  const piBanditXRef = useRef(piBandit.x)
  const playerXRef = useRef(playerX)
  const gamePausedRef = useRef(false)
  useEffect(() => {
    selectedPiLilySkinRef.current = selectedPiLilySkin
  }, [selectedPiLilySkin])

  useEffect(() => {
    selectedCharacterRef.current = selectedCharacter
  }, [selectedCharacter])

  useEffect(() => {
    selectedPiBobSkinRef.current = selectedPiBobSkin
  }, [selectedPiBobSkin])

  const scoreRef = useRef(score)
  const livesRef = useRef(lives)
  const lastPlayerXRef = useRef(playerX)
  const isInvulnerableRef = useRef(false)
  const gameWonRef = useRef(false) // Prevents race condition: once true, blocks further damage/game-over
  const collectedCoinsRef = useRef<Set<number>>(new Set())
  const collectedBonusPackagesRef = useRef<Set<number>>(new Set())
  const spawnedBigBonusMilestonesRef = useRef<Set<number>>(new Set())
  const collectedHeartsRef = useRef<Set<number>>(new Set())
  const collectedShieldsRef = useRef<Set<number>>(new Set())
  const lastHeartScoreRef = useRef(0) // Track score at which last heart spawned
  const lastShieldScoreRef = useRef(0) // Track score at which last shield spawned
  const shieldActiveRef = useRef(false)
  const shieldTimeLeftRef = useRef(0)
  const shieldExpiryDebugPrevShieldRef = useRef(false)
  const gameArenaSizeRef = useRef<ArenaSize>({ width: 1, height: 1 })
  const handleArenaMetricsChange = useCallback((size: ArenaSize) => {
    const prev = gameArenaSizeRef.current
    if (
      isValidArenaSize(prev) &&
      isValidArenaSize(size) &&
      (prev.width !== size.width || prev.height !== size.height)
    ) {
      setProjectiles((prevProjectiles) =>
        prevProjectiles.map((p) => rescaleProjectileForArenaResize(p, prev, size))
      )
    }
    gameArenaSizeRef.current = size
  }, [])
  const lastThunderTimeRef = useRef(0)
  const MAX_LIVES = 5
  const gameStateRef = useRef(gameState)
  useEffect(() => {
    gameStateRef.current = gameState
    gamePausedRef.current = gameState === "paused"
  }, [gameState])
  useEffect(() => {
    shieldTimeLeftRef.current = shieldTimeLeft
  }, [shieldTimeLeft])
  const pauseGame = useCallback(() => {
    gamePausedRef.current = true
    audioManager.pauseActiveMusic()
    setGameState("paused")
  }, [audioManager])
  const resumeGame = useCallback(() => {
    gamePausedRef.current = false
    audioManager.resumeActiveMusic()
    setGameState("playing")
  }, [audioManager])
  useEffect(() => {
    if (gameState !== "playing" && gameState !== "paused") return
    const syncOnFocus = () => {
      if (!document.hidden) {
        audioManager.syncAudioOnFocus(gamePausedRef.current)
      }
    }
    document.addEventListener("visibilitychange", syncOnFocus)
    window.addEventListener("focus", syncOnFocus)
    return () => {
      document.removeEventListener("visibilitychange", syncOnFocus)
      window.removeEventListener("focus", syncOnFocus)
    }
  }, [gameState, audioManager])
  const piDarkCanShoot = useRef(true)
  const piBanditCanShoot = useRef(true)
  const alternateDoubleEnemyRef = useRef<1 | 2>(1)
  const enemyActiveShotsRef = useRef<{ 1: number; 2: number }>({ 1: 0, 2: 0 })
  const lastPost100ShotAtRef = useRef<{ 1: number; 2: number }>({ 1: 0, 2: 0 })
  const phase2TriggeredRef = useRef(false)
  const phase2ActiveRef = useRef(false)
  const phase2TransitionActiveRef = useRef(false)
  const phase2TransitionTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const clearPhase2TransitionTimers = useCallback(() => {
    phase2TransitionTimersRef.current.forEach(clearTimeout)
    phase2TransitionTimersRef.current = []
  }, [])
  /** Instant freeze at 300 coins ? must run synchronously before projectile tick */
  const armStage2VictoryFreeze = useCallback(() => {
    if (phase2TriggeredRef.current) return
    phase2TriggeredRef.current = true
    phase2TransitionActiveRef.current = true
    gameWonRef.current = true
    isInvulnerableRef.current = true
    piDarkCanShoot.current = false
    piBanditCanShoot.current = false
    enemyActiveShotsRef.current = { 1: 0, 2: 0 }
    setProjectiles([])
    setPiDark((prev) => ({ ...prev, isShooting: false }))
    setPiBandit((prev) => ({ ...prev, isShooting: false }))
    setIsPhase2Cinematic(true)
    setStage2CinematicText("stage1_complete")
    setStage2FadeOut(false)
  }, [])
  const resetStage2EnemyShooting = useCallback(() => {
    piDarkCanShoot.current = true
    piBanditCanShoot.current = true
    alternateDoubleEnemyRef.current = 1
    enemyActiveShotsRef.current = { 1: 0, 2: 0 }
    lastPost100ShotAtRef.current = { 1: 0, 2: 0 }
    setPiDark((prev) => ({ ...prev, isShooting: false }))
    setPiBandit((prev) => ({ ...prev, isShooting: false }))
  }, [])
  const triggerPhase2Transition = useCallback(() => {
    if (!phase2TriggeredRef.current) {
      armStage2VictoryFreeze()
    }
    clearPhase2TransitionTimers()
    audioManagerLoopRef.current.resetStage2GetReadyVoice()
    audioManagerLoopRef.current.fadeOutStage1MusicForPhase2()
    audioManagerLoopRef.current.playStageOneCompleteVoice()
    setIsStage2BackgroundVisible(false)
    setStage2CinematicText("stage1_complete")
    setStage2FadeOut(false)
    const queue = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms)
      phase2TransitionTimersRef.current.push(id)
    }
    const finishPhase2GameplayStart = () => {
      setIsPhase2Cinematic(false)
      setStage2CinematicText(null)
      setStage2FadeOut(false)
      phase2TransitionActiveRef.current = false
      phase2ActiveRef.current = true
      setIsPhase2Active(true)
      gameWonRef.current = false
      resetStage2EnemyShooting()
      lastDifficultyTierRef.current = 0
      setLives(5)
      livesRef.current = 5
      isInvulnerableRef.current = true
      setTimeout(() => {
        isInvulnerableRef.current = false
      }, 1200)
      audioManagerLoopRef.current.resetMusicIntensity()
      audioManagerLoopRef.current.playStageTwoGoVoice()
      showStageAnnouncement("STAGE 2 GO!", 1250)
      audioManagerLoopRef.current.updateMusicIntensity(0)
    }
    queue(() => {
      setStage2CinematicText("get_ready")
      audioManagerLoopRef.current.stopStageOneCompleteVoice()
      audioManagerLoopRef.current.playStage2GetReadyVoice(() => {
        setIsStage2BackgroundVisible(true)
        setBirds([])
        setParticles([])
        setIsThunderActive(false)
        setStage2FadeOut(true)
        queue(finishPhase2GameplayStart, PHASE2_FADE_OUT_MS)
      })
    }, PHASE2_TEXT_GET_READY_MS)
  }, [clearPhase2TransitionTimers, armStage2VictoryFreeze, resetStage2EnemyShooting, showStageAnnouncement])
  const triggerPhase2TransitionRef = useRef(triggerPhase2Transition)
  useEffect(() => {
    triggerPhase2TransitionRef.current = triggerPhase2Transition
  }, [triggerPhase2Transition])
  const victoryEndingTriggeredRef = useRef(false)
  const victoryEndingActiveRef = useRef(false)
  const victoryEndingTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const finalUnlockFlowTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const gameElapsedCentisRef = useRef(0)
  const completionTimeCentisRef = useRef<number | null>(null)
  const clearVictoryEndingTimers = useCallback(() => {
    victoryEndingTimersRef.current.forEach(clearTimeout)
    victoryEndingTimersRef.current = []
  }, [])
  const clearFinalUnlockFlowTimers = useCallback(() => {
    finalUnlockFlowTimersRef.current.forEach(clearTimeout)
    finalUnlockFlowTimersRef.current = []
  }, [])
  const triggerVictoryEnding = useCallback(() => {
    if (victoryEndingTriggeredRef.current) return
    victoryEndingTriggeredRef.current = true
    completionTimeCentisRef.current = gameElapsedCentisRef.current
    victoryEndingActiveRef.current = true
    gameWonRef.current = true
    isInvulnerableRef.current = true
    piDarkCanShoot.current = false
    piBanditCanShoot.current = false
    enemyActiveShotsRef.current = { 1: 0, 2: 0 }
    setProjectiles([])
    setPiDark((prev) => ({ ...prev, isShooting: false }))
    setPiBandit((prev) => ({ ...prev, isShooting: false }))
    setVictoryEndingGameplayFade(true)
    clearVictoryEndingTimers()
    if (!soundEnabled) {
      audioManager.stopGameplayMusic()
    }
    const queue = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms)
      victoryEndingTimersRef.current.push(id)
    }
    queue(() => {
      setIsVictoryEndingCinematic(true)
      if (soundEnabled) {
        audioManager.playEndingNarration()
      }
    }, ENDING_GAMEPLAY_FADE_MS)
  }, [clearVictoryEndingTimers, audioManager, soundEnabled])
  const tryTriggerVictoryEnding = useCallback(
    (newScore: number) => {
      if (newScore >= VICTORY_END_SCORE && !victoryEndingTriggeredRef.current) {
        triggerVictoryEnding()
      }
    },
    [triggerVictoryEnding]
  )
  const scheduleVictoryUnlockToEnding = useCallback(
    (newScore: number) => {
      clearFinalUnlockFlowTimers()
      const queue = (fn: () => void, ms: number) => {
        finalUnlockFlowTimersRef.current.push(setTimeout(fn, ms))
      }
      queue(() => {
        setShowPibobElegantUnlockPopup(false)
        setShowPililyGoldenUnlockPopup(false)
        setShowVictoryThankYouPopup(true)
      }, PIBOB_ELEGANT_UNLOCK_POPUP_MS)
      queue(() => setShowVictoryThankYouPopup(false), PIBOB_ELEGANT_UNLOCK_POPUP_MS + VICTORY_THANK_YOU_POPUP_MS)
      queue(() => tryTriggerVictoryEnding(newScore), PIBOB_ELEGANT_UNLOCK_POPUP_MS + VICTORY_THANK_YOU_POPUP_MS)
    },
    [clearFinalUnlockFlowTimers, tryTriggerVictoryEnding]
  )

  const handleRunScoreUnlocks = useCallback(
    (newScore: number) => {
      const unlockFamily = getUnlockHeroFamily(selectedCharacterRef.current)
      if (newScore >= PIBOB_ELEGANT_UNLOCK_SCORE) {
        let firstFinalUnlock = false
        if (unlockFamily === "pibob") {
          const firstElegantUnlock = unlockPibobElegant()
          if (firstElegantUnlock) {
            firstFinalUnlock = true
            setShowPibobElegantUnlockPopup(true)
            audioManagerLoopRef.current.playPimimiUnlockReward()
          }
        } else if (unlockFamily === "pilily") {
          const firstGoldenUnlock = unlockPililyGolden()
          if (firstGoldenUnlock) {
            firstFinalUnlock = true
            setShowPililyGoldenUnlockPopup(true)
            audioManagerLoopRef.current.playPimimiUnlockReward()
          }
        }
        if (firstFinalUnlock) {
          scheduleVictoryUnlockToEnding(newScore)
        } else {
          tryTriggerVictoryEnding(newScore)
        }
        return
      }
      if (newScore === PIMIMI_UNLOCK_SCORE) {
        const firstUnlock = unlockPimimi()
        if (firstUnlock) {
          setShowPimimiUnlockPopup(true)
          audioManagerLoopRef.current.playPimimiUnlockReward()
          setTimeout(() => {
            setShowPimimiUnlockPopup(false)
          }, PIMIMI_UNLOCK_POPUP_MS)
        }
        return
      }
      if (newScore === PHASE2_SCORE) {
        if (unlockFamily === "pibob") {
          const firstSpaceUnlock = unlockPibobSpace()
          if (firstSpaceUnlock) {
            setShowPibobSpaceUnlockPopup(true)
            audioManagerLoopRef.current.playPimimiUnlockReward()
            setTimeout(() => {
              setShowPibobSpaceUnlockPopup(false)
            }, PIBOB_SPACE_UNLOCK_POPUP_MS)
          }
        } else if (unlockFamily === "pilily") {
          const firstSportUnlock = unlockPililySport()
          if (firstSportUnlock) {
            setShowPililySportUnlockPopup(true)
            audioManagerLoopRef.current.playPimimiUnlockReward()
            setTimeout(() => {
              setShowPililySportUnlockPopup(false)
            }, PILILY_SPORT_UNLOCK_POPUP_MS)
          }
        }
        armStage2VictoryFreeze()
        triggerPhase2TransitionRef.current()
      }
    },
    [
      unlockPibobElegant,
      unlockPililyGolden,
      unlockPimimi,
      unlockPibobSpace,
      unlockPililySport,
      tryTriggerVictoryEnding,
      scheduleVictoryUnlockToEnding,
      armStage2VictoryFreeze,
    ]
  )
  const tryPost100MovingShot = useCallback(
    (
      enemyId: 1 | 2,
      projectileType: "green_orb" | "red_spike",
      speedYBase: number,
      setEnemyShooting: (active: boolean) => void
    ) => {
      const score = scoreRef.current
      const effectiveScore = getEffectiveGameplayScore(score, phase2ActiveRef.current)
      if (effectiveScore < POST100_SCORE) return false
      if (phase2TransitionActiveRef.current) return false
      if (victoryEndingActiveRef.current) return false
      const now = Date.now()
      const gapMs = POST100_MIN_GAP_MS + Math.random() * 220
      if (now - lastPost100ShotAtRef.current[enemyId] < gapMs) return false
      if (enemyActiveShotsRef.current[enemyId] >= POST100_MAX_ACTIVE_PER_ENEMY) return false
      const originX = enemyId === 1 ? piDarkXRef.current : piBanditXRef.current
      const params = getDifficultyParams(effectiveScore)
      const baseSpeedY =
        speedYBase * params.speedMultiplier * getPost100BulletSpeedMultiplier(effectiveScore)
      const shotStyle = pickMovingShotStyle(score, enemyId, phase2ActiveRef.current)
      logProjectilePatternSelection({
        t: now,
        score,
        effectiveScore,
        character: selectedCharacterRef.current,
        enemyId,
        mode: "post100_moving",
        shotStyle,
        bulletCount: 1,
        patternEnemy: alternateDoubleEnemyRef.current,
      })
      const volley = buildProjectileVolley(
        enemyId,
        1,
        originX,
        projectileType,
        baseSpeedY,
        lastPlayerXRef.current,
        Date.now() + Math.random() * 50,
        shotStyle,
        effectiveScore
      )
      lastPost100ShotAtRef.current[enemyId] = now
      enemyActiveShotsRef.current[enemyId] += 1
      setEnemyShooting(true)
      setTimeout(() => setEnemyShooting(false), 220)
      audioManagerLoopRef.current.playShoot()
      setProjectiles((prev) => [...prev, ...volley])
      return true
    },
    []
  )
  const releaseEnemyShot = useCallback((enemyId: 1 | 2) => {
    enemyActiveShotsRef.current[enemyId] = Math.max(0, enemyActiveShotsRef.current[enemyId] - 1)
    if (enemyActiveShotsRef.current[enemyId] === 0) {
      if (enemyId === 1) piDarkCanShoot.current = true
      else piBanditCanShoot.current = true
    }
  }, [])
  const audioManagerLoopRef = useRef(audioManager)
  useEffect(() => {
    piDarkXRef.current = piDark.x
  }, [piDark.x])
  useEffect(() => {
    piBanditXRef.current = piBandit.x
  }, [piBandit.x])
  useEffect(() => {
    playerXRef.current = playerX
  }, [playerX])
  useEffect(() => {
    scoreRef.current = score
    if (
      isProjectilePatternDebugEnabled() &&
      score >= 200 &&
      score < 205 &&
      typeof window !== "undefined"
    ) {
      window.__piPatternPrintSummary?.()
    }
  }, [score])
  useEffect(() => {
    livesRef.current = lives
  }, [lives])
  const handleDragMove = useCallback((newX: number) => {
    if (gamePausedRef.current) return
    if (countdown !== null) return
    if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
    if (victoryEndingActiveRef.current) return
    const lastX = lastPlayerXRef.current
    if (newX < lastX) {
      setFacingDirection(-1)
    } else if (newX > lastX) {
      setFacingDirection(1)
    }
    lastPlayerXRef.current = newX
    setPlayerX(newX)
  }, [countdown])
  const triggerCoinCollectFeedback = useCallback((coinX: number, coinY: number) => {
    const effectId = ++coinCollectEffectIdRef.current
    const maxEffects = phase2ActiveRef.current ? 4 : 8
    const theme = getHeroGameplayProfile(selectedCharacterRef.current).pickupTheme
    const glance = Math.max(-1, Math.min(1, (coinX - playerXRef.current) / 16))
    setCollectGlanceTurn(glance)
    setCoinCollectEffects((prev) => [
      ...prev.slice(-maxEffects),
      { id: effectId, x: coinX, y: coinY, theme },
    ])
    window.setTimeout(() => {
      setCoinCollectEffects((prev) => prev.filter((e) => e.id !== effectId))
    }, 680)
    setCollectFeedbackKey((k) => k + 1)
    const collectAnim = getCoinCollectPlayerAnimation(selectedCharacterRef.current)
    setCollectAnimActive(true)
    if (collectAnimClearRef.current) {
      clearTimeout(collectAnimClearRef.current)
    }
    collectAnimClearRef.current = window.setTimeout(() => {
      collectAnimClearRef.current = null
      setCollectAnimActive(false)
    }, Math.ceil(collectAnim.durationSec * 1000) + 40)
    if (getHeroGameplayProfile(selectedCharacterRef.current).coinCollectPlayerAnim === "pop") {
      setCoinArenaShakeKey((k) => k + 1)
    }
  }, [])
  const resetGame = useCallback(() => {
    setScore(0)
    setLives(5)
    setPlayerX(50)
    lastPlayerXRef.current = 50
    setFacingDirection(1)
    setCoins([])
    setProjectiles([])
    isInvulnerableRef.current = false
    gameWonRef.current = false
    piDarkCanShoot.current = true
    piBanditCanShoot.current = true
    alternateDoubleEnemyRef.current = 1
    enemyActiveShotsRef.current = { 1: 0, 2: 0 }
    lastPost100ShotAtRef.current = { 1: 0, 2: 0 }
    phase2TriggeredRef.current = false
    phase2ActiveRef.current = false
    phase2TransitionActiveRef.current = false
    clearPhase2TransitionTimers()
    setIsPhase2Cinematic(false)
    setStage2CinematicText(null)
    setStage2FadeOut(false)
    setIsPhase2Active(false)
    setIsStage2BackgroundVisible(false)
    victoryEndingTriggeredRef.current = false
    victoryEndingActiveRef.current = false
    clearVictoryEndingTimers()
    clearFinalUnlockFlowTimers()
    setShowVictoryThankYouPopup(false)
    setIsVictoryEndingCinematic(false)
    setVictoryEndingGameplayFade(false)
    audioManager.resetMusicIntensity()
    audioManager.stopStageOneGoVoice()
    audioManager.resetStageOneCompleteVoice()
    audioManager.resetStageTwoGoVoice()
    audioManager.resetStage2GetReadyVoice()
    audioManager.resetEndingNarration()
    collectedCoinsRef.current.clear()
    collectedHeartsRef.current.clear()
    collectedShieldsRef.current.clear()
    lastHeartScoreRef.current = 0
    lastShieldScoreRef.current = 0
    shieldActiveRef.current = false
    shieldExpiryDebugPrevShieldRef.current = false
    resetShieldExpiryProjectileDebug()
    setHearts([])
    setShields([])
    setIsShieldActive(false)
    setShieldTimeLeft(0)
    setGameTime(0)
    setGameElapsedHundredths(0)
    gameElapsedCentisRef.current = 0
    completionTimeCentisRef.current = null
    setBirds([])
    setIsThunderActive(false)
    setParticles([])
    setScreenShake(false)
    setCoinCollectEffects([])
    setBonusPackages([])
    setRewardPopups([])
    collectedBonusPackagesRef.current.clear()
    spawnedBigBonusMilestonesRef.current.clear()
    setFinalGameTime(0)
    lastDifficultyTierRef.current = 0
    setDifficultyPulseKey(0)
    lastThunderTimeRef.current = 0
    setIsPlayerHit(false)
    if (collectAnimClearRef.current) {
      clearTimeout(collectAnimClearRef.current)
      collectAnimClearRef.current = null
    }
    setCollectAnimActive(false)
    setCollectFeedbackKey(0)
    setCoinArenaShakeKey(0)
    setPayoutTriggered(false)
    setPendingWin(null)
    setIsNewHighScore(false)
    resetPaymentStatus()
    setPiDark({
      id: 1,
      type: "pidark",
      x: 20,
      direction: 1,
      isShooting: false,
    })
    setPiBandit({
      id: 2,
      type: "pibandit",
      x: 80,
      direction: -1,
      isShooting: false,
    })
  }, [resetPaymentStatus, clearPhase2TransitionTimers, clearVictoryEndingTimers, clearFinalUnlockFlowTimers])
  // Game timer effect - counts up every second while playing
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return
    const timerInterval = setInterval(() => {
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      if (victoryEndingActiveRef.current) return
      setGameTime((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(timerInterval)
  }, [gameState, countdown])
  // High-resolution run timer (centiseconds) for completion ranking at 500 coins
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return
    const centisInterval = setInterval(() => {
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      if (victoryEndingActiveRef.current) return
      gameElapsedCentisRef.current += 1
      setGameElapsedHundredths(gameElapsedCentisRef.current)
    }, 10)
    return () => clearInterval(centisInterval)
  }, [gameState, countdown])
  // Shield countdown effect
  useEffect(() => {
    if (!isShieldActive) return
    const countdownInterval = setInterval(() => {
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      setShieldTimeLeft((prev) => {
        if (prev <= 1) {
          if (isShieldExpiryProjectileDebugEnabled()) {
            console.log(
              "[shield-proj] countdown tick: shield timer 0 — isShieldActive=false, shieldActiveRef=false"
            )
          }
          setIsShieldActive(false)
          shieldActiveRef.current = false
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(countdownInterval)
  }, [isShieldActive])
  // Atmosphere effects: birds, thunder, particles
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return
    // Bird spawner - random bird every 8-15 seconds (Stage 1 only)
    const birdInterval = setInterval(() => {
      if (phase2ActiveRef.current) return
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      if (Math.random() < 0.4) { // 40% chance each interval
        const direction = Math.random() < 0.5 ? 1 : -1
        const newBird: FlyingBird = {
          id: Date.now() + Math.random(),
          y: 5 + Math.random() * 25, // Top 30% of screen
          startX: direction === 1 ? -10 : 110,
          direction,
          speed: 0.3 + Math.random() * 0.2,
          size: 0.8 + Math.random() * 0.4,
        }
        setBirds((prev) => [...prev, newBird])
      }
    }, 8000 + Math.random() * 7000)
    // Thunder event - dramatic atmospheric effect
    // Starts at score 15, becomes more frequent at higher scores
    let thunderCheckCount = 0
    const thunderInterval = setInterval(() => {
      if (phase2ActiveRef.current) return
      thunderCheckCount++
      const currentScore = scoreRef.current
      // Minimum 15 seconds between thunders (3 checks * 5 seconds)
      const canThunder = thunderCheckCount >= 3 && currentScore >= 15
      // Base 20% chance, increasing with score
      const thunderChance = currentScore >= 80 ? 0.40 : currentScore >= 60 ? 0.32 : currentScore >= 40 ? 0.25 : 0.20
      
      if (canThunder && !phase2TransitionActiveRef.current && Math.random() < thunderChance) {
        thunderCheckCount = 0 // Reset counter
        setIsThunderActive(true)
        audioManager.playThunder()
        // Flash lasts 1.2 seconds for full effect
        setTimeout(() => setIsThunderActive(false), 1200)
      }
    }, 5000)
    // Ambient particles - subtle background sparkles (Stage 1 only)
    const particleInterval = setInterval(() => {
      if (phase2ActiveRef.current) return
      if (Math.random() < 0.3) {
        const newParticle = {
          id: Date.now() + Math.random(),
          x: Math.random() * 100,
          y: Math.random() * 60,
          vx: (Math.random() - 0.5) * 0.1,
          vy: 0.05 + Math.random() * 0.05,
        }
        setParticles((prev) => [...prev.slice(-10), newParticle]) // Keep max 10 particles
      }
    }, 2000)
    // Bird position updater
    const birdMoveInterval = setInterval(() => {
      if (phase2ActiveRef.current) return
      setBirds((prev) =>
        prev
          .map((bird) => ({
            ...bird,
            startX: bird.startX + bird.direction * bird.speed,
          }))
          .filter((bird) => bird.startX > -15 && bird.startX < 115)
      )
    }, 16)
    // Particle position updater
    const particleMoveInterval = setInterval(() => {
      if (phase2ActiveRef.current) return
      setParticles((prev) =>
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
          }))
          .filter((p) => p.y < 100)
      )
    }, 50)
    return () => {
      clearInterval(birdInterval)
      clearInterval(thunderInterval)
      clearInterval(particleInterval)
      clearInterval(birdMoveInterval)
      clearInterval(particleMoveInterval)
    }
  }, [gameState, countdown, gameTime, audioManager])
  const startGame = useCallback(() => {
    resetGame()
    if (isProjectilePatternDebugEnabled()) {
      installPatternDebugHelpers(selectedCharacterRef.current)
    }
    if (isShieldExpiryProjectileDebugEnabled()) {
      installShieldExpiryProjectileDebug()
    }
    setGameState("playing")
    setShowStage1Go(false)
    audioManager.preloadVoiceLines()
    audioManager.resetCoinStreak()
    audioManager.resetMusicIntensity()
    audioManager.stopGameplayMusic()
    setCountdown(5)
  }, [resetGame, audioManager])
  // Countdown SFX — 5→1 ticks; announcer "Stage One Go" at 0 (text overlay follows when countdown clears)
  useEffect(() => {
    if (countdown === null || !soundEnabled) return
    if (countdown === 0) {
      audioManager.playStageOneGoVoice()
    } else if (countdown >= 1 && countdown <= 5) {
      audioManager.playCountdownTick(countdown)
    }
  }, [countdown, soundEnabled, audioManager])

  useEffect(() => {
    if (prevCountdownRef.current === 0 && countdown === null && gameState === "playing") {
      setShowStage1Go(true)
      const hideTimer = setTimeout(() => setShowStage1Go(false), 2000)
      prevCountdownRef.current = countdown
      return () => clearTimeout(hideTimer)
    }
    prevCountdownRef.current = countdown
  }, [countdown, gameState])
  // Handle countdown timer
  useEffect(() => {
    if (countdown === null) return
    
    if (countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown(countdown - 1)
      }, 1000)
      return () => clearTimeout(timer)
    } else if (countdown === 0) {
      const timer = setTimeout(() => {
        setCountdown(null)
      }, 800)
      return () => clearTimeout(timer)
    }
  }, [countdown])
  // Handle entry fee payment before starting the game
  const handlePayEntryFee = useCallback(async () => {
    if (soundEnabled) {
      await audioManager.fadeOutMusicForPayment()
    }
    const paymentSuccess = await createEntryPayment()
    if (paymentSuccess) {
      startGame()
    } else if (soundEnabled && gameState === "start") {
      audioManager.playIntroMusic()
    }
  }, [createEntryPayment, startGame, soundEnabled, audioManager, gameState])
  const handleGameOver = useCallback(
    (finalScore: number, isWin: boolean) => {
      const endTime = gameTime
      const endTimeHundredths =
        isWin && completionTimeCentisRef.current !== null
          ? completionTimeCentisRef.current
          : gameElapsedCentisRef.current
      setFinalGameTime(endTimeHundredths)
      setGameState("gameover")
      audioManager.stopGameplayMusic()
      const piUsername = piUser?.username
      console.log("PI USER DEBUG:", piUser)
      const displayName = piUsername || playerName || "Anonymous"
      const savedCompletionCentis =
        isWin && completionTimeCentisRef.current !== null ? completionTimeCentisRef.current : null
      void (async () => {
        console.log(`[Leaderboard] Game over ? saving score ${finalScore} for ${displayName}`)
        leaderboardFetchGenRef.current += 1
        const result = await submitScore(
          displayName,
          piUsername,
          finalScore,
          endTime,
          selectedCharacter,
          savedCompletionCentis
        )
        let nextList = result.leaderboard
        if (result.scoreUpdated || result.isNewHighScore) {
          nextList = mergePlayerBestIntoLeaderboard(nextList, {
            piUsername,
            displayName,
            score: finalScore,
            best_time: savedCompletionCentis ?? undefined,
            created_at: new Date().toISOString(),
          })
        }
        leaderboardFetchGenRef.current += 1
        setLeaderboard(nextList)
        console.log("[Leaderboard] Leaderboard refreshed (game-over, post-save)")
        if (result.isNewHighScore) setIsNewHighScore(true)
        if (piUsername) {
          const stats = await fetchGameStats(piUsername)
          if (stats) setGameStats(stats)
        }
        await refreshLeaderboardState("game-over-confirm")
      })()
      // Signal the win to the useEffect that handles async payout
      if (isWin) {
        console.log("[v0] handleGameOver called with isWin=true, score:", finalScore)
        setPendingWin(finalScore)
      }
    },
    [playerName, audioManager, piUser, gameTime, selectedCharacter, refreshLeaderboardState]
  )
  const handleVictoryEndingComplete = useCallback(() => {
    setIsVictoryEndingCinematic(false)
    setVictoryEndingGameplayFade(false)
    victoryEndingActiveRef.current = false
    handleGameOver(scoreRef.current, true)
  }, [handleGameOver])
  // Effect: when pendingWin is set, execute the real async A2U payout
  useEffect(() => {
    if (pendingWin === null || payoutTriggered) return
    setPayoutTriggered(true)
    console.log("[v0] pendingWin detected, score:", pendingWin, "- executing A2U payout of", PAYOUT_AMOUNT, "Pi")
    const executePayout = async () => {
      try {
        console.log("[v0] Calling createWinnerPayout()...")
        const success = await createWinnerPayout()
        console.log("[v0] createWinnerPayout returned:", success)
      } catch (err) {
        console.error("[v0] Payout execution error:", err)
      }
    }
    executePayout()
  }, [pendingWin, payoutTriggered, createWinnerPayout])
  const goToMainMenu = useCallback(() => {
    resetGame()
    setGameState("start")
    audioManager.stopGameplayMusic()
    if (soundEnabled) {
      audioManager.playAmbient()
    }
    void refreshLeaderboardState("return-main-menu")
  }, [resetGame, audioManager, soundEnabled, refreshLeaderboardState])
  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev)
  }, [])
  const toggleRules = useCallback(() => {
    setShowRules((prev) => !prev)
  }, [])
  useEffect(() => {
    if (gameState !== "playing" && gameState !== "paused") return
    const moveSpeed = PLAYER_KEYBOARD_MOVE_SPEED
    const handleKeyDown = (e: KeyboardEvent) => {
      if (countdown !== null) return
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      if (victoryEndingActiveRef.current) return
      if (e.key === "Escape" || e.key === " ") {
        e.preventDefault()
        if (gameStateRef.current === "playing") {
          pauseGame()
        } else if (gameStateRef.current === "paused") {
          resumeGame()
        }
        return
      }
      if (gamePausedRef.current) return
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault()
        setPlayerX((x) => {
          const newX = Math.max(8, x - moveSpeed)
          setFacingDirection(-1)
          lastPlayerXRef.current = newX
          return newX
        })
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault()
        setPlayerX((x) => {
          const newX = Math.min(92, x + moveSpeed)
          setFacingDirection(1)
          lastPlayerXRef.current = newX
          return newX
        })
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [gameState, countdown, audioManager, pauseGame, resumeGame])
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return
    const spawnInterval = setInterval(() => {
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      const newCoin: Coin = {
        id: Date.now() + Math.random(),
        x: Math.random() * 80 + 10,
        y: -5,
        speed: 0.35 + Math.random() * 0.15,
        rotation: Math.random() * 360,
      }
  setCoins((prev) => [...prev, newCoin])
  // Heart spawn logic: REBALANCED for better survival
  // First heart around 20 coins, then every ~20-25 coins
  // This makes reaching 60+ coins difficult but realistic
  const currentScore = scoreRef.current
  const scoreSinceLastHeart = currentScore - lastHeartScoreRef.current
  const heartThreshold = currentScore < 40 ? 20 : 25 // More frequent early, slightly less later
  const heartChance = currentScore < 50 ? 0.25 : 0.18 // Higher chance early game
  
  if (currentScore >= 20 && scoreSinceLastHeart >= heartThreshold && Math.random() < heartChance) {
    const newHeart: HeartPickup = {
      id: Date.now() + Math.random() + 999,
      x: Math.random() * 70 + 15,
      y: -5,
      speed: 0.22 + Math.random() * 0.08,
    }
    setHearts((prev) => [...prev, newHeart])
    lastHeartScoreRef.current = currentScore
  }
  // Shield spawn logic: rare power-up starting at 35 coins
  // Spawns every ~40 coins with 12% chance
  const scoreSinceLastShield = currentScore - lastShieldScoreRef.current
  if (currentScore >= 20 && scoreSinceLastShield >= 20 && Math.random() < 0.35) {
    const newShield: ShieldPickup = {
      id: Date.now() + Math.random() + 8888,
      x: Math.random() * 60 + 20,
      y: -5,
      speed: 0.2 + Math.random() * 0.05,
    }
    setShields((prev) => [...prev, newShield])
    lastShieldScoreRef.current = currentScore
  }
  }, 1800)
    return () => clearInterval(spawnInterval)
  }, [gameState, countdown])
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return
    let timeoutId: NodeJS.Timeout
    const scheduleShoot = () => {
      const score = scoreRef.current
      const effectiveScore = getEffectiveGameplayScore(score, phase2ActiveRef.current)
      const { spawnIntervalMs } = getDifficultyParams(effectiveScore)
      const delayMs = effectiveScore >= POST100_SCORE ? POST100_SHOT_POLL_MS : spawnIntervalMs
      timeoutId = setTimeout(() => {
        const score = scoreRef.current
        const effectiveScore = getEffectiveGameplayScore(score, phase2ActiveRef.current)
        if (effectiveScore >= POST100_SCORE) {
          if (!phase2TransitionActiveRef.current) {
            tryPost100MovingShot(1, "green_orb", 0.3, (active) => {
              setPiDark((prev) => ({ ...prev, isShooting: active }))
            })
          }
        } else if (piDarkCanShoot.current) {
          piDarkCanShoot.current = false
          setPiDark((prev) => ({ ...prev, isShooting: true }))
          audioManager.playShoot()
          const params = getDifficultyParams(effectiveScore)
          const shootParams = getShootingParams(score, 1, alternateDoubleEnemyRef.current)
          const baseSpeedY =
            0.3 * params.speedMultiplier * getPost100BulletSpeedMultiplier(effectiveScore)
          const volley = buildProjectileVolley(
            1,
            shootParams.bulletCount,
            piDarkXRef.current,
            "green_orb",
            baseSpeedY,
            lastPlayerXRef.current,
            Date.now(),
            shootParams.shotStyle
          )
          logProjectilePatternSelection({
            t: Date.now(),
            score,
            effectiveScore,
            character: selectedCharacterRef.current,
            enemyId: 1,
            mode: "pre100_scheduled",
            shotStyle: shootParams.shotStyle,
            bulletCount: shootParams.bulletCount,
            patternEnemy: alternateDoubleEnemyRef.current,
          })
          enemyActiveShotsRef.current[1] += volley.length
          setProjectiles((prev) => [...prev, ...volley])
          if (score >= 25 && score < 75) {
            alternateDoubleEnemyRef.current = alternateDoubleEnemyRef.current === 1 ? 2 : 1
          }
          setTimeout(() => setPiDark((prev) => ({ ...prev, isShooting: false })), 300)
        }
        scheduleShoot()
      }, delayMs)
    }
    scheduleShoot()
    return () => clearTimeout(timeoutId)
  }, [gameState, countdown, audioManager, tryPost100MovingShot])
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return
    let timeoutId: NodeJS.Timeout
    const { spawnIntervalMs } = getDifficultyParams(
      getEffectiveGameplayScore(scoreRef.current, phase2ActiveRef.current)
    )
    const initialDelay = setTimeout(() => {
      const scheduleShoot = () => {
        const score = scoreRef.current
        const effectiveScore = getEffectiveGameplayScore(score, phase2ActiveRef.current)
        const { spawnIntervalMs: banditInterval } = getDifficultyParams(effectiveScore)
        const interval =
          effectiveScore >= POST100_SCORE
            ? POST100_SHOT_POLL_MS
            : Math.max(480, Math.round(banditInterval * 0.92))
        timeoutId = setTimeout(() => {
          const score = scoreRef.current
          const effectiveScore = getEffectiveGameplayScore(score, phase2ActiveRef.current)
          if (effectiveScore >= POST100_SCORE) {
            if (!phase2TransitionActiveRef.current) {
              tryPost100MovingShot(2, "red_spike", 0.32, (active) => {
                setPiBandit((prev) => ({ ...prev, isShooting: active }))
              })
            }
          } else if (piBanditCanShoot.current) {
            piBanditCanShoot.current = false
            setPiBandit((prev) => ({ ...prev, isShooting: true }))
            audioManager.playShoot()
            const params = getDifficultyParams(effectiveScore)
            const shootParams = getShootingParams(score, 2, alternateDoubleEnemyRef.current)
            const baseSpeedY =
              0.32 * params.speedMultiplier * getPost100BulletSpeedMultiplier(effectiveScore)
            const volley = buildProjectileVolley(
              2,
              shootParams.bulletCount,
              piBanditXRef.current,
              "red_spike",
              baseSpeedY,
              lastPlayerXRef.current,
              Date.now() + 100,
              shootParams.shotStyle
            )
            logProjectilePatternSelection({
              t: Date.now(),
              score,
              effectiveScore,
              character: selectedCharacterRef.current,
              enemyId: 2,
              mode: "pre100_scheduled",
              shotStyle: shootParams.shotStyle,
              bulletCount: shootParams.bulletCount,
              patternEnemy: alternateDoubleEnemyRef.current,
            })
            enemyActiveShotsRef.current[2] += volley.length
            setProjectiles((prev) => [...prev, ...volley])
            if (score >= 25 && score < 75) {
              alternateDoubleEnemyRef.current = alternateDoubleEnemyRef.current === 1 ? 2 : 1
            }
            setTimeout(() => setPiBandit((prev) => ({ ...prev, isShooting: false })), 300)
          }
          scheduleShoot()
        }, interval)
      }
      scheduleShoot()
    }, Math.round(spawnIntervalMs * 0.5))
    return () => {
      clearTimeout(initialDelay)
      clearTimeout(timeoutId)
    }
  }, [gameState, countdown, audioManager, tryPost100MovingShot])
  useEffect(() => {
    if (gameState !== "playing") return
    const moveInterval = setInterval(() => {
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) return
      const effectiveScore = getEffectiveGameplayScore(scoreRef.current, phase2ActiveRef.current)
      const { enemyMoveMultiplier } = getDifficultyParams(effectiveScore)
      setPiDark((prev) => {
        let newX = prev.x + prev.direction * 0.55 * enemyMoveMultiplier
        let newDirection = prev.direction
        if (newX < 10) {
          newDirection = 1
          newX = 10
        } else if (newX > 45) {
          newDirection = -1
          newX = 45
        }
        return { ...prev, x: newX, direction: newDirection }
      })
      setPiBandit((prev) => {
        let newX = prev.x + prev.direction * 0.6 * enemyMoveMultiplier
        let newDirection = prev.direction
        if (newX < 55) {
          newDirection = 1
          newX = 55
        } else if (newX > 90) {
          newDirection = -1
          newX = 90
        }
        return { ...prev, x: newX, direction: newDirection }
      })
    }, 16)
    return () => clearInterval(moveInterval)
  }, [gameState])
  useEffect(() => {
    if (gameState !== "playing") return
    const gameLoop = setInterval(() => {
      if (phase2TransitionActiveRef.current && !phase2ActiveRef.current) {
        return
      }
      setCoins((prevCoins) => {
        if (victoryEndingActiveRef.current) return prevCoins
        const result: Coin[] = []
        for (const coin of prevCoins) {
          if (collectedCoinsRef.current.has(coin.id)) continue
          const newY = coin.y + coin.speed
          const newRotation = coin.rotation + 2
          if (newY > 100) continue
          if (newY > 80 && newY < 98 && Math.abs(coin.x - playerXRef.current) < 12) {
            collectedCoinsRef.current.add(coin.id)
            const heroProfile = getHeroGameplayProfile(selectedCharacterRef.current)
            audioManagerLoopRef.current.playCollect(heroProfile.coinSoundVariant)
            triggerCoinCollectFeedback(coin.x, newY)
            const newScore = scoreRef.current + 1
            scoreRef.current = newScore
            handleRunScoreUnlocks(newScore)
            const newTier = getDifficultyTier(
              getEffectiveGameplayScore(newScore, phase2ActiveRef.current)
            )
            if (newTier > lastDifficultyTierRef.current) {
              lastDifficultyTierRef.current = newTier
              setDifficultyPulseKey((k) => k + 1)
              if (newScore !== PHASE2_SCORE) {
                audioManagerLoopRef.current.playDifficultyUp()
              }
            }
            audioManagerLoopRef.current.updateMusicIntensity(
              getEffectiveGameplayScore(newScore, phase2ActiveRef.current)
            )
            setScore(newScore)
            if (
              newScore <= BONUS_PACKAGE_SPAWN_MAX_SCORE &&
              (BIG_BONUS_MILESTONES as readonly number[]).includes(newScore) &&
              !spawnedBigBonusMilestonesRef.current.has(newScore) &&
              newScore !== PHASE2_SCORE
            ) {
              spawnedBigBonusMilestonesRef.current.add(newScore)
              setBonusPackages((prev) => {
                if (prev.length >= MAX_ACTIVE_BONUS_PACKAGES) return prev
                return [...prev, createBonusPackage("big")]
              })
            } else if (
              newScore <= BONUS_PACKAGE_SPAWN_MAX_SCORE &&
              newScore > 0 &&
              newScore % BONUS_PACKAGE_COIN_INTERVAL === 0 &&
              newScore !== PHASE2_SCORE &&
              !(BIG_BONUS_MILESTONES as readonly number[]).includes(newScore)
            ) {
              setBonusPackages((prev) => {
                if (prev.length >= MAX_ACTIVE_BONUS_PACKAGES) return prev
                return [...prev, createBonusPackage("normal")]
              })
            }
            continue
          }
          result.push({ ...coin, y: newY, rotation: newRotation })
        }
        return result
      })
      // Process heart pickups
      setHearts((prevHearts) => {
        const result: HeartPickup[] = []
        for (const heart of prevHearts) {
          if (collectedHeartsRef.current.has(heart.id)) continue
          const newY = heart.y + heart.speed
          if (newY > 100) continue
          // Player collision
          if (
            newY > 78 &&
            newY < 98 &&
            Math.abs(heart.x - playerXRef.current) < 12 &&
            !(phase2TransitionActiveRef.current && !phase2ActiveRef.current)
          ) {
            collectedHeartsRef.current.add(heart.id)
            audioManagerLoopRef.current.playHeart()
            setLives((prev) => Math.min(prev + 1, 5))
            continue
          }
          result.push({ ...heart, y: newY })
        }
        return result
      })
      // Process shield pickups
      setShields((prevShields) => {
        const result: ShieldPickup[] = []
        for (const shield of prevShields) {
          if (collectedShieldsRef.current.has(shield.id)) continue
          const newY = shield.y + shield.speed
          if (newY > 100) continue
          // Player collision
          if (
            newY > 78 &&
            newY < 98 &&
            Math.abs(shield.x - playerXRef.current) < 14 &&
            !(phase2TransitionActiveRef.current && !phase2ActiveRef.current)
          ) {
            collectedShieldsRef.current.add(shield.id)
            audioManagerLoopRef.current.playShield()
            const shieldDuration = getHeroGameplayProfile(selectedCharacterRef.current).shieldDurationSec
            setIsShieldActive(true)
            setShieldTimeLeft(shieldDuration)
            shieldActiveRef.current = true
            shieldExpiryDebugPrevShieldRef.current = true
            onShieldPickupForProjectileDebug()
            continue
          }
          result.push({ ...shield, y: newY })
        }
        return result
      })
      // Process bonus gift packages
      setBonusPackages((prevPackages) => {
        const result: BonusPackage[] = []
        const now = Date.now()
        for (const pkg of prevPackages) {
          if (collectedBonusPackagesRef.current.has(pkg.id)) continue
          const newY = pkg.y + pkg.speed
          const lifetimeMs = pkg.tier === "big" ? BIG_BONUS_LIFETIME_MS : BONUS_PACKAGE_LIFETIME_MS
          if (newY > 100 || now - pkg.spawnTime > lifetimeMs) continue
          const pickupRadius = pkg.tier === "big" ? 13 : 11
          if (
            newY > 76 &&
            newY < 98 &&
            Math.abs(pkg.x - playerXRef.current) < pickupRadius &&
            !(phase2TransitionActiveRef.current && !phase2ActiveRef.current)
          ) {
            collectedBonusPackagesRef.current.add(pkg.id)
            audioManagerLoopRef.current.playBonusReward()
            const isBig = pkg.tier === "big"
            const rewardAmount = pkg.reward
            const sparkleCount = isBig ? 8 : 3
            const sparkleId = Date.now() + Math.random()
            setCoinCollectEffects((prev) => [
              ...prev.slice(isBig ? -2 : -3),
              ...Array.from({ length: sparkleCount }, (_, i) => ({
                id: sparkleId + i,
                x: pkg.x + (i - sparkleCount / 2) * (isBig ? 2.5 : 2),
                y: newY + (i % 2) * (isBig ? 1.5 : 1),
              })),
            ])
            setTimeout(() => {
              setCoinCollectEffects((prev) =>
                prev.filter((e) => e.id < sparkleId || e.id >= sparkleId + sparkleCount)
              )
            }, isBig ? 700 : 550)
            const popupId = Date.now() + Math.random()
            setRewardPopups((prev) => [
              ...prev,
              {
                id: popupId,
                x: pkg.x,
                y: newY - 4,
                label: `+${rewardAmount} COINS`,
                variant: isBig ? "big" : "normal",
              },
            ])
            setTimeout(() => {
              setRewardPopups((prev) => prev.filter((p) => p.id !== popupId))
            }, isBig ? 1600 : 1300)
            const newScore = scoreRef.current + rewardAmount
            scoreRef.current = newScore
            const newTier = getDifficultyTier(
              getEffectiveGameplayScore(newScore, phase2ActiveRef.current)
            )
            if (newTier > lastDifficultyTierRef.current) {
              lastDifficultyTierRef.current = newTier
              setDifficultyPulseKey((k) => k + 1)
            }
            audioManagerLoopRef.current.updateMusicIntensity(
              getEffectiveGameplayScore(newScore, phase2ActiveRef.current)
            )
            setScore(newScore)
            handleRunScoreUnlocks(newScore)
            continue
          }
          result.push({ ...pkg, y: newY })
        }
        return result
      })
      setProjectiles((prevProjectiles) => {
        if (victoryEndingActiveRef.current) {
          return []
        }
        if (gameWonRef.current && phase2TransitionActiveRef.current && !phase2ActiveRef.current) {
          return []
        }
        const shieldActive = shieldActiveRef.current
        const shieldJustExpired =
          shieldExpiryDebugPrevShieldRef.current && !shieldActive
        const motionUpdates: ShieldProjectileMotionUpdate[] = []
        const result: Projectile[] = []
        const arena = gameArenaSizeRef.current
        const stage2Active = phase2ActiveRef.current
        for (const proj of prevProjectiles) {
          if (proj.hasHit) continue
          const stage1SpeedMult = getStage1ProjectileSpeedMultiplier(proj.type, stage2Active)
          const stepSpeedX = proj.speedX * stage1SpeedMult
          const stepSpeedY = proj.speedY * stage1SpeedMult
          const integrated = integrateProjectilePercent(
            proj.x,
            proj.y,
            stepSpeedX,
            stepSpeedY,
            arena
          )
          let newX = integrated.x
          let newY = integrated.y
          let newSpeedX = proj.speedX
          if (newX < 5) {
            newX = 5
            newSpeedX = Math.abs(proj.speedX)
          } else if (newX > 95) {
            newX = 95
            newSpeedX = -Math.abs(proj.speedX)
          }
          if (newY > 100) {
            releaseEnemyShot(proj.enemyId as 1 | 2)
            motionUpdates.push({
              id: proj.id,
              x: proj.x,
              y: proj.y,
              speedX: proj.speedX,
              speedY: proj.speedY,
              nextX: newX,
              nextY: newY,
              nextSpeedX: newSpeedX,
              nextSpeedY: proj.speedY,
              removed: true,
              blockedByShield: false,
            })
            continue
          }
          // Check if shield is active - if so, block projectile but don't damage player
          if (newY > 82 && newY < 98 && Math.abs(newX - playerXRef.current) < 10 && shieldActive) {
            // Projectile blocked by shield - just remove it
            releaseEnemyShot(proj.enemyId as 1 | 2)
            motionUpdates.push({
              id: proj.id,
              x: proj.x,
              y: proj.y,
              speedX: proj.speedX,
              speedY: proj.speedY,
              nextX: newX,
              nextY: newY,
              nextSpeedX: newSpeedX,
              nextSpeedY: proj.speedY,
              removed: true,
              blockedByShield: true,
            })
            continue
          }
          if (newY > 82 && newY < 98 && Math.abs(newX - playerXRef.current) < 10 && !isInvulnerableRef.current && !gameWonRef.current) {
            isInvulnerableRef.current = true
            setTimeout(() => {
              isInvulnerableRef.current = false
            }, 1000)
            audioManagerLoopRef.current.playImpact()
            // Screen shake on hit
            setScreenShake(true)
            setTimeout(() => setScreenShake(false), 150)
            setIsPlayerHit(true)
            setTimeout(() => setIsPlayerHit(false), 200)
            setLives((prev) => {
              const newLives = prev - 1
              if (newLives <= 0) {
                // Player lost - pass false for isWin (no payout)
                setTimeout(() => handleGameOver(scoreRef.current, false), 100)
              }
              return Math.max(0, newLives)
            })
            releaseEnemyShot(proj.enemyId as 1 | 2)
            motionUpdates.push({
              id: proj.id,
              x: proj.x,
              y: proj.y,
              speedX: proj.speedX,
              speedY: proj.speedY,
              nextX: newX,
              nextY: newY,
              nextSpeedX: newSpeedX,
              nextSpeedY: proj.speedY,
              removed: true,
              blockedByShield: false,
            })
            continue
          }
          motionUpdates.push({
            id: proj.id,
            x: proj.x,
            y: proj.y,
            speedX: proj.speedX,
            speedY: proj.speedY,
            nextX: newX,
            nextY: newY,
            nextSpeedX: newSpeedX,
            nextSpeedY: proj.speedY,
            removed: false,
            blockedByShield: false,
          })
          result.push({ ...proj, x: newX, y: newY, speedX: newSpeedX })
        }
        if (isShieldExpiryProjectileDebugEnabled()) {
          processShieldExpiryProjectileDebug({
            shieldActive,
            shieldTimeLeft: shieldTimeLeftRef.current,
            shieldJustExpired,
            stage2Active: phase2ActiveRef.current,
            updates: motionUpdates,
          })
        }
        shieldExpiryDebugPrevShieldRef.current = shieldActive
        return result
      })
    }, 16)
    return () => clearInterval(gameLoop)
  }, [gameState, handleGameOver, releaseEnemyShot, handleRunScoreUnlocks])
  return (
    <>
      {/* Pi Network SDK - must be loaded before authentication */}
      <Script src="https://sdk.minepi.com/pi-sdk.js" strategy="beforeInteractive" />
      <div className="game-app-root select-none" style={{ touchAction: "none" }}>
        <style jsx global>{`
        @keyframes float {
          0%,
          100% {
            transform: translateY(0) scale(1);
            opacity: 0.6;
          }
          50% {
            transform: translateY(-15px) scale(1.1);
            opacity: 1;
          }
        }
        .animate-float {
          animation: float 3s ease-in-out infinite;
        }
        @keyframes countdownPop {
          0% {
            transform: scale(0.3);
            opacity: 0;
          }
          50% {
            transform: scale(1.2);
            opacity: 1;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        @keyframes enemyFloat {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(2px, -4px); }
        }
        @keyframes enemyBreathe {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes enemyShootFlash {
          0% { opacity: 1; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.3); }
          100% { opacity: 0; transform: scale(1.5); }
        }
        @keyframes playerCollectPop {
          0% { transform: scaleX(var(--face)) scaleY(1) translateX(0); }
          15% { transform: scaleX(var(--face)) scaleY(0.9) translateX(-5px); }
          30% { transform: scaleX(var(--face)) scaleY(1.06) translateX(5px); }
          45% { transform: scaleX(var(--face)) scaleY(0.94) translateX(-3px); }
          60% { transform: scaleX(var(--face)) scaleY(1.04) translateX(3px); }
          80% { transform: scaleX(var(--face)) scaleY(0.98) translateX(-1px); }
          100% { transform: scaleX(var(--face)) scaleY(1) translateX(0); }
        }
        /* Whole-body lean toward movement (PiLily Golden); --glance-dir = facingDirection */
        @keyframes playerCollectGlance {
          0% { transform: scaleX(var(--face)) rotate(0deg); }
          20% { transform: scaleX(var(--face)) rotate(calc(var(--glance-dir) * var(--glance-deg))); }
          45% { transform: scaleX(var(--face)) rotate(calc(var(--glance-dir) * var(--glance-deg))); }
          100% { transform: scaleX(var(--face)) rotate(0deg); }
        }
        @keyframes playerCollectSpaceBounce {
          0% { transform: scaleX(var(--face)) scaleY(1) translateY(0); }
          18% { transform: scaleX(var(--face)) scaleY(0.9) translateY(2px); }
          38% { transform: scaleX(var(--face)) scaleY(1.1) translateY(-16px); }
          58% { transform: scaleX(var(--face)) scaleY(1.02) translateY(-9px); }
          78% { transform: scaleX(var(--face)) scaleY(0.97) translateY(-2px); }
          100% { transform: scaleX(var(--face)) scaleY(1) translateY(0); }
        }
        @keyframes playerCollectElegantBow {
          0% { transform: translateY(0) scale(1, 1) rotate(0deg); }
          14% { transform: translateY(4px) scale(0.99, 0.948) rotate(2.6deg); }
          30% { transform: translateY(5px) scale(0.984, 0.936) rotate(3.2deg); }
          44% { transform: translateY(5px) scale(0.984, 0.936) rotate(3.2deg); }
          68% { transform: translateY(2px) scale(0.994, 0.972) rotate(1deg); }
          100% { transform: translateY(0) scale(1, 1) rotate(0deg); }
        }
        @keyframes elegantGlowSparkle {
          0% {
            opacity: 0;
            transform: translate(calc(-50% + var(--dx) * 0.15px), calc(-50% + var(--dy) * 0.15px)) scale(0.1);
          }
          32% {
            opacity: 0.88;
            transform: translate(calc(-50% + var(--dx) * 0.55px), calc(-50% + var(--dy) * 0.55px)) scale(0.95);
          }
          58% {
            opacity: 0.45;
            transform: translate(calc(-50% + var(--dx) * 0.85px), calc(-50% + var(--dy) * 0.85px)) scale(0.55);
          }
          100% {
            opacity: 0;
            transform: translate(calc(-50% + var(--dx) * 1px), calc(-50% + var(--dy) * 1px)) scale(0.06);
          }
        }
        @keyframes elegantHeadShimmer {
          0%, 16% { opacity: 0; transform: translateX(-14px) skewX(-8deg); }
          34% { opacity: 0.5; transform: translateX(2px) skewX(-8deg); }
          48% { opacity: 0.32; transform: translateX(10px) skewX(-8deg); }
          62%, 100% { opacity: 0; transform: translateX(16px) skewX(-8deg); }
        }
        @keyframes elegantHeadGlow {
          0% { opacity: 0; transform: scale(0.72); }
          22% { opacity: 0.98; transform: scale(1.03); }
          48% { opacity: 0.72; transform: scale(1.09); }
          100% { opacity: 0; transform: scale(1.12); }
        }
        @keyframes collectGlow {
          0% { opacity: 0; transform: scale(0.55); }
          35% { opacity: 1; transform: scale(1.05); }
          100% { opacity: 0; transform: scale(1.35); }
        }
        @keyframes coinArenaShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-2px); }
          40% { transform: translateX(2px); }
          60% { transform: translateX(-1px); }
          80% { transform: translateX(1px); }
        }
        @keyframes coinPickupFlash {
          0% { opacity: 0.9; transform: scale(0.4); }
          40% { opacity: 1; transform: scale(1.15); }
          100% { opacity: 0; transform: scale(1.6); }
        }
        @keyframes coinPickupFloat {
          0% { opacity: 0; transform: translate(-50%, 4px) scale(0.85); }
          15% { opacity: 1; transform: translate(-50%, 0) scale(1.08); }
          70% { opacity: 1; transform: translate(-50%, -14px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -26px) scale(0.92); }
        }
        @keyframes heartFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes heartGlow {
          0%, 100% { filter: brightness(1) drop-shadow(0 0 4px rgba(239,68,68,0.4)); }
          50% { filter: brightness(1.3) drop-shadow(0 0 10px rgba(239,68,68,0.8)); }
        }
        @keyframes heartPulseGlow {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.2); }
        }
        @keyframes highScorePulse {
          0%, 100% { box-shadow: 0 0 15px rgba(250,204,21,0.2), inset 0 0 15px rgba(250,204,21,0.05); }
          50% { box-shadow: 0 0 30px rgba(250,204,21,0.4), inset 0 0 20px rgba(250,204,21,0.1); }
        }
        @keyframes highScoreSweep {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        @keyframes highScoreStar {
          0%, 100% { transform: scale(1) rotate(0deg); opacity: 1; }
          50% { transform: scale(1.3) rotate(15deg); opacity: 0.8; }
        }
        @keyframes highScoreText {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes highScoreParticle {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          50% { transform: translateY(-20px) scale(0.8); opacity: 0.7; }
          100% { transform: translateY(-35px) scale(0); opacity: 0; }
        }
        @keyframes shieldFloat {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-6px) rotate(3deg); }
        }
        @keyframes shieldGlow {
          0%, 100% { filter: brightness(1) drop-shadow(0 0 5px rgba(59,130,246,0.5)); }
          50% { filter: brightness(1.3) drop-shadow(0 0 12px rgba(59,130,246,0.9)); }
        }
        @keyframes shieldPulseGlow {
          0%, 100% { opacity: 0.5; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.15); }
        }
        @keyframes shieldBubble {
          0%, 100% { transform: scale(1); opacity: 0.8; }
          50% { transform: scale(1.05); opacity: 1; }
        }
        @keyframes shieldIndicatorPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        @keyframes thunderFlash {
          0% { opacity: 0.9; }
          10% { opacity: 1; }
          20% { opacity: 0.5; }
          35% { opacity: 0.8; }
          50% { opacity: 0.3; }
          100% { opacity: 0; }
        }
        @keyframes thunderDarken {
          0% { opacity: 0; }
          10% { opacity: 0.8; }
          30% { opacity: 0.6; }
          100% { opacity: 0; }
        }
        @keyframes lightningBolt {
          0% { opacity: 1; transform: scaleY(0.3); }
          20% { opacity: 1; transform: scaleY(1); }
          100% { opacity: 0; transform: scaleY(1); }
        }
        @keyframes stormRain {
          0% { transform: translateY(0); opacity: 0.6; }
          100% { transform: translateY(100px); opacity: 0; }
        }
        @keyframes shieldOuterPulse {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.1); }
        }
        @keyframes shieldShine {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.7; }
        }
        @keyframes shieldOrbit {
          0% { transform: rotate(0deg) translateX(50px) rotate(0deg); }
          100% { transform: rotate(360deg) translateX(50px) rotate(-360deg); }
        }
        @keyframes shieldRotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes shieldCoreGlow {
          0%, 100% { opacity: 0.3; transform: scale(0.95); }
          50% { opacity: 0.6; transform: scale(1.05); }
        }
        @keyframes birdWing {
          0% { d: path("M12 6 C8 2, 4 3, 1 1 M12 6 C16 2, 20 3, 23 1"); }
          100% { d: path("M12 6 C8 8, 4 7, 1 9 M12 6 C16 8, 20 7, 23 9"); }
        }
        @keyframes particleFade {
          0% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.2); }
          100% { opacity: 0; transform: scale(0.5); }
        }
        @keyframes fireflyFloat {
          0%, 100% { transform: translate(0, 0); }
          25% { transform: translate(10px, -15px); }
          50% { transform: translate(-5px, -25px); }
          75% { transform: translate(-15px, -10px); }
        }
        @keyframes fireflyGlow {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.9; }
        }
        @keyframes fogDrift {
          0%, 100% { transform: translateX(0); opacity: 0.3; }
          50% { transform: translateX(20px); opacity: 0.4; }
        }
        @keyframes screenShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-3px) translateY(1px); }
          40% { transform: translateX(3px) translateY(-1px); }
          60% { transform: translateX(-2px) translateY(1px); }
          80% { transform: translateX(2px); }
        }
        @keyframes stage2FlameTrail {
          0%, 100% { opacity: 0.6; transform: scaleX(0.9); }
          50% { opacity: 1; transform: scaleX(1.1); }
        }
        @keyframes stage2FlameAura {
          0%, 100% { opacity: 0.7; transform: scale(0.94); }
          50% { opacity: 1; transform: scale(1.08); }
        }
        @keyframes stage2FlameFlicker {
          0%, 100% { transform: scale(1) translateY(0); }
          35% { transform: scale(1.06) translateY(-1px) skewX(-2deg); }
          70% { transform: scale(0.97) translateY(0.5px) skewX(2deg); }
        }
        @keyframes bonusGiftFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes bonusGiftBounce {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.04); }
        }
        @keyframes bonusGiftGlow {
          0%, 100% { opacity: 0.55; transform: scale(0.96); }
          50% { opacity: 0.9; transform: scale(1.03); }
        }
        @keyframes bonusBigGiftGlow {
          0%, 100% { opacity: 0.45; transform: scale(0.98); }
          50% { opacity: 1; transform: scale(1.06); }
        }
        @keyframes bonusGiftSparkle {
          0%, 100% { opacity: 0.2; transform: scale(0.6); }
          50% { opacity: 1; transform: scale(1.2); }
        }
        @keyframes rewardPopupFloat {
          0% { opacity: 0; transform: translateY(6px) scale(0.88); }
          20% { opacity: 1; transform: translateY(0) scale(1.05); }
          70% { opacity: 1; transform: translateY(-10px) scale(1); }
          100% { opacity: 0; transform: translateY(-22px) scale(0.92); }
        }
        @keyframes bigRewardPopupFloat {
          0% { opacity: 0; transform: translateY(8px) scale(0.82); }
          22% { opacity: 1; transform: translateY(-4px) scale(1.2); }
          65% { opacity: 1; transform: translateY(-14px) scale(1.1); }
          100% { opacity: 0; transform: translateY(-32px) scale(1); }
        }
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
        @keyframes stage2CrimsonShurikenSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes stage2CrimsonShurikenPulse {
          0%, 100% { opacity: 0.7; transform: scale(0.94); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        @keyframes stage2CrimsonEmberTrail {
          0% { opacity: 0.9; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.35); }
        }
        @keyframes stage1MagentaCycloneSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes stage1MagentaCyclonePulse {
          0%, 100% { opacity: 0.72; transform: scale(0.95); }
          50% { opacity: 1; transform: scale(1.08); }
        }
        @keyframes stage1PlasmaBladeSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(-360deg); }
        }
        @keyframes stage1PlasmaBladePulse {
          0%, 100% { opacity: 0.75; transform: scale(0.93); }
          50% { opacity: 1; transform: scale(1.12); }
        }
        @keyframes stage1PlasmaArcTrail {
          0% { opacity: 0.92; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.4); }
        }
        @keyframes stage1PlasmaArcFlicker {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 1; }
        }
        @keyframes stage1PlasmaCorePulse {
          0%, 100% { opacity: 0.88; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.18); }
        }
        @keyframes stage2CinematicText {
          0% { opacity: 0; transform: scale(0.94); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes stage1GoArcadeFade {
          0% { opacity: 0; transform: scale(0.88); }
          12% { opacity: 1; transform: scale(1.06); }
          72% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.02); }
        }
        .stage1-go-announce {
          animation: stage1GoArcadeFade 2s ease-in-out forwards;
        }
        @keyframes stage2VortexPulse {
          0%, 100% { opacity: 0.18; transform: scale(1); }
          50% { opacity: 0.38; transform: scale(1.1); }
        }
        @keyframes stage2AuroraDrift {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.2; }
          33% { transform: translate(3%, -2%) scale(1.04); opacity: 0.32; }
          66% { transform: translate(-2%, 2%) scale(0.98); opacity: 0.26; }
        }
        @keyframes stage2MistFloat {
          0%, 100% { transform: translateX(-3%) translateY(0); opacity: 0.12; }
          50% { transform: translateX(3%) translateY(-4px); opacity: 0.28; }
        }
        @keyframes stage2ShimmerPulse {
          0%, 100% { opacity: 0.25; transform: scale(1); }
          50% { opacity: 0.55; transform: scale(1.05); }
        }
        @keyframes stage2PortalEnergySpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes stage2PortalCorePulse {
          0%, 100% { opacity: 0.5; transform: scale(0.92); }
          50% { opacity: 0.95; transform: scale(1.12); }
        }
        @keyframes stage2PortalOrbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes stage2GlowPulse {
          0%, 100% { opacity: 0.3; transform: scale(0.9); }
          50% { opacity: 0.65; transform: scale(1.15); }
        }
        @keyframes stage2MagicalDrift {
          0%, 100% { transform: translate(0, 0); opacity: 0.4; }
          25% { transform: translate(var(--drift-x, 8px), var(--drift-y, -6px)); opacity: 0.85; }
          50% { transform: translate(calc(var(--drift-x, 8px) * -0.5), calc(var(--drift-y, -6px) * 1.4)); opacity: 0.55; }
          75% { transform: translate(calc(var(--drift-x, 8px) * 0.7), calc(var(--drift-y, -6px) * -0.8)); opacity: 0.75; }
        }
        @keyframes stage2SparkleTwinkle {
          0%, 100% { opacity: 0.2; transform: scale(0.5); }
          40% { opacity: 1; transform: scale(1.4); }
          65% { opacity: 0.35; transform: scale(0.75); }
        }
        @keyframes stage2DustDrift {
          0% { transform: translate(0, 0); opacity: 0; }
          8% { opacity: 0.55; }
          100% { transform: translate(-12px, 28px); opacity: 0; }
        }
        @keyframes stage2OrbFloat {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.38; }
          50% { transform: translate(14px, -20px) scale(1.12); opacity: 0.62; }
        }
        @keyframes stage2PortalPulse {
          0%, 100% { opacity: 0.25; transform: scale(0.9); }
          50% { opacity: 0.7; transform: scale(1.08); }
        }
        @keyframes stage2PiAuraPulse {
          0%, 100% { opacity: 0.38; filter: drop-shadow(0 0 28px rgba(168,85,247,0.55)); }
          50% { opacity: 0.62; filter: drop-shadow(0 0 48px rgba(233,213,255,0.9)); }
        }
        @keyframes stage2RayPulse {
          0%, 100% { opacity: 0.2; }
          50% { opacity: 0.65; }
        }
        @keyframes stage2FogBreathe {
          0%, 100% { opacity: 0.14; transform: scaleY(1) translateY(0); }
          50% { opacity: 0.3; transform: scaleY(1.08) translateY(-3px); }
        }
        @keyframes stage2ShimmerSweep {
          0%, 65%, 100% { opacity: 0; transform: translateX(-35%) skewX(-4deg); }
          72% { opacity: 0.45; transform: translateX(0%) skewX(-4deg); }
          80% { opacity: 0; transform: translateX(35%) skewX(-4deg); }
        }
        @keyframes stage2EmberFloat {
          0% { transform: translateY(0) scale(1); opacity: 0; }
          12% { opacity: 0.75; }
          88% { opacity: 0.4; }
          100% { transform: translateY(-48px) scale(0.5); opacity: 0; }
        }
        @keyframes stage2FogSlide {
          0%, 100% { transform: translateX(-3%) translateY(0); opacity: 0.2; }
          50% { transform: translateX(3%) translateY(-2px); opacity: 0.38; }
        }
        @keyframes stage2EnergyPulse {
          0%, 100% { opacity: 0.5; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.03); }
        }
        @keyframes stage2DistantLightning {
          0%, 90%, 100% { background: transparent; }
          91% { background: rgba(196,181,253,0.12); }
          92% { background: transparent; }
          93% { background: rgba(233,213,255,0.18); }
          94% { background: transparent; }
        }
        .game-frozen,
        .game-frozen * {
          animation-play-state: paused !important;
        }
        @keyframes phase2BadgePulse {
          0%, 100% { opacity: 0.75; box-shadow: 0 0 12px rgba(250, 204, 21, 0.25); }
          50% { opacity: 1; box-shadow: 0 0 20px rgba(250, 204, 21, 0.45); }
        }
        @keyframes coinBurst {
          0% { opacity: 1; transform: rotate(inherit) translateY(-8px) scale(1); }
          100% { opacity: 0; transform: rotate(inherit) translateY(-24px) scale(0); }
        }
        @keyframes coinRing {
          0% { opacity: 0.8; transform: scale(1); }
          100% { opacity: 0; transform: scale(3); }
        }
      `}</style>
      {gameState === "start" && (
        <StartScreen
          onStart={startGame}
          selectedCharacter={selectedCharacter}
          selectedPiBobSkin={selectedPiBobSkin}
          selectedPiLilySkin={selectedPiLilySkin}
          onSelectCharacter={setSelectedCharacter}
          onSelectPiBobSkin={handleSelectPiBobSkin}
          onSelectPiLilySkin={handleSelectPiLilySkin}
          isPimimiUnlocked={isPimimiUnlocked}
          isPibobSpaceUnlocked={isPibobSpaceUnlocked}
          isPibobElegantUnlocked={isPibobElegantUnlocked}
          isPililySportUnlocked={isPililySportUnlocked}
          isPililyGoldenUnlocked={isPililyGoldenUnlocked}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          audioManager={audioManager}
          piUser={piUser}
          piIsLoading={piIsLoading}
          piIsInitializing={piIsInitializing}
          piError={piError}
          onPiSignIn={piSignIn}
          paymentStatus={paymentStatus}
          paymentError={paymentError}
          onPayEntryFee={handlePayEntryFee}
          leaderboard={leaderboard}
        />
      )}
      {(gameState === "playing" || gameState === "paused") && (
        <>
          <GameScreen
            coins={coins}
            hearts={hearts}
            shields={shields}
            piDark={piDark}
            piBandit={piBandit}
            projectiles={projectiles}
            score={score}
            lives={lives}
            playerX={playerX}
            facingDirection={facingDirection}
            isPaused={gameState === "paused"}
            character={selectedCharacter}
            soundEnabled={soundEnabled}
            isPlayerHit={isPlayerHit}
            collectFeedbackKey={collectFeedbackKey}
            collectAnimActive={collectAnimActive}
            collectGlanceTurn={collectGlanceTurn}
            coinArenaShakeKey={coinArenaShakeKey}
            isShieldActive={isShieldActive}
            shieldTimeLeft={shieldTimeLeft}
            gameTime={gameTime}
            gameElapsedHundredths={gameElapsedHundredths}
            birds={birds}
            isThunderActive={isThunderActive}
            isPhase2Cinematic={isPhase2Cinematic}
            isPhase2Active={isPhase2Active}
            isStage2BackgroundVisible={isStage2BackgroundVisible}
            particles={particles}
            screenShake={screenShake}
            coinCollectEffects={coinCollectEffects}
            bonusPackages={bonusPackages}
            rewardPopups={rewardPopups}
            onDragMove={handleDragMove}
            onPause={pauseGame}
            onResume={resumeGame}
            onToggleSound={toggleSound}
            showRules={showRules}
            onToggleRules={toggleRules}
            difficultyPulseKey={difficultyPulseKey}
            audioManager={audioManager}
            onArenaMetricsChange={handleArenaMetricsChange}
          />
          
          {countdown !== null && (
            <PiAdventuresCountdown
              value={countdown}
              heroImage={
                (characters.find((c) => c.id === selectedCharacter) || characters[0]).image
              }
            />
          )}
          {showStage1Go && (
            <div className="fixed inset-0 z-[10060] flex items-center justify-center pointer-events-none px-4">
              <p
                className="stage1-go-announce text-[clamp(2.75rem,14vw,4.25rem)] font-black uppercase tracking-[0.14em] text-center leading-none"
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, #fffbeb 0%, #fde047 35%, #fbbf24 60%, #d97706 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  filter:
                    "drop-shadow(0 0 28px rgba(251,191,36,0.95)) drop-shadow(0 0 56px rgba(245,158,11,0.55)) drop-shadow(0 4px 12px rgba(0,0,0,0.6))",
                }}
              >
                STAGE 1 GO!
              </p>
            </div>
          )}
          {stageAnnouncementText && (
            <div className="fixed inset-0 z-[10060] flex items-center justify-center pointer-events-none px-4">
              <p
                className="stage1-go-announce text-[clamp(2.75rem,14vw,4.25rem)] font-black uppercase tracking-[0.14em] text-center leading-none"
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, #fffbeb 0%, #fde047 35%, #fbbf24 60%, #d97706 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  filter:
                    "drop-shadow(0 0 28px rgba(251,191,36,0.95)) drop-shadow(0 0 56px rgba(245,158,11,0.55)) drop-shadow(0 4px 12px rgba(0,0,0,0.6))",
                }}
              >
                STAGE 2 GO!
              </p>
            </div>
          )}
          {showPimimiUnlockPopup && (
            <div className="fixed inset-0 z-[10040] flex items-center justify-center pointer-events-none px-6">
              <div
                className="max-w-xs w-full rounded-2xl border border-amber-400/50 bg-purple-950/92 px-5 py-4 text-center backdrop-blur-md"
                style={{ boxShadow: "0 0 32px rgba(251,191,36,0.35), 0 0 48px rgba(168,85,247,0.25)" }}
              >
                <p className="text-lg sm:text-xl font-black tracking-wide text-yellow-300 drop-shadow-[0_0_16px_rgba(250,204,21,0.8)]">
                  🎉 You unlocked PiMimi!
                </p>
              </div>
            </div>
          )}
          {showPibobSpaceUnlockPopup && (
            <div className="fixed inset-0 z-[10039] flex items-center justify-center pointer-events-none px-6">
              <div
                className="max-w-xs w-full rounded-2xl border border-cyan-400/50 bg-purple-950/92 px-5 py-4 text-center backdrop-blur-md"
                style={{ boxShadow: "0 0 32px rgba(34,211,238,0.35), 0 0 48px rgba(168,85,247,0.25)" }}
              >
                <p className="text-lg sm:text-xl font-black tracking-wide text-cyan-200 drop-shadow-[0_0_16px_rgba(34,211,238,0.8)]">
                  🎉 You unlocked PiBob Space!
                </p>
              </div>
            </div>
          )}
          {showPibobElegantUnlockPopup && (
            <div className="fixed inset-0 z-[10038] flex items-center justify-center pointer-events-none px-6">
              <div
                className="max-w-xs w-full rounded-2xl border border-amber-400/55 bg-purple-950/92 px-5 py-4 text-center backdrop-blur-md"
                style={{ boxShadow: "0 0 32px rgba(251,191,36,0.4), 0 0 48px rgba(168,85,247,0.25)" }}
              >
                <p className="text-lg sm:text-xl font-black tracking-wide text-amber-200 drop-shadow-[0_0_16px_rgba(251,191,36,0.85)]">
                  🎉 You unlocked PiBob Elegant!
                </p>
              </div>
            </div>
          )}
          {showPililySportUnlockPopup && (
            <div className="fixed inset-0 z-[10037] flex items-center justify-center pointer-events-none px-6">
              <div
                className="max-w-xs w-full rounded-2xl border border-cyan-400/50 bg-purple-950/92 px-5 py-4 text-center backdrop-blur-md"
                style={{ boxShadow: "0 0 32px rgba(34,211,238,0.35), 0 0 48px rgba(168,85,247,0.25)" }}
              >
                <p className="text-lg sm:text-xl font-black tracking-wide text-cyan-200 drop-shadow-[0_0_16px_rgba(34,211,238,0.8)]">
                  🎉 You unlocked PiLily Sport!
                </p>
              </div>
            </div>
          )}
          {showPililyGoldenUnlockPopup && (
            <div className="fixed inset-0 z-[10036] flex items-center justify-center pointer-events-none px-6">
              <div
                className="max-w-xs w-full rounded-2xl border border-amber-400/55 bg-purple-950/92 px-5 py-4 text-center backdrop-blur-md"
                style={{ boxShadow: "0 0 32px rgba(251,191,36,0.4), 0 0 48px rgba(168,85,247,0.25)" }}
              >
                <p className="text-lg sm:text-xl font-black tracking-wide text-amber-200 drop-shadow-[0_0_16px_rgba(251,191,36,0.85)]">
                  🎉 You unlocked Golden PiLily!
                </p>
              </div>
            </div>
          )}
          {showVictoryThankYouPopup && (
            <div className="fixed inset-0 z-[10035] flex items-center justify-center pointer-events-none px-6">
              <div
                className="max-w-sm w-full rounded-2xl border border-purple-400/45 bg-purple-950/92 px-5 py-4 text-center backdrop-blur-md"
                style={{ boxShadow: "0 0 28px rgba(168,85,247,0.35), 0 0 40px rgba(59,130,246,0.2)" }}
              >
                <p className="text-base sm:text-lg font-bold tracking-wide text-purple-100/95 leading-snug">
                  Thank you for playing Pi Adventures!
                </p>
              </div>
            </div>
          )}
          {isPhase2Cinematic && (
            <div
              className="fixed inset-0 z-[10000] flex items-center justify-center bg-black touch-none select-none"
              style={{
                opacity: stage2FadeOut ? 0 : 1,
                transition: stage2FadeOut
                  ? `opacity ${PHASE2_FADE_OUT_MS}ms ease-out`
                  : "none",
              }}
            >
              <p
                key={stage2CinematicText ?? "blank"}
                className="px-6 text-center text-xl sm:text-3xl font-black tracking-[0.2em] sm:tracking-[0.35em] text-yellow-300 drop-shadow-[0_0_24px_rgba(250,204,21,0.9)]"
                style={{ animation: "stage2CinematicText 0.6s ease-out forwards" }}
              >
                {stage2CinematicText === "stage1_complete"
                  ? "STAGE 1 COMPLETE"
                  : "GET READY FOR STAGE 2"}
              </p>
            </div>
          )}
          {victoryEndingGameplayFade && (
            <div className="fixed inset-0 z-[10850] pointer-events-none bg-black animate-ending-gameplay-fade" />
          )}
          {isVictoryEndingCinematic && (
            <PiAdventuresEndingCinematic onComplete={handleVictoryEndingComplete} />
          )}
        </>
      )}
      {gameState === "gameover" && (
        <GameOverScreen
          score={score}
          character={selectedCharacter}
          playerName={playerName}
          piUsername={piUser?.username}
          leaderboard={leaderboard}
          gameStats={gameStats}
          isNewHighScore={isNewHighScore}
          finalGameTime={finalGameTime}
          onRestart={handlePayEntryFee}
          onMainMenu={goToMainMenu}
          audioManager={audioManager}
          paymentStatus={paymentStatus}
        />
      )}
      </div>
    </>
  )
}
