/**
 * Zero-download procedural WebAudio SFX engine for Winter Solstice 2.5D:
 * - Crystalline frost glass chime when blessing calligraphy sweeps across glass
 * - Soft airy whoosh on kinetic camera pass-throughs
 * - Adorable synthesized kitten "meow~" + bell when camera greets cats or user taps them
 * - Warm sparkling arpeggio when tapping the tangyuan bowl or finale reveal
 */

let ctx = null
let noiseBuf = null
let sfxEnabled = true

export function setSfxEnabled(on) {
  sfxEnabled = Boolean(on)
  if (!sfxEnabled && ctx && ctx.state === 'running') {
    ctx.suspend().catch(() => {})
  } else if (sfxEnabled && ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
}

export function warmSfx() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  try {
    if (!ctx) {
      ctx = new AC()
      noiseBuf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.9), ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (sfxEnabled && ctx.state !== 'running') ctx.resume().catch(() => {})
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

export function playMeow(pitchJitter = 0) {
  if (!sfxEnabled) return
  warmSfx()
  if (!ctx) return
  const t = ctx.currentTime
  const base = 660 + pitchJitter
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

  // Tiny crisp collar bell twinkle
  bellNote(t + 0.03, 1567.98, 0.028, 0.45)
  bellNote(t + 0.09, 2093.0, 0.025, 0.55)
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
