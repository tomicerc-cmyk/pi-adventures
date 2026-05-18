"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { Volume2, VolumeX, HelpCircle, X, LogIn, User, Loader2, Wallet, Trophy, Star } from "lucide-react"
import { Howl, Howler } from "howler"
import Script from "next/script"
import { usePiAuth, ENTRY_FEE_AMOUNT, PAYOUT_AMOUNT, WIN_THRESHOLD, type PaymentStatus } from "@/hooks/use-pi-auth"
import { PiAdventuresStartScreen } from "@/components/pi-adventures-start-screen"
import { PiAdventuresCountdown } from "@/components/pi-adventures-countdown"
import { mergePlayerBestIntoLeaderboard } from "@/lib/leaderboard-merge"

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

// Generate fun retro platformer music (Super Mario style, copyright-safe)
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

/** Short arcade "ti" tick for 5–1 countdown */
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
  private musicSoundId: number | null = null
  private paymentFadeTimeout: ReturnType<typeof setTimeout> | null = null

  initialize() {
    if (this.isInitialized) return
    this.isInitialized = true

    this.generatedUrls.click = generateClickSound()
    this.generatedUrls.collect = generateCoinSound()
    this.generatedUrls.shoot = generateWhooshSound()
    this.generatedUrls.impact = generateZapSound()
    this.generatedUrls.move = generateMoveSound()
    this.generatedUrls.heart = generateHeartSound()
    this.generatedUrls.shield = generateShieldSound()
    this.generatedUrls.thunder = generateThunderSound()
    this.generatedUrls.difficultyUp = generateDifficultyUpSound()
    this.generatedUrls.countdownTick = generateCountdownTickSound()
    this.generatedUrls.countdownGo = generateCountdownGoSound()
    this.generatedUrls.gameplay = generate8BitMusic()

    this.sounds.gameplay = new Howl({
      src: [this.generatedUrls.gameplay],
      loop: true,
      volume: this.musicVolume,
      format: ["wav"],
    })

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

  /** Start screen uses the same loop as gameplay */
  playIntroMusic() {
    this.initialize()
    if (this.isMuted || !this.sounds.gameplay) return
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

  /** @deprecated Use playIntroMusic — kept for compatibility */
  playAmbient() {
    this.playIntroMusic()
  }

  stopAmbient() {
    this.stopIntroMusic()
  }

  playGameplayMusic() {
    this.initialize()
    if (this.isMuted || !this.sounds.gameplay) return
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
    if (this.paymentFadeTimeout) {
      clearTimeout(this.paymentFadeTimeout)
      this.paymentFadeTimeout = null
    }
    if (this.sounds.gameplay) {
      this.sounds.gameplay.stop()
      this.musicSoundId = null
    }
  }

  /** Smooth fade for Pi payment sheet — keeps countdown/GO SFX clear */
  fadeOutMusicForPayment(): Promise<void> {
    this.initialize()
    return new Promise((resolve) => {
      if (this.paymentFadeTimeout) {
        clearTimeout(this.paymentFadeTimeout)
        this.paymentFadeTimeout = null
      }

      if (this.isMuted || !this.sounds.gameplay?.playing()) {
        this.stopGameplayMusic()
        resolve()
        return
      }

      const sound = this.sounds.gameplay
      const id = this.musicSoundId ?? sound.play()
      const currentVol =
        typeof sound.volume() === "number" ? (sound.volume() as number) : this.musicVolume

      sound.fade(currentVol, 0, 500, id)
      this.paymentFadeTimeout = setTimeout(() => {
        sound.stop(id)
        this.musicSoundId = null
        this.paymentFadeTimeout = null
        resolve()
      }, 520)
    })
  }

  playClick() {
    this.initialize()
    if (!this.isMuted && this.sounds.click && this.canPlay("click")) {
      this.sounds.click.play()
    }
  }

  playShoot() {
    this.initialize()
    if (!this.isMuted && this.sounds.shoot && this.canPlay("shoot")) {
      this.sounds.shoot.play()
    }
  }

  playCollect() {
    this.initialize()
    if (!this.isMuted && this.sounds.collect && this.canPlay("collect")) {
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
      this.sounds.collect.rate(pitch)
      this.sounds.collect.play()
    }
  }

  // Reset consecutive coin counter (call when player gets hit or game resets)
  resetCoinStreak() {
    this.consecutiveCoins = 0
  }

  playImpact() {
    this.initialize()
    if (!this.isMuted && this.sounds.impact && this.canPlay("impact")) {
      this.sounds.impact.play()
      // Reset coin streak when hit
      this.resetCoinStreak()
    }
  }

  playMove() {
    this.initialize()
    if (!this.isMuted && this.sounds.move && this.canPlay("move")) {
      this.sounds.move.play()
    }
  }

  playHeart() {
    this.initialize()
    if (!this.isMuted && this.sounds.heart && this.canPlay("heart")) {
      this.sounds.heart.play()
    }
  }

  playShield() {
    this.initialize()
    if (!this.isMuted && this.sounds.shield && this.canPlay("shield")) {
      this.sounds.shield.play()
    }
  }

  playThunder() {
    this.initialize()
    if (!this.isMuted && this.sounds.thunder && this.canPlay("thunder")) {
      this.sounds.thunder.play()
    }
  }

  playDifficultyUp() {
    this.initialize()
    if (!this.isMuted && this.sounds.difficultyUp && this.canPlay("difficultyUp")) {
      this.sounds.difficultyUp.play()
    }
  }

  /** Arcade "ti" — step 5..1, slightly higher pitch as countdown nears GO */
  playCountdownTick(step: number) {
    this.initialize()
    if (this.isMuted || !this.sounds.countdownTick) return
    const clamped = Math.max(1, Math.min(5, step))
    const rate = 1 + (5 - clamped) * 0.045
    this.sounds.countdownTick.rate(rate)
    this.sounds.countdownTick.play()
  }

  /** Racing-style start sting when countdown hits GO */
  playCountdownGo() {
    this.initialize()
    if (this.isMuted || !this.sounds.countdownGo) return
    this.sounds.countdownGo.stop()
    this.sounds.countdownGo.rate(1)
    this.sounds.countdownGo.play()
  }

  // Update music playback rate based on score for intensity
  updateMusicIntensity(score: number) {
    if (!this.sounds.gameplay) return

    const tier = getDifficultyTier(score)
    const progress = Math.min(tier / 12, 1)
    const targetRate = 1.0 + progress * 0.08
    
    // Very smooth transition
    if (Math.abs(this.currentMusicRate - targetRate) > 0.002) {
      this.currentMusicRate = this.currentMusicRate + (targetRate - this.currentMusicRate) * 0.03
      this.sounds.gameplay.rate(this.currentMusicRate)
    }
  }

  // Reset music rate
  resetMusicIntensity() {
    this.currentMusicRate = 1.0
    if (this.sounds.gameplay) {
      this.sounds.gameplay.rate(1.0)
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
type Character = "pibob" | "pilily" | "pimimi"

const characters: { id: Character; name: string; image: string }[] = [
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

interface FlyingBird {
  id: number
  y: number
  startX: number
  direction: 1 | -1
  speed: number
  size: number
}

/** Difficulty tier increases every 25 Pi coins — scales speed & timing only, never projectile count */
const COINS_PER_DIFFICULTY_TIER = 25
const MAX_DIFFICULTY_TIER = 24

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

type EnemyShotStyle = "normal" | "side" | "straight"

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
  return 1 + tiersAfter100 * 0.04
}

function buildProjectileVolley(
  enemyId: 1 | 2,
  bulletCount: number,
  originX: number,
  type: "green_orb" | "red_spike",
  baseSpeedY: number,
  playerX: number,
  idSeed: number,
  shotStyle: EnemyShotStyle
): Projectile[] {
  const projectiles: Projectile[] = []
  const playerDir = playerX > originX ? 1 : -1

  for (let i = 0; i < bulletCount; i++) {
    let spreadX: number

    if (shotStyle === "straight") {
      spreadX = (Math.random() - 0.5) * 0.06
    } else if (shotStyle === "side") {
      spreadX = playerDir * (0.32 + Math.random() * 0.14)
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
  selected_hero?: string
}

function mapLeaderboardRows(
  rows: {
    id?: string
    username: string
    score: number
    created_at: string
  }[]
): LeaderboardEntry[] {
  return rows.map((entry) => ({
    id: entry.id,
    name: entry.username,
    score: entry.score,
    date: new Date(entry.created_at).toLocaleDateString(),
    pi_username: entry.username,
  }))
}

interface GameStats {
  total_games: number
  total_coins: number
  best_score: number
  best_time: number | null
  current_streak: number
  best_streak: number
}

// Fetch leaderboard from Supabase (real data only — never cached)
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
        rows.map((r) => `${r.pi_username ?? r.name}=${r.score}`).join(", ")
      )
    }
    return rows
  } catch (err) {
    console.error("[Leaderboard] Supabase fetch failure (network):", err)
    return []
  }
}

// Submit score to Supabase — returns fresh leaderboard and whether it was a new high score
async function submitScore(
  playerName: string,
  piUsername: string | undefined,
  score: number,
  gameTime: number,
  selectedHero: string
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
      body: JSON.stringify({ playerName, piUsername, score, gameTime, selectedHero }),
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
      console.log(`[Leaderboard] Score updated: ${data.previousScore ?? "?"} → ${data.savedScore}`)
    } else {
      console.log(`[Leaderboard] Score unchanged (still ${data.previousScore ?? data.savedScore})`)
    }

    const leaderboard =
      data.leaderboard?.length > 0 ? mapLeaderboardRows(data.leaderboard) : await fetchLeaderboard()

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
    if (!res.ok) return null
    const data = await res.json()
    return data.stats
  } catch {
    return null
  }
}

