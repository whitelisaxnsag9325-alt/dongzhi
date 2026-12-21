import { fetchAudioArrayBuffer } from './cdn.js'

/**
 * Hybrid WebAudio SFX engine for Winter Solstice 2.5D:
 * - Authentic real kitten "meow~" sample (meow_real.mp3, ~30KB, multi-CDN preloaded & decoded into RAM)
 *   for zero-latency synchronized playback with the "喵~" bubble & kitten hop!
 * - Realistic velocity-sensitive fingertip-on-frosted-glass rustling friction SFX ("沙沙声")
 * - Crystalline frost glass chime, soft airy whoosh & warm tangyuan sparkle
 */

let ctx = null
let noiseBuf = null
let sfxEnabled = true

// Real cat meow AudioBuffer (decoded lazily once AudioContext is warmed)
let meowRawBuf = null
let meowAudioBuf = null
let meowFetching = false

// Persistent subtle wipe-friction audio graph
let wipeNodes = null
let wipeIdleTimer = null

export function setSfxEnabled(on) {
  sfxEnabled = Boolean(on)
  if (!sfxEnabled) {
    stopWipeSound(true)
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {})
  } else if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
}

function tryDecodeMeow() {
  if (!ctx || !meowRawBuf || meowAudioBuf) return
  try {
    // Clone ArrayBuffer so decodeAudioData never detaches our cached copy if retried
    const copy = meowRawBuf.slice(0)
    const p = ctx.decodeAudioData(
      copy,
      (decoded) => {
        meowAudioBuf = decoded
      },
      () => {}
    )
    if (p && typeof p.then === 'function') {
      p.then((decoded) => {
        meowAudioBuf = decoded
      }).catch(() => {})
    }
  } catch {}
}

/**
 * Prefetch the tiny ~30KB real cat meow MP3 in the background (zero boot block).
 */
export function preloadRealMeow() {
  if (meowFetching || meowRawBuf || meowAudioBuf) return
  meowFetching = true
  fetchAudioArrayBuffer('./assets/meow_real.mp3')
    .then((buf) => {
      meowRawBuf = buf
      tryDecodeMeow()
    })
    .catch(() => {})
}

export function warmSfx() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  try {
    if (!ctx) {
      ctx = new AC()
      const len = Math.ceil(ctx.sampleRate * 2.2)
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      let b0 = 0, b1 = 0, b2 = 0
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.997 * b0 + white * 0.029
        b1 = 0.985 * b1 + white * 0.032
        b2 = 0.950 * b2 + white * 0.048
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.42) * 0.72))
      }
    }
    if (sfxEnabled && ctx.state !== 'running') ctx.resume().catch(() => {})
    tryDecodeMeow()
  } catch {}
}

function ensureWipeGraph() {
  if (!ctx || !noiseBuf || wipeNodes) return
  try {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf
    src.loop = true

    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 820

    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2350
    bp.Q.value = 1.45

    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 5400

    const gain = ctx.createGain()
    gain.gain.value = 0.0001

    src.connect(hp)
    hp.connect(bp)
    bp.connect(lp)
    lp.connect(gain)
    gain.connect(ctx.destination)
    src.start()

    wipeNodes = { src, bp, lp, gain }
  } catch {}
}

export function updateWipeSound(speedNorm = 0.35) {
  if (!sfxEnabled) return
  warmSfx()
  if (!ctx || ctx.state !== 'running') return
  ensureWipeGraph()
  if (!wipeNodes) return

  const s = Math.max(0, Math.min(1, speedNorm))
  const now = ctx.currentTime
  const targetGain = s > 0.02 ? 0.009 + Math.pow(s, 0.85) * 0.046 : 0.0001
  const targetFreq = 1650 + s * 2250
  const targetLp = 3800 + s * 2800

  wipeNodes.gain.gain.setTargetAtTime(targetGain, now, 0.028)
  wipeNodes.bp.frequency.setTargetAtTime(targetFreq, now, 0.035)
  wipeNodes.lp.frequency.setTargetAtTime(targetLp, now, 0.04)

  clearTimeout(wipeIdleTimer)
  wipeIdleTimer = setTimeout(() => stopWipeSound(false), 110)
}