// Player character component
function PlayerCharacter({
  x,
  character,
  facingDirection,
  isHit,
  isCollecting,
}: {
  x: number
  character: Character
  facingDirection: number
  isHit: boolean
  isCollecting: boolean
}) {
  const charData = characters.find((c) => c.id === character) || characters[0]

  return (
    <div
      className="absolute w-20 h-20 z-30 pointer-events-none"
      style={{
        left: `calc(${x}% - 40px)`,
        bottom: "8px",
        transform: `scaleX(${facingDirection})`,
        transition: "left 0.05s linear",
        willChange: "left, transform",
        // Squash/stretch bounce on coin collect
        animation: isCollecting ? "playerCollectBounce 0.25s ease-out" : "none",
      }}
    >
      {isHit && (
        <div
          className="absolute inset-[-4px] rounded-full animate-pulse"
          style={{
            background: "radial-gradient(circle, rgba(239, 68, 68, 0.8) 0%, transparent 70%)",
            boxShadow: "0 0 20px rgba(239, 68, 68, 0.9), 0 0 40px rgba(239, 68, 68, 0.6)",
          }}
        />
      )}
      {isCollecting && (
        <div
          className="absolute inset-[-6px] rounded-full"
          style={{
            background: "radial-gradient(circle, rgba(250, 204, 21, 0.6) 0%, transparent 70%)",
            animation: "collectGlow 0.25s ease-out",
          }}
        />
      )}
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
  )
}

// Pi Coin component
function PiCoin({ x, y, rotation }: { x: number; y: number; rotation: number }) {
  return (
    <div
      className="absolute w-12 h-12 z-20"
      style={{
        left: `calc(${x}% - 24px)`,
        top: `${y}%`,
        transform: `rotate(${rotation}deg)`,
      }}
    >
      <div className="absolute inset-0 rounded-full bg-yellow-400/30 blur-md animate-pulse"></div>
      <div className="relative w-12 h-12 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-600 shadow-[0_0_15px_rgba(234,179,8,0.6)] border-2 border-yellow-500">
        <div className="absolute inset-1 rounded-full bg-gradient-to-br from-yellow-400 via-amber-500 to-yellow-700 flex items-center justify-center">
          <span
            className="text-yellow-200 font-bold text-xl drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]"
            style={{ fontFamily: "serif" }}
          >
            π
          </span>
        </div>
        <div className="absolute top-1 left-2 w-3 h-3 bg-white/50 rounded-full blur-sm"></div>
        <div className="absolute top-2 left-3 w-1.5 h-1.5 bg-white/70 rounded-full"></div>
      </div>
    </div>
  )
}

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
        className="absolute inset-[-6px] rounded-full blur-lg"
        style={{
          background: "radial-gradient(circle, rgba(59, 130, 246, 0.6) 0%, transparent 70%)",
          animation: "shieldPulseGlow 1.2s ease-in-out infinite",
        }}
      />
      <div className="relative w-12 h-12 flex items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-10 h-10 drop-shadow-[0_0_10px_rgba(59,130,246,0.8)]"
        >
          <path
            d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z"
            fill="url(#shieldGradient)"
            stroke="#3b82f6"
            strokeWidth="0.5"
          />
          <path
            d="M12 4L6 6.5v5c0 4.25 2.88 8.18 6 9.5 3.12-1.32 6-5.25 6-9.5v-5L12 4z"
            fill="url(#shieldInnerGradient)"
          />
          <defs>
            <linearGradient id="shieldGradient" x1="4" y1="2" x2="20" y2="19">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="50%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
            <linearGradient id="shieldInnerGradient" x1="6" y1="4" x2="18" y2="21">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor="#60a5fa" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute top-2 left-5 w-2 h-3 bg-white/40 rounded-full blur-[2px] rotate-12" />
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