export function stopWipeSound(immediate = false) {
  clearTimeout(wipeIdleTimer)
  if (!wipeNodes || !ctx) return
  const now = ctx.currentTime
  try {
    wipeNodes.gain.gain.setTargetAtTime(0.0001, now, immediate ? 0.01 : 0.045)
  } catch {}
}

function envGain(node, t0, peak, attack, dur) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  node.connect(g)
  g.connect(ctx.destination)
}

function bellNote(t0, hz, level = 0.055, decay = 0.9) {
  for (const [mul, amp, d] of [
    [1, 1, decay],
    [2.756, 0.25, decay * 0.48],
    [5.404, 0.08, decay * 0.25]
  ]) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(hz * mul, t0)
    envGain(osc, t0, level * amp, 0.004, d)
    osc.start(t0)
    osc.stop(t0 + d + 0.04)
  }
}

export function playWhoosh(rising = true) {
  if (!sfxEnabled) return
  warmSfx()
  if (!ctx || !noiseBuf) return
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.1
  filter.frequency.setValueAtTime(rising ? 360 : 2100, t)
  filter.frequency.exponentialRampToValueAtTime(rising ? 2400 : 420, t + 0.65)
  src.connect(filter)
  envGain(filter, t, 0.042, 0.14, 0.68)
  src.start(t, 0, 0.72)
}

export function playGlassChime(grand = false) {
  if (!sfxEnabled) return
  warmSfx()
  if (!ctx) return
  const t = ctx.currentTime
  const notes = grand
    ? [783.99, 987.77, 1174.66, 1479.98, 1567.98, 1975.53, 2349.32]
    : [1174.66, 1479.98, 1567.98, 1975.53]
  notes.forEach((hz, i) => {
    bellNote(t + i * (grand ? 0.068 : 0.055), hz, (grand ? 0.048 : 0.036) * (1 - i * 0.06), grand ? 1.15 : 0.72)
  })
}

/**
 * Play authentic real kitten meow! Falls back to gentle synthesized meow only if buffer not yet decoded.
 * @param {number} pitchOffset Slight playback-rate offset (-1..1) so consecutive taps sound lively like twin kittens!
 */
export function playMeow(pitchOffset = 0) {
  if (!sfxEnabled) return
  warmSfx()
  if (!ctx) return
  const t = ctx.currentTime

  if (meowAudioBuf) {
    try {
      const src = ctx.createBufferSource()
      src.buffer = meowAudioBuf
      // Gentle ±5% natural voice variation between the two cozy kittens
      src.playbackRate.value = Math.max(0.92, Math.min(1.10, 1.0 + pitchOffset * 0.055))
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, t)
      g.gain.linearRampToValueAtTime(0.68, t + 0.025)
      src.connect(g)
      g.connect(ctx.destination)
      src.start(t)
      return
    } catch {}
  }

  // Fallback gentle synth meow (only if real audio sample is still downloading on ultra-slow network)
  const base = 660 + pitchOffset * 90
  const dur = 0.30
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(base * 0.86, t)
  osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + dur * 0.42)
  osc.frequency.exponentialRampToValueAtTime(base * 0.94, t + dur)
  filter.type = 'bandpass'
  filter.Q.value = 2.6
  filter.frequency.setValueAtTime(base * 1.55, t)
  filter.frequency.exponentialRampToValueAtTime(base * 2.15, t + dur * 0.44)
  filter.frequency.exponentialRampToValueAtTime(base * 1.25, t + dur)
  osc.connect(filter)
  envGain(filter, t, 0.065, 0.024, dur)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

export function playWarmSparkle() {
  if (!sfxEnabled) return
  warmSfx()
  if (!ctx) return
  const t = ctx.currentTime
  ;[1046.5, 1318.51, 1567.98, 2093.0].forEach((hz, i) => {
    bellNote(t + i * 0.05, hz, 0.04, 0.7)
  })
}