// Projectile component
function ProjectileSprite({ projectile }: { projectile: Projectile }) {
  const rotationOffset = projectile.id % 360

  if (projectile.type === "green_orb") {
    return (
      <div
        className="absolute w-6 h-6 z-20"
        style={{
          left: `calc(${projectile.x}% - 12px)`,
          top: `${projectile.y}%`,
        }}
      >
        <div
          className="absolute -inset-2 rounded-full animate-pulse"
          style={{
            background: "radial-gradient(circle, rgba(74,222,128,0.6) 0%, rgba(74,222,128,0.3) 40%, transparent 70%)",
            filter: "blur(4px)",
          }}
        ></div>
        <div className="absolute inset-0 rounded-full bg-green-400 blur-md animate-pulse"></div>
        <div
          className="relative w-6 h-6 rounded-full bg-gradient-to-br from-lime-300 via-green-400 to-emerald-500 border border-lime-300"
          style={{
            boxShadow:
              "0 0 12px rgba(74,222,128,1), 0 0 24px rgba(74,222,128,0.8), 0 0 36px rgba(74,222,128,0.5), inset 0 0 8px rgba(255,255,255,0.3)",
          }}
        >
          <div className="absolute top-0.5 left-1 w-2 h-2 bg-white/80 rounded-full blur-sm"></div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="absolute w-7 h-7 z-20"
      style={{
        left: `calc(${projectile.x}% - 14px)`,
        top: `${projectile.y}%`,
      }}
    >
      <div
        className="absolute -inset-3 rounded-full animate-pulse"
        style={{
          background: "radial-gradient(circle, rgba(239,68,68,0.7) 0%, rgba(239,68,68,0.4) 40%, transparent 70%)",
          filter: "blur(6px)",
        }}
      ></div>
      <div
        className="absolute -inset-1 rounded-full"
        style={{
          background: "radial-gradient(circle, rgba(255,100,100,0.5) 0%, transparent 60%)",
          filter: "blur(3px)",
        }}
      ></div>
      <div
        className="relative w-7 h-7 animate-spin"
        style={{
          animationDuration: "0.5s",
          animationTimingFunction: "linear",
          transform: `rotate(${rotationOffset}deg)`,
        }}
      >
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <div
            key={angle}
            className="absolute w-1.5 h-3 rounded-t-full"
            style={{
              left: "50%",
              top: "50%",
              transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-8px)`,
              background: "linear-gradient(to top, #b91c1c, #f87171)",
              boxShadow: "0 0 4px rgba(239,68,68,0.8)",
            }}
          />
        ))}
        <div
          className="absolute inset-1.5 rounded-full bg-gradient-to-br from-red-400 via-red-600 to-red-800"
          style={{
            boxShadow:
              "0 0 8px rgba(239,68,68,1), 0 0 16px rgba(239,68,68,0.7), inset 0 0 4px rgba(255,200,200,0.4)",
          }}
        ></div>
      </div>
    </div>
  )
}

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

// Rules Overlay Component
function RulesOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800/95 rounded-2xl p-6 max-w-sm w-full border border-purple-500/50 relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white hover:bg-slate-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-2xl font-bold text-yellow-400 mb-4 text-center">Game Rules</h2>

        <div className="space-y-4 text-white">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-yellow-300 to-yellow-600 flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-yellow-900" style={{ fontFamily: "serif" }}>
                π
              </span>
            </div>
            <div>
              <p className="font-semibold text-yellow-300">Collect Pi Coins</p>
              <p className="text-sm text-slate-300">Collect as many falling Pi coins as you can!</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center shrink-0 text-lg">❤️</div>
            <div>
              <p className="font-semibold text-red-300">3 Lives</p>
              <p className="text-sm text-slate-300">Get hit 3 times = Game Over. Missed coins are safe!</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <img src={enemies.pidark.image} alt="PiDark" className="w-8 h-8 object-contain shrink-0" />
            <div>
              <p className="font-semibold text-purple-300">PiDark</p>
              <p className="text-sm text-slate-300">
                Throws <span className="text-green-400 font-semibold">green glowing orbs</span>. Dodge them!
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <img src={enemies.pibandit.image} alt="PiBandit" className="w-8 h-8 object-contain shrink-0" />
            <div>
              <p className="font-semibold text-orange-300">PiBandit</p>
              <p className="text-sm text-slate-300">
                Throws <span className="text-red-400 font-semibold">red spiked balls</span>. Watch out!
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-600">
            <p className="text-sm text-slate-400 text-center">
              Projectiles bounce off walls! Every 25 Pi coins, enemies attack faster and move quicker.
            </p>
          </div>
        </div>
      </div>
    </div>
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
        π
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

// Start Screen Component — fantasy login UI
function StartScreen({
  onStart: _onStart,
  selectedCharacter,
  onSelectCharacter,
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
  leaderboardLoading,
}: {
  onStart: () => void
  selectedCharacter: Character
  onSelectCharacter: (char: Character) => void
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
  leaderboardLoading: boolean
}) {
  return (
    <PiAdventuresStartScreen
      selectedCharacter={selectedCharacter}
      onSelectCharacter={onSelectCharacter}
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
      leaderboardLoading={leaderboardLoading}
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
  isPlayerCollecting,
  isShieldActive,
  shieldTimeLeft,
  gameTime,
  birds,
  isThunderActive,
  particles,
  screenShake,
  coinCollectEffects,
  onDragMove,
  onPause,
  onResume,
  onToggleSound,
  showRules,
  onToggleRules,
  difficultyPulseKey,
  audioManager,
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
  isPlayerCollecting: boolean
  isShieldActive: boolean
  shieldTimeLeft: number
  gameTime: number
  birds: FlyingBird[]
  isThunderActive: boolean
  particles: { id: number; x: number; y: number; vx: number; vy: number }[]
  screenShake: boolean
  coinCollectEffects: { id: number; x: number; y: number }[]
  onDragMove: (x: number) => void
  onPause: () => void
  onResume: () => void
  onToggleSound: () => void
  showRules: boolean
  onToggleRules: () => void
  difficultyPulseKey: number
  audioManager: GameAudioManager
}) {
  const gameContainerRef = useRef<HTMLDivElement>(null)

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPaused) return

    const container = gameContainerRef.current
    if (!container) return

    const rect = container.getBoundingClientRect()
    const relativeX = e.clientX - rect.left
    const percentX = (relativeX / rect.width) * 100
    const clampedX = Math.max(8, Math.min(92, percentX))

    if (Math.abs(clampedX - playerX) > 2) {
      audioManager.playMove()
    }

    onDragMove(clampedX)
  }

  const handlePause = () => {
    audioManager.playClick()
    onPause()
  }

  const handleResume = () => {
    audioManager.playClick()
    onResume()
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
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerMove}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `url('https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IMG_0339-OpZnv73qFruOKhLEcmF5BzWXqmPYpJ.png')`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
        }}
      />

      <div className="absolute inset-0 bg-gradient-to-b from-purple-900/20 via-transparent to-purple-950/30 pointer-events-none"></div>

      <div className="absolute inset-0 overflow-hidden pointer-events-none z-10">
        {[...Array(15)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1.5 h-1.5 bg-purple-300 rounded-full animate-float"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${3 + Math.random() * 2}s`,
            }}
          />
        ))}
      </div>

      <div className="relative z-40 px-4 pt-[env(safe-area-inset-top,12px)] pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 bg-slate-900/70 backdrop-blur-sm rounded-full px-3 py-1.5 border border-yellow-500/50 flex-shrink-0">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-yellow-300 to-yellow-600 flex items-center justify-center">
              <span className="text-[10px] font-bold text-yellow-900" style={{ fontFamily: "serif" }}>
                π
              </span>
            </div>
            <span className="text-white font-bold text-sm">{score}</span>
          </div>

          {/* Game Timer */}
          <div className="bg-slate-900/70 backdrop-blur-sm rounded-full px-2.5 py-1 border border-cyan-500/50 flex-shrink-0">
            <span className="text-cyan-400 font-mono font-bold text-xs tabular-nums">
              {String(Math.floor(gameTime / 60)).padStart(2, "0")}:{String(gameTime % 60).padStart(2, "0")}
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

          {/* Shield indicator */}
          {isShieldActive && (
            <div 
              className="bg-blue-900/80 backdrop-blur-sm rounded-full px-2.5 py-1 border border-blue-400/70 flex-shrink-0"
              style={{ animation: "shieldIndicatorPulse 1s ease-in-out infinite" }}
            >
              <span className="text-blue-300 font-bold text-xs">
                SHIELD {shieldTimeLeft}s
              </span>
            </div>
          )}
        </div>
      </div>

      <div
        className="relative flex-1 mx-3 mb-20 border-4 border-yellow-500/50 rounded-2xl overflow-hidden shadow-[0_0_20px_rgba(234,179,8,0.3)]"
        style={screenShake ? { animation: "screenShake 0.15s ease-in-out" } : {}}
      >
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

        {/* Thunder/Lightning effect - dramatic multi-layer */}
        {isThunderActive && (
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

        {/* Flying birds */}
        {birds.map((bird) => (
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

        {/* Ambient particles */}
        {particles.map((p) => (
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

        {/* Fireflies / floating dust - ambient atmosphere */}
        {[...Array(8)].map((_, i) => (
          <div
            key={`firefly-${i}`}
            className="absolute w-1.5 h-1.5 rounded-full pointer-events-none"
            style={{
              left: `${10 + (i * 12)}%`,
              top: `${20 + (i % 3) * 25}%`,
              background: i % 2 === 0 ? "rgba(250,204,21,0.6)" : "rgba(147,197,253,0.5)",
              boxShadow: i % 2 === 0 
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
          <PiCoin key={coin.id} x={coin.x} y={coin.y} rotation={coin.rotation} />
        ))}

        {hearts.map((heart) => (
          <HeartPickupSprite key={heart.id} x={heart.x} y={heart.y} />
        ))}

        {shields.map((shield) => (
          <ShieldPickupSprite key={shield.id} x={shield.x} y={shield.y} />
        ))}

        {projectiles.map((proj) => (
          <ProjectileSprite key={proj.id} projectile={proj} />
        ))}

        <PlayerCharacter x={playerX} character={character} facingDirection={facingDirection} isHit={isPlayerHit} isCollecting={isPlayerCollecting} />

        {/* Coin collect burst effects */}
        {coinCollectEffects.map((effect) => (
          <div
            key={effect.id}
            className="absolute pointer-events-none z-30"
            style={{
              left: `calc(${effect.x}% - 16px)`,
              top: `${effect.y}%`,
            }}
          >
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-full bg-yellow-400"
                style={{
                  animation: `coinBurst 0.5s ease-out forwards`,
                  animationDelay: `${i * 0.03}s`,
                  transform: `rotate(${i * 60}deg) translateY(-8px)`,
                  boxShadow: "0 0 4px rgba(250,204,21,0.8)",
                }}
              />
            ))}
            <div
              className="absolute w-4 h-4 rounded-full bg-yellow-300/60"
              style={{
                left: "8px",
                top: "8px",
                animation: "coinRing 0.4s ease-out forwards",
              }}
            />
          </div>
        ))}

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
                backdropFilter: "blur(2px)",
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

        <div className="relative flex flex-col items-center gap-2">
          <p className="text-white/60 text-xs font-medium">Drag anywhere to move</p>

          <button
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
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-slate-800/90 backdrop-blur-sm rounded-2xl p-6 text-center border border-slate-600">
            <h2 className="text-2xl font-bold text-white mb-4">Paused</h2>
            <button
              onClick={handleResume}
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
  leaderboardLoading,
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
  leaderboardLoading: boolean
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
          <div className="w-16 h-16 mx-auto mb-2">
            <img
              src={charData.image}
              alt={charData.name}
              className={`w-full h-full object-contain ${won ? "" : "grayscale opacity-70"}`}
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
          <div className="flex items-center justify-center gap-6">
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
                {String(Math.floor(finalGameTime / 60)).padStart(2, "0")}:{String(finalGameTime % 60).padStart(2, "0")}
              </span>
            </div>
            {gameStats && (
              <div className="text-center">
                <p className="text-slate-400 text-xs mb-1">Best</p>
                <span className="text-2xl font-bold text-purple-400 tabular-nums">{gameStats.best_score}</span>
              </div>
            )}
          </div>
        </div>

        {/* Game Stats card */}
        {gameStats && (
          <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl p-4 border border-purple-500/30 w-full">
            <h3 className="text-purple-400 text-sm font-bold mb-3 uppercase tracking-widest text-center">Your Stats</h3>
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="bg-slate-900/60 rounded-lg py-2 px-1">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider">Games</p>
                <p className="text-white font-bold text-base tabular-nums">{gameStats.total_games}</p>
              </div>
              <div className="bg-slate-900/60 rounded-lg py-2 px-1">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider">Coins</p>
                <p className="text-yellow-400 font-bold text-base tabular-nums">{gameStats.total_coins}</p>
              </div>
              <div className="bg-slate-900/60 rounded-lg py-2 px-1">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider">Best Time</p>
                <p className="text-cyan-400 font-bold text-sm font-mono tabular-nums">
                  {gameStats.best_time ? `${String(Math.floor(gameStats.best_time / 60)).padStart(2, "0")}:${String(gameStats.best_time % 60).padStart(2, "0")}` : "--:--"}
                </p>
              </div>
              <div className="bg-slate-900/60 rounded-lg py-2 px-1">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider">Streak</p>
                <p className="text-green-400 font-bold text-base tabular-nums">{gameStats.current_streak}</p>
              </div>
              <div className="bg-slate-900/60 rounded-lg py-2 px-1">
                <p className="text-slate-500 text-[10px] uppercase tracking-wider">Best</p>
                <p className="text-orange-400 font-bold text-base tabular-nums">{gameStats.best_streak}</p>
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
          {leaderboardLoading ? (
            <p className="text-slate-500 text-sm text-center py-4 animate-pulse">Loading leaderboard…</p>
          ) : leaderboard.length > 0 ? (
            <div className="space-y-1.5">
              {leaderboard.slice(0, 10).map((entry, index) => {
                const isCurrentPlayer =
                  (piUsername && entry.pi_username === piUsername) ||
                  entry.name === playerName ||
                  entry.pi_username === playerName
                const medalIcons = ["\u{1F947}", "\u{1F948}", "\u{1F949}"]

                return (
                  <div
                    key={entry.id ?? `${entry.pi_username ?? entry.name}-${index}`}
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
                      <span className={`text-sm truncate ${isCurrentPlayer ? "text-yellow-300 font-semibold" : "text-white"}`}>
                        {entry.pi_username ? `@${entry.pi_username}` : entry.name}
                        {isCurrentPlayer && <span className="text-yellow-500 text-xs ml-1">(you)</span>}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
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
            <p className="text-slate-500 text-sm text-center py-4">No scores yet — be the first legend!</p>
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
  const [lives, setLives] = useState(3)
  const [playerX, setPlayerX] = useState(50)
  const [facingDirection, setFacingDirection] = useState(1)
  const [coins, setCoins] = useState<Coin[]>([])
  const [hearts, setHearts] = useState<HeartPickup[]>([])
  const [shields, setShields] = useState<ShieldPickup[]>([])
  const [projectiles, setProjectiles] = useState<Projectile[]>([])
  const [isShieldActive, setIsShieldActive] = useState(false)
  const [shieldTimeLeft, setShieldTimeLeft] = useState(0)
  const [gameTime, setGameTime] = useState(0) // Game timer in seconds
  const [birds, setBirds] = useState<FlyingBird[]>([])
  const [isThunderActive, setIsThunderActive] = useState(false)
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; vx: number; vy: number }[]>([])
  const [screenShake, setScreenShake] = useState(false)
  const [difficultyPulseKey, setDifficultyPulseKey] = useState(0)
  const lastDifficultyTierRef = useRef(0)
  const [coinCollectEffects, setCoinCollectEffects] = useState<{ id: number; x: number; y: number }[]>([])
  const [finalGameTime, setFinalGameTime] = useState(0) // Store final time when game ends
  const [selectedCharacter, setSelectedCharacter] = useState<Character>("pibob")
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [showRules, setShowRules] = useState(false)
  const [isPlayerHit, setIsPlayerHit] = useState(false)
  const [isPlayerCollecting, setIsPlayerCollecting] = useState(false)
  const [playerName, setPlayerName] = useState("")
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [leaderboardLoading, setLeaderboardLoading] = useState(true)
  const [gameStats, setGameStats] = useState<GameStats | null>(null)
  const [isNewHighScore, setIsNewHighScore] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null) // null = off; 5→0 = pre-game countdown after payment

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
        `[Leaderboard] Ignoring stale refresh from "${source}" (gen ${fetchGen} ≠ ${leaderboardFetchGenRef.current})`
      )
      return
    }
    setLeaderboard(entries)
    console.log(`[Leaderboard] Leaderboard refreshed (${source})`)
  }, [])

  const refreshLeaderboardState = useCallback(
    async (source: string): Promise<LeaderboardEntry[]> => {
      const fetchGen = ++leaderboardFetchGenRef.current
      setLeaderboardLoading(true)
      console.log(`[Leaderboard] Fetching latest from Supabase (${source})…`)
      try {
        const entries = await fetchLeaderboard()
        applyLeaderboard(entries, source, fetchGen)
        return entries
      } finally {
        if (fetchGen === leaderboardFetchGenRef.current) {
          setLeaderboardLoading(false)
        }
      }
    },
    [applyLeaderboard]
  )

  useEffect(() => {
    void refreshLeaderboardState("initial-load")
  }, [refreshLeaderboardState])

  // Poll only on main menu — avoid racing game-over save with a stale GET
  useEffect(() => {
    if (gameState !== "start") return

    void refreshLeaderboardState("main-menu-open")

    const refreshInterval = setInterval(() => {
      void refreshLeaderboardState("main-menu-poll")
    }, 5000)

    return () => clearInterval(refreshInterval)
  }, [gameState, refreshLeaderboardState])

  // Fetch player stats when Pi user is authenticated
  useEffect(() => {
    if (piUser?.username) {
      fetchGameStats(piUser.username).then((stats) => {
        if (stats) setGameStats(stats)
      })
    }
  }, [piUser])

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

  // Gameplay music only after countdown reaches GO — not during payment or 5→0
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
    audioManager.playGameplayMusic()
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

  const playerXRef = useRef(playerX)
  const scoreRef = useRef(score)
  const livesRef = useRef(lives)
  const lastPlayerXRef = useRef(playerX)
  const isInvulnerableRef = useRef(false)
  const gameWonRef = useRef(false) // Prevents race condition: once true, blocks further damage/game-over
  const collectedCoinsRef = useRef<Set<number>>(new Set())
  const collectedHeartsRef = useRef<Set<number>>(new Set())
  const collectedShieldsRef = useRef<Set<number>>(new Set())
  const lastHeartScoreRef = useRef(0) // Track score at which last heart spawned
  const lastShieldScoreRef = useRef(0) // Track score at which last shield spawned
  const shieldActiveRef = useRef(false)
  const lastThunderTimeRef = useRef(0)
  const MAX_LIVES = 5

  const piDarkCanShoot = useRef(true)
  const piBanditCanShoot = useRef(true)
  const alternateDoubleEnemyRef = useRef<1 | 2>(1)
  const enemyActiveShotsRef = useRef<{ 1: number; 2: number }>({ 1: 0, 2: 0 })

  const releaseEnemyShot = useCallback((enemyId: 1 | 2) => {
    enemyActiveShotsRef.current[enemyId] = Math.max(0, enemyActiveShotsRef.current[enemyId] - 1)
    if (enemyActiveShotsRef.current[enemyId] === 0) {
      if (enemyId === 1) piDarkCanShoot.current = true
      else piBanditCanShoot.current = true
    }
  }, [])

  const audioManagerLoopRef = useRef(audioManager)

  useEffect(() => {
    playerXRef.current = playerX
  }, [playerX])

  useEffect(() => {
    scoreRef.current = score
  }, [score])

  useEffect(() => {
    livesRef.current = lives
  }, [lives])

  const handleDragMove = useCallback((newX: number) => {
    // Block movement during countdown
    if (countdown !== null) return
    
    const lastX = lastPlayerXRef.current
    if (newX < lastX - 0.5) {
      setFacingDirection(-1)
    } else if (newX > lastX + 0.5) {
      setFacingDirection(1)
    }
    lastPlayerXRef.current = newX
    setPlayerX(newX)
  }, [countdown])

  const resetGame = useCallback(() => {
    setScore(0)
    setLives(3)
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
    collectedCoinsRef.current.clear()
    collectedHeartsRef.current.clear()
    collectedShieldsRef.current.clear()
    lastHeartScoreRef.current = 0
    lastShieldScoreRef.current = 0
    shieldActiveRef.current = false
    setHearts([])
    setShields([])
    setIsShieldActive(false)
    setShieldTimeLeft(0)
    setGameTime(0)
    setBirds([])
    setIsThunderActive(false)
    setParticles([])
    setScreenShake(false)
    setCoinCollectEffects([])
    setFinalGameTime(0)
    lastDifficultyTierRef.current = 0
    setDifficultyPulseKey(0)
    lastThunderTimeRef.current = 0
    setIsPlayerHit(false)
    setIsPlayerCollecting(false)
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
  }, [resetPaymentStatus])

  // Game timer effect - counts up every second while playing
  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return

    const timerInterval = setInterval(() => {
      setGameTime((prev) => prev + 1)
    }, 1000)

    return () => clearInterval(timerInterval)
  }, [gameState, countdown])

  // Shield countdown effect
  useEffect(() => {
    if (!isShieldActive) return

    const countdownInterval = setInterval(() => {
      setShieldTimeLeft((prev) => {
        if (prev <= 1) {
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

    // Bird spawner - random bird every 8-15 seconds
    const birdInterval = setInterval(() => {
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
      thunderCheckCount++
      const currentScore = scoreRef.current
      // Minimum 15 seconds between thunders (3 checks * 5 seconds)
      const canThunder = thunderCheckCount >= 3 && currentScore >= 15
      // Base 20% chance, increasing with score
      const thunderChance = currentScore >= 80 ? 0.40 : currentScore >= 60 ? 0.32 : currentScore >= 40 ? 0.25 : 0.20
      
      if (canThunder && Math.random() < thunderChance) {
        thunderCheckCount = 0 // Reset counter
        setIsThunderActive(true)
        audioManager.playThunder()
        // Flash lasts 1.2 seconds for full effect
        setTimeout(() => setIsThunderActive(false), 1200)
      }
    }, 5000)

    // Ambient particles - subtle background sparkles
    const particleInterval = setInterval(() => {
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
    setGameState("playing")
    audioManager.resetCoinStreak()
    audioManager.resetMusicIntensity()
    audioManager.stopGameplayMusic()
    setCountdown(5)
  }, [resetGame, audioManager])

  // Countdown SFX — synced to each displayed number (5→1 tick, 0 = GO sting)
  useEffect(() => {
    if (countdown === null || !soundEnabled) return
    if (countdown === 0) {
      audioManager.playCountdownGo()
    } else if (countdown >= 1 && countdown <= 5) {
      audioManager.playCountdownTick(countdown)
    }
  }, [countdown, soundEnabled, audioManager])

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
      // Capture the final game time before state changes
      const endTime = gameTime
      setFinalGameTime(endTime)
      setGameState("gameover")
      audioManager.stopGameplayMusic()

      const piUsername = piUser?.username
      const displayName = piUsername || playerName || "Anonymous"

      void (async () => {
        console.log(`[Leaderboard] Game over — saving score ${finalScore} for ${displayName}`)

        leaderboardFetchGenRef.current += 1

        const result = await submitScore(
          displayName,
          piUsername,
          finalScore,
          endTime,
          selectedCharacter
        )

        let nextList = result.leaderboard
        if (result.scoreUpdated || result.isNewHighScore) {
          nextList = mergePlayerBestIntoLeaderboard(nextList, {
            piUsername,
            displayName,
            score: finalScore,
          })
        }

        leaderboardFetchGenRef.current += 1
        setLeaderboard(nextList)
        setLeaderboardLoading(false)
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
    if (gameState !== "playing") return

    const moveSpeed = 3

    const handleKeyDown = (e: KeyboardEvent) => {
      // Block movement during countdown
      if (countdown !== null) return
      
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
      } else if (e.key === "Escape" || e.key === " ") {
        setGameState((prev) => (prev === "playing" ? "paused" : "playing"))
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [gameState, countdown])

  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return

    const spawnInterval = setInterval(() => {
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
  if (currentScore >= 35 && scoreSinceLastShield >= 40 && Math.random() < 0.12) {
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

  const piDarkXRef = useRef(piDark.x)
  const piBanditXRef = useRef(piBandit.x)

  useEffect(() => {
    piDarkXRef.current = piDark.x
  }, [piDark.x])
  useEffect(() => {
    piBanditXRef.current = piBandit.x
  }, [piBandit.x])

  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return

    let timeoutId: NodeJS.Timeout

    const scheduleShoot = () => {
      const { spawnIntervalMs } = getDifficultyParams(scoreRef.current)
      timeoutId = setTimeout(() => {
        if (piDarkCanShoot.current) {
          piDarkCanShoot.current = false
          setPiDark((prev) => ({ ...prev, isShooting: true }))

          audioManager.playShoot()

          const score = scoreRef.current
          const params = getDifficultyParams(score)
          const shootParams = getShootingParams(score, 1, alternateDoubleEnemyRef.current)
          const baseSpeedY =
            0.3 * params.speedMultiplier * getPost100BulletSpeedMultiplier(score)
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
          enemyActiveShotsRef.current[1] += volley.length
          setProjectiles((prev) => [...prev, ...volley])
          if (score >= 25 && score < 75) {
            alternateDoubleEnemyRef.current = alternateDoubleEnemyRef.current === 1 ? 2 : 1
          }

          setTimeout(() => setPiDark((prev) => ({ ...prev, isShooting: false })), 300)
        }
        scheduleShoot()
      }, spawnIntervalMs)
    }

    scheduleShoot()
    return () => clearTimeout(timeoutId)
  }, [gameState, countdown, audioManager])

  useEffect(() => {
    if (gameState !== "playing" || countdown !== null) return

    let timeoutId: NodeJS.Timeout

    const { spawnIntervalMs } = getDifficultyParams(scoreRef.current)
    const initialDelay = setTimeout(() => {
      const scheduleShoot = () => {
        const { spawnIntervalMs: banditInterval } = getDifficultyParams(scoreRef.current)
        const interval = Math.max(480, Math.round(banditInterval * 0.92))
        timeoutId = setTimeout(() => {
          if (piBanditCanShoot.current) {
            piBanditCanShoot.current = false
            setPiBandit((prev) => ({ ...prev, isShooting: true }))

            audioManager.playShoot()

            const score = scoreRef.current
            const params = getDifficultyParams(score)
            const shootParams = getShootingParams(score, 2, alternateDoubleEnemyRef.current)
            const baseSpeedY =
              0.32 * params.speedMultiplier * getPost100BulletSpeedMultiplier(score)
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
  }, [gameState, countdown, audioManager])

  useEffect(() => {
    if (gameState !== "playing") return

    const moveInterval = setInterval(() => {
      const { enemyMoveMultiplier } = getDifficultyParams(scoreRef.current)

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
      setCoins((prevCoins) => {
        const result: Coin[] = []

        for (const coin of prevCoins) {
          if (collectedCoinsRef.current.has(coin.id)) continue

          const newY = coin.y + coin.speed
          const newRotation = coin.rotation + 2

          if (newY > 100) continue

          if (newY > 80 && newY < 98 && Math.abs(coin.x - playerXRef.current) < 12) {
            collectedCoinsRef.current.add(coin.id)
            audioManagerLoopRef.current.playCollect()
            // Add coin collect visual effect
            setCoinCollectEffects((prev) => [...prev.slice(-5), { id: Date.now() + Math.random(), x: coin.x, y: newY }])
            setTimeout(() => {
              setCoinCollectEffects((prev) => prev.slice(1))
            }, 500)
            // Trigger player squash/stretch animation
            setIsPlayerCollecting(true)
            setTimeout(() => setIsPlayerCollecting(false), 250)
            setScore((prev) => {
              const newScore = prev + 1
              const newTier = getDifficultyTier(newScore)
              if (newTier > lastDifficultyTierRef.current) {
                lastDifficultyTierRef.current = newTier
                setDifficultyPulseKey((k) => k + 1)
                audioManagerLoopRef.current.playDifficultyUp()
              }
              audioManagerLoopRef.current.updateMusicIntensity(newScore)
              return newScore
            })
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
          if (newY > 78 && newY < 98 && Math.abs(heart.x - playerXRef.current) < 12) {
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
          if (newY > 78 && newY < 98 && Math.abs(shield.x - playerXRef.current) < 14) {
            collectedShieldsRef.current.add(shield.id)
            audioManagerLoopRef.current.playShield()
            // Activate shield for 10 seconds
            setIsShieldActive(true)
            setShieldTimeLeft(10)
            shieldActiveRef.current = true
            continue
          }

          result.push({ ...shield, y: newY })
        }

        return result
      })

      setProjectiles((prevProjectiles) => {
        const result: Projectile[] = []

        for (const proj of prevProjectiles) {
          if (proj.hasHit) continue

          let newX = proj.x + proj.speedX
          const newY = proj.y + proj.speedY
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
            continue
          }

          // Check if shield is active - if so, block projectile but don't damage player
          if (newY > 82 && newY < 98 && Math.abs(newX - playerXRef.current) < 10 && shieldActiveRef.current) {
            // Projectile blocked by shield - just remove it
            releaseEnemyShot(proj.enemyId as 1 | 2)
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
            continue
          }

          result.push({ ...proj, x: newX, y: newY, speedX: newSpeedX })
        }

        return result
      })
    }, 16)

    return () => clearInterval(gameLoop)
  }, [gameState, handleGameOver, releaseEnemyShot])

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
        @keyframes playerCollectBounce {
          0% { transform: scaleX(var(--face)) scaleY(1); }
          30% { transform: scaleX(var(--face)) scaleX(1.15) scaleY(0.85); }
          60% { transform: scaleX(var(--face)) scaleX(0.95) scaleY(1.1); }
          100% { transform: scaleX(var(--face)) scaleY(1); }
        }
        @keyframes collectGlow {
          0% { opacity: 0; transform: scale(0.5); }
          50% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.3); }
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
          onSelectCharacter={setSelectedCharacter}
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
          leaderboardLoading={leaderboardLoading}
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
            isPlayerCollecting={isPlayerCollecting}
            isShieldActive={isShieldActive}
            shieldTimeLeft={shieldTimeLeft}
            gameTime={gameTime}
            birds={birds}
            isThunderActive={isThunderActive}
            particles={particles}
            screenShake={screenShake}
            coinCollectEffects={coinCollectEffects}
            onDragMove={handleDragMove}
            onPause={() => setGameState("paused")}
            onResume={() => setGameState("playing")}
            onToggleSound={toggleSound}
            showRules={showRules}
            onToggleRules={toggleRules}
            difficultyPulseKey={difficultyPulseKey}
            audioManager={audioManager}
          />
          
          {countdown !== null && (
            <PiAdventuresCountdown
              value={countdown}
              heroImage={
                (characters.find((c) => c.id === selectedCharacter) || characters[0]).image
              }
            />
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
          leaderboardLoading={leaderboardLoading}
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
