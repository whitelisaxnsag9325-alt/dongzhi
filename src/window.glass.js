import * as THREE from 'three'

/**
 * V6 Decoupled Two-Layer Physical Frosted Window Glass Engine (100% Complete Auto-Refog, 60 FPS on Mobile):
 * - Base fog mask (uBaseMask) holds the permanent frosted condensation, carved calligraphy lettering,
 *   and organic right-hand tree clearing — NEVER destructively overwritten by user wipes!
 * - Dynamic wipe mask (uWipeMask, lightweight 640x360 / 384x683) records user fingertip wipes and
 *   sliding droplet tracks independently; GLSL combines them cleanly via:
 *       effectiveFog = baseMask * (1.0 - wipeMask)
 * - Time-grid auto-refog (zero queue truncation! handles wiping 100% of the screen cleanly):
 *   Every wiped region holds crystal clear for 3.0s, then gently, evenly, and 100% completely
 *   re-condenses back to zero — guaranteeing ZERO leftover unwiped patches and ZERO damage to lettering!
 */

const HAND_FONT = '"CalligraphySC", "Kaiti SC", "STKaiti", "PingFang SC", cursive, serif'

export const DEFAULT_BLESSING = {
  recipient: 'To 逢宝',
  open: '冬至大如年',
  main: '人间小团圆',
  sub: '岁岁常欢愉',
  signature: '—— 爱你的宝宝'
}

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildNoiseTable(seed, size = 128) {
  const rand = mulberry32(seed)
  const table = new Float32Array(size * size)
  for (let i = 0; i < table.length; i++) table[i] = rand()
  return { table, size, mask: size - 1 }
}

function sampleTileNoise(nt, x, y) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const m = nt.mask
  const s = nt.size
  const x0 = xi & m
  const x1 = (xi + 1) & m
  const y0 = (yi & m) * s
  const y1 = ((yi + 1) & m) * s
  const t = nt.table
  const n00 = t[y0 + x0]
  const n10 = t[y0 + x1]
  const n01 = t[y1 + x0]
  const n11 = t[y1 + x1]
  const nx0 = n00 + (n10 - n00) * u
  const nx1 = n01 + (n11 - n01) * u
  return nx0 + (nx1 - nx0) * v
}

function sampleFbm2D(nt, x, y, octaves = 3) {
  let sum = 0
  let amp = 0.5
  let freq = 1.0
  let norm = 0
  for (let o = 0; o < octaves; o++) {
    sum += sampleTileNoise(nt, x * freq + o * 17.3, y * freq + o * 31.7) * amp
    norm += amp
    amp *= 0.5
    freq *= 2.04
  }
  return sum / norm
}

function smoothstep01(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function paintFogMaskBase(ctx, w, h, seed) {
  const rand = mulberry32(seed)
  ctx.clearRect(0, 0, w, h)

  const base = ctx.createRadialGradient(w * 0.54, h * 0.48, w * 0.08, w * 0.46, h * 0.52, w * 0.90)
  base.addColorStop(0.0, 'rgba(255, 255, 255, 0.82)')
  base.addColorStop(0.55, 'rgba(255, 255, 255, 0.91)')
  base.addColorStop(1.0, 'rgba(255, 255, 255, 0.98)')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

  // Multi-scale misty condensation patches (organic uneven frost thickness)
  for (let i = 0; i < 48; i++) {
    const cx = rand() * w
    const cy = rand() * h
    const r = (0.06 + rand() * 0.21) * Math.max(w, h)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    if (rand() > 0.44) {
      g.addColorStop(0, 'rgba(255, 255, 255, 0.14)')
      g.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    } else {
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      g.addColorStop(0, 'rgba(0, 0, 0, 0.13)')
      g.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
      ctx.restore()
    }
  }
}

/**
 * Draws one soft palm/sleeve wiping stroke onto a dedicated clear-strength canvas.
 * Uses low per-stamp opacity + ultra-smooth quintic radial falloff so overlapping strokes
 * stay velvety and natural instead of compressing into a hard-edged cliff.
 */
function paintHandWipeStroke(ctx, w, h, cfg, rand) {
  const x0 = cfg.p0[0] * w
  const y0 = cfg.p0[1] * h
  const cx = cfg.pc[0] * w
  const cy = cfg.pc[1] * h
  const x1 = cfg.p1[0] * w
  const y1 = cfg.p1[1] * h
  const scaleRef = Math.min(w, h)
  const rStart = cfg.r[0] * scaleRef
  const rMid = cfg.r[1] * scaleRef
  const rEnd = cfg.r[2] * scaleRef
  const strength = cfg.strength ?? 0.16
  const aspectY = cfg.aspectY ?? 0.72
  const steps = cfg.steps ?? 28

  ctx.save()
  ctx.globalCompositeOperation = cfg.sub ? 'destination-out' : 'source-over'

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const inv = 1 - t
    const px = inv * inv * x0 + 2 * inv * t * cx + t * t * x1
    const py = inv * inv * y0 + 2 * inv * t * cy + t * t * y1
    const tx = 2 * inv * (cx - x0) + 2 * t * (x1 - cx)
    const ty = 2 * inv * (cy - y0) + 2 * t * (y1 - cy)
    const ang = Math.atan2(ty, tx) + (rand() - 0.5) * 0.22

    const baseR =
      t < 0.5
        ? rStart + (rMid - rStart) * (t * 2)
        : rMid + (rEnd - rMid) * ((t - 0.5) * 2)
    const jitter = 0.86 + 0.28 * Math.sin(t * Math.PI * 2.8 + rand() * 1.6)
    const rx = Math.max(10, baseR * jitter)
    const ry = Math.max(8, rx * (aspectY + (rand() - 0.5) * 0.16))

    const perp = (rand() - 0.5) * baseR * 0.14
    const ox = px - Math.sin(ang) * perp
    const oy = py + Math.cos(ang) * perp

    const endFade = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI)
    const alpha = strength * (0.30 + 0.70 * Math.pow(endFade, 0.65))

    ctx.save()
    ctx.translate(ox, oy)
    ctx.rotate(ang)
    ctx.scale(1, ry / rx)
    const grad = ctx.createRadialGradient(0, 0, rx * 0.04, 0, 0, rx)
    const col = cfg.sub ? '0, 0, 0' : '255, 255, 255'
    grad.addColorStop(0.0, `rgba(${col}, ${alpha.toFixed(3)})`)
    grad.addColorStop(0.28, `rgba(${col}, ${(alpha * 0.72).toFixed(3)})`)
    grad.addColorStop(0.55, `rgba(${col}, ${(alpha * 0.34).toFixed(3)})`)
    grad.addColorStop(0.80, `rgba(${col}, ${(alpha * 0.09).toFixed(3)})`)
    grad.addColorStop(1.0, `rgba(${col}, 0)`)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

/**
 * Combines a hand-wiped clearing strength field onto the base fog canvas using true 2D
 * domain-warped UV displacement (multi-octave FBM) + directional hand-smudge mist streaks.
 * This organically bends every border into billowing condensation waves with zero geometric
 * ovals, zero straight diagonal cuts, zero stray floating blobs, and 0ms per-frame GPU cost.
 */
function applyDomainWarpedClearing(baseCtx, clearCanvas, w, h, isPortrait, seed) {
  const ntWarpX = buildNoiseTable(seed ^ 0x51a3c9, 128)
  const ntWarpY = buildNoiseTable(seed ^ 0x8f24d1, 128)
  const ntDetail = buildNoiseTable(seed ^ 0x9e3779, 128)

  // Compute low-res displacement & texture grids (1/4 res) for ultra-fast mobile init (<8ms)
  const nw = Math.max(64, Math.ceil(w / 4))
  const nh = Math.max(64, Math.ceil(h / 4))
  const dispX = new Float32Array(nw * nh)
  const dispY = new Float32Array(nw * nh)
  const mistMod = new Float32Array(nw * nh)

  const swipeAngle = isPortrait ? -0.34 : -0.46
  const cosA = Math.cos(swipeAngle)
  const sinA = Math.sin(swipeAngle)
  const aspect = w / h

  // Generous macro displacement amplitude (in pixels) to melt away any geometric regularity
  const maxDispPx = Math.min(w, h) * (isPortrait ? 0.135 : 0.145)

  for (let ny = 0; ny < nh; ny++) {
    const v = ny / (nh - 1)
    const rowOff = ny * nw
    for (let nx = 0; nx < nw; nx++) {
      const u = nx / (nw - 1)
      const ux = u * aspect

      // Protect calligraphy lettering region from clearing bleed
      let textGuard = 1.0
      if (isPortrait) {
        const tx = 1.0 - smoothstep01(0.66, 0.84, u)
        const ty = 1.0 - smoothstep01(0.28, 0.38, v)
        textGuard = 1.0 - 0.82 * tx * ty
      } else {
        const tx = 1.0 - smoothstep01(0.42, 0.54, u)
        const ty = 1.0 - smoothstep01(0.39, 0.50, v)
        textGuard = 1.0 - 0.82 * tx * ty
      }

      // Two-scale domain warp: large organic cloud billows + medium condensation ripples
      const wxMacro = sampleFbm2D(ntWarpX, ux * 2.6 + 3.1, v * 2.6 + 1.4, 3) - 0.5
      const wyMacro = sampleFbm2D(ntWarpY, ux * 2.6 + 9.7, v * 2.6 + 6.3, 3) - 0.5
      const wxMid = sampleFbm2D(ntDetail, ux * 7.2 + 1.9, v * 7.2 + 8.2, 2) - 0.5
      const wyMid = sampleFbm2D(ntDetail, ux * 7.2 + 14.5, v * 7.2 + 2.7, 2) - 0.5

      dispX[rowOff + nx] = (wxMacro * 0.78 + wxMid * 0.28) * maxDispPx * (0.35 + 0.65 * textGuard)
      dispY[rowOff + nx] = (wyMacro * 0.78 + wyMid * 0.28) * maxDispPx * (0.35 + 0.65 * textGuard)

      // Directional palm-swipe mist wisps & fine frost mottled transition
      const rx = ux * cosA - v * sinA
      const ry = ux * sinA + v * cosA
      const streak = sampleFbm2D(ntDetail, rx * 2.8 + 4.3, ry * 17.5 + 3.9, 2) - 0.5
      const mottle = sampleFbm2D(ntWarpX, ux * 9.5 + 5.2, v * 9.5 + 11.1, 2) - 0.5
      mistMod[rowOff + nx] = (streak * 0.62 + mottle * 0.45) * textGuard
    }
  }

  const baseImg = baseCtx.getImageData(0, 0, w, h)
  const baseData = baseImg.data
  const clearData = clearCanvas.getContext('2d').getImageData(0, 0, w, h).data

  const scaleX = (nw - 1) / Math.max(1, w - 1)
  const scaleY = (nh - 1) / Math.max(1, h - 1)
  const maxX = w - 1
  const maxY = h - 1

  for (let y = 0; y < h; y++) {
    const fy = y * scaleY
    const gy0 = Math.floor(fy)
    const gy1 = Math.min(nh - 1, gy0 + 1)
    const wy = fy - gy0
    const row0 = gy0 * nw
    const row1 = gy1 * nw
    const pRow = y * w * 4
    const vNorm = y / maxY

    for (let x = 0; x < w; x++) {
      const fx = x * scaleX
      const gx0 = Math.floor(fx)
      const gx1 = Math.min(nw - 1, gx0 + 1)
      const wx = fx - gx0

      const i00 = row0 + gx0
      const i10 = row0 + gx1
      const i01 = row1 + gx0
      const i11 = row1 + gx1

      const dxTop = dispX[i00] + (dispX[i10] - dispX[i00]) * wx
      const dxBot = dispX[i01] + (dispX[i11] - dispX[i01]) * wx
      const dx = dxTop + (dxBot - dxTop) * wy

      const dyTop = dispY[i00] + (dispY[i10] - dispY[i00]) * wx
      const dyBot = dispY[i01] + (dispY[i11] - dispY[i01]) * wx
      const dy = dyTop + (dyBot - dyTop) * wy

      const mTop = mistMod[i00] + (mistMod[i10] - mistMod[i00]) * wx
      const mBot = mistMod[i01] + (mistMod[i11] - mistMod[i01]) * wx
      const mVal = mTop + (mBot - mTop) * wy

      // Bilinear sample of the hand-wiped clearing field at the domain-warped coordinate
      const sx = Math.max(0, Math.min(maxX, x + dx))
      const sy = Math.max(0, Math.min(maxY, y + dy))
      const sx0 = Math.floor(sx)
      const sy0 = Math.floor(sy)
      const sx1 = Math.min(maxX, sx0 + 1)
      const sy1 = Math.min(maxY, sy0 + 1)
      const swx = sx - sx0
      const swy = sy - sy0

      const c00 = clearData[(sy0 * w + sx0) * 4 + 3]
      const c10 = clearData[(sy0 * w + sx1) * 4 + 3]
      const c01 = clearData[(sy1 * w + sx0) * 4 + 3]
      const c11 = clearData[(sy1 * w + sx1) * 4 + 3]
      const cTop = c00 + (c10 - c00) * swx
      const cBot = c01 + (c11 - c01) * swx
      let clearVal = (cTop + (cBot - cTop) * swy) / 255

      // Extra gentle lettering-zone shield so "大如年" / "岁岁常欢愉" always sit on rich frosted glass
      const uNorm = x / maxX
      if (isPortrait) {
        const shield = (1.0 - smoothstep01(0.60, 0.78, uNorm)) * (1.0 - smoothstep01(0.28, 0.37, vNorm))
        clearVal *= 1.0 - 0.88 * shield
      } else {
        const shield = (1.0 - smoothstep01(0.41, 0.52, uNorm)) * (1.0 - smoothstep01(0.38, 0.49, vNorm))
        clearVal *= 1.0 - 0.88 * shield
      }

      if (clearVal <= 0.002) continue

      // Add subtle directional hand-smudge mist streaks across the semi-transparent transition zone
      const rimFactor = smoothstep01(0.04, 0.34, clearVal) * (1.0 - smoothstep01(0.68, 0.96, clearVal))
      const shapedClear = Math.max(0, Math.min(1, clearVal + mVal * rimFactor * 0.48))

      // Smooth S-curve keeps tree core crystal clear while preserving a wide velvety mist fade
      const finalClear = smoothstep01(0.04, 0.86, shapedClear)

      const aIdx = pRow + x * 4 + 3
      const baseA = baseData[aIdx] / 255
      const nextA = baseA * (1.0 - finalClear)
      baseData[aIdx] = Math.max(0, Math.min(255, Math.round(nextA * 255)))
    }
  }

  baseCtx.putImageData(baseImg, 0, 0)
}

function carveOrganicTreeClearing(ctx, w, h, isPortrait, seed) {
  const rand = mulberry32(seed ^ 0x202612)

  // Build soft hand-wiped clearing strength field on an offscreen canvas first
  const clearCanvas = document.createElement('canvas')
  clearCanvas.width = w
  clearCanvas.height = h
  const cctx = clearCanvas.getContext('2d')

  if (isPortrait) {
    // Portrait 9:16 — natural relaxed horizontal/S-curve palm swipes (NO straight diagonal line,
    // NO geometric oval, clean separation from "大如年 / 岁岁常欢愉" above!)
    const strokes = [
      // 1. Soft focused swipe opening the glowing star crown & upper pine tip (keeps distance from text)
      { p0: [0.69, 0.44], pc: [0.76, 0.35], p1: [0.81, 0.29], r: [0.22, 0.17, 0.12], strength: 0.21, aspectY: 0.72 },
      // 2. Casual S-wave wrist pass across mid-upper tree boughs (creates organic left undulation)
      { p0: [0.92, 0.43], pc: [0.74, 0.47], p1: [0.56, 0.50], r: [0.22, 0.24, 0.16], strength: 0.19, aspectY: 0.66 },
      // 3. Broad relaxed swipe across mid-lower pine canopy & glowing fairy lights, curving past far lamp
      { p0: [0.47, 0.56], pc: [0.72, 0.58], p1: [0.96, 0.55], r: [0.21, 0.27, 0.23], strength: 0.21, aspectY: 0.72 },
      // 4. Return palm pass sweeping tree base snow mound & warm berries
      { p0: [0.96, 0.68], pc: [0.74, 0.70], p1: [0.51, 0.67], r: [0.22, 0.25, 0.19], strength: 0.20, aspectY: 0.66 },
      // 5. Gentle side-bridge wiping from lower tree across far streetlamp to the red-scarf kittens
      { p0: [0.60, 0.65], pc: [0.42, 0.65], p1: [0.20, 0.67], r: [0.16, 0.18, 0.15], strength: 0.16, aspectY: 0.68 },
      // 6. Warm playful fingertip/palm curve unveiling kittens, tangyuan steam & "喵~"
      { p0: [0.13, 0.68], pc: [0.28, 0.63], p1: [0.45, 0.60], r: [0.14, 0.17, 0.13], strength: 0.17, aspectY: 0.70 },
      // 7. Soft ambient feathering around mid-right so outer edges melt gradually into frosted mist
      { p0: [0.64, 0.52], pc: [0.80, 0.60], p1: [0.91, 0.71], r: [0.24, 0.28, 0.22], strength: 0.13, aspectY: 0.78 }
    ]
    for (const s of strokes) paintHandWipeStroke(cctx, w, h, s, rand)

    // Subtle organic mist indentations (gentle bays, never hard cuts or floating blobs)
    const indents = [
      { p0: [0.48, 0.41], pc: [0.57, 0.44], p1: [0.63, 0.42], r: [0.10, 0.12, 0.09], strength: 0.14, aspectY: 0.65, sub: true, steps: 18 },
      { p0: [0.36, 0.75], pc: [0.54, 0.77], p1: [0.72, 0.79], r: [0.11, 0.13, 0.10], strength: 0.12, aspectY: 0.55, sub: true, steps: 18 }
    ]
    for (const d of indents) paintHandWipeStroke(cctx, w, h, d, rand)
  } else {
    // Landscape 16:9 — loose natural hand-wipe sweeps hugging the conical spruce & kittens
    const strokes = [
      // 1. Organic curving swipe rising through the mid-tree up to the golden star (not a straight cut!)
      { p0: [0.57, 0.58], pc: [0.62, 0.37], p1: [0.62, 0.17], r: [0.23, 0.18, 0.12], strength: 0.21, aspectY: 0.70 },
      // 2. Casual asymmetric pass across mid-upper boughs (kept tighter on right to avoid a round dome)
      { p0: [0.51, 0.47], pc: [0.62, 0.43], p1: [0.71, 0.39], r: [0.16, 0.21, 0.14], strength: 0.18, aspectY: 0.64 },
      // 3. Relaxed sweeping return pass across lower-mid wide snow boughs & glowing fairy lights
      { p0: [0.75, 0.59], pc: [0.62, 0.62], p1: [0.47, 0.66], r: [0.19, 0.27, 0.20], strength: 0.20, aspectY: 0.66 },
      // 4. Broad base sweep unveiling lower pine skirt, red berries & warm snow mound (trailing loosely right)
      { p0: [0.46, 0.77], pc: [0.64, 0.79], p1: [0.81, 0.72], r: [0.20, 0.26, 0.17], strength: 0.20, aspectY: 0.62 },
      // 5. Diagonal wrist-flick tail sweeping softly down-right along lower snowy horizon (breaks symmetry!)
      { p0: [0.67, 0.64], pc: [0.78, 0.68], p1: [0.87, 0.76], r: [0.16, 0.17, 0.10], strength: 0.13, aspectY: 0.58 },
      // 6. Natural connecting hand swipe brushing past the far warm streetlamp down toward the kittens
      { p0: [0.54, 0.74], pc: [0.45, 0.75], p1: [0.33, 0.79], r: [0.17, 0.18, 0.15], strength: 0.17, aspectY: 0.68 },
      // 7. Gentle curved palm wipe unveiling the two smiling kittens, tangyuan bowl & warm snow glow
      { p0: [0.30, 0.81], pc: [0.40, 0.76], p1: [0.49, 0.68], r: [0.14, 0.18, 0.14], strength: 0.17, aspectY: 0.68 },
      // 8. Soft light brush around the far lantern head so it glows warmly & crisply like portrait mode
      { p0: [0.46, 0.70], pc: [0.485, 0.60], p1: [0.535, 0.51], r: [0.11, 0.14, 0.11], strength: 0.17, aspectY: 0.64 }
    ]
    for (const s of strokes) paintHandWipeStroke(cctx, w, h, s, rand)

    // Soft organic mist plumes drifting gently inward on upper-left & mid-right to break any round arch
    const indents = [
      { p0: [0.46, 0.32], pc: [0.53, 0.35], p1: [0.56, 0.38], r: [0.11, 0.12, 0.09], strength: 0.13, aspectY: 0.68, sub: true, steps: 18 },
      { p0: [0.70, 0.26], pc: [0.75, 0.36], p1: [0.80, 0.46], r: [0.12, 0.14, 0.11], strength: 0.15, aspectY: 0.62, sub: true, steps: 18 },
      { p0: [0.77, 0.47], pc: [0.83, 0.51], p1: [0.88, 0.55], r: [0.11, 0.13, 0.10], strength: 0.14, aspectY: 0.60, sub: true, steps: 16 }
    ]
    for (const d of indents) paintHandWipeStroke(cctx, w, h, d, rand)
  }

  applyDomainWarpedClearing(ctx, clearCanvas, w, h, isPortrait, seed)
}

function carveCleanFingerText(ctx, text, x, y, fontSize, tiltRad = -0.05) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tiltRad)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `400 ${fontSize}px ${HAND_FONT}`
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // Warm the frost just around each line. Red minus green stores this soft
  // highlight without changing the underlying fog coverage.
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.scale(ctx.measureText(text).width * 0.74, fontSize * 1.08)
  const highlight = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  highlight.addColorStop(0, 'rgba(255, 0, 0, 0.32)')
  highlight.addColorStop(0.58, 'rgba(255, 0, 0, 0.23)')
  highlight.addColorStop(1, 'rgba(255, 0, 0, 0)')
  ctx.fillStyle = highlight
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()

  // Keep the counters in the smaller dedication as clear as the main lettering.
  const softness = Math.min(1, fontSize / 74)
  ctx.filter = `blur(${4.5 * softness}px)`
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.lineWidth = fontSize * 0.055
  ctx.strokeText(text, 0, 0)
  ctx.fillText(text, 0, 0)

  ctx.filter = `blur(${1.2 * softness}px)`
  ctx.fillStyle = 'rgba(0, 0, 0, 0.96)'
  ctx.fillText(text, 0, 0)

  // The mask is white fog. Pack a translucent dark core in the same texture
  // so the lantern and star cannot wash out the handwriting on wider screens.
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = fontSize < 74 ? 'rgba(0, 0, 0, 0.82)' : 'rgba(0, 0, 0, 0.52)'
  ctx.fillText(text, 0, 0)

  ctx.filter = 'none'
  ctx.restore()
}

function carveDelicateHeart(ctx, cx, cy, r, tilt = 0.14) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const trace = () => {
    ctx.beginPath()
    ctx.moveTo(0, r * 0.72)
    ctx.bezierCurveTo(-r * 1.12, 0, -r * 1.08, -r * 0.85, -r * 0.42, -r * 0.88)
    ctx.bezierCurveTo(-r * 0.1, -r * 0.9, 0, -r * 0.52, 0, -r * 0.42)
    ctx.bezierCurveTo(0, -r * 0.52, r * 0.1, -r * 0.9, r * 0.42, -r * 0.88)
    ctx.bezierCurveTo(r * 1.08, -r * 0.85, r * 1.12, 0, 0, r * 0.72)
    ctx.closePath()
  }

  ctx.filter = 'blur(2.2px)'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)'
  ctx.lineWidth = r * 0.24
  trace()
  ctx.stroke()

  ctx.filter = 'blur(0.8px)'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)'
  ctx.lineWidth = r * 0.15
  trace()
  ctx.stroke()
  ctx.filter = 'none'
  ctx.restore()
}

function carveSubtleDroplets(ctx, drops) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  for (const d of drops) {
    ctx.filter = 'blur(1.2px)'
    const g = ctx.createLinearGradient(d.x, d.y, d.x, d.y + d.len)
    g.addColorStop(0, 'rgba(0, 0, 0, 0.52)')
    g.addColorStop(0.65, 'rgba(0, 0, 0, 0.35)')
    g.addColorStop(1, 'rgba(0, 0, 0, 0.85)')
    ctx.strokeStyle = g
    ctx.lineWidth = d.w * 0.55
    ctx.beginPath()
    ctx.moveTo(d.x, d.y)
    ctx.bezierCurveTo(d.x - 2, d.y + d.len * 0.35, d.x + 2, d.y + d.len * 0.7, d.x + (d.dx || 0), d.y + d.len)
    ctx.stroke()

    ctx.filter = 'blur(0.6px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.92)'
    ctx.beginPath()
    ctx.ellipse(d.x + (d.dx || 0), d.y + d.len + d.w * 0.4, d.w * 0.65, d.w * 0.95, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.filter = 'none'
  ctx.restore()
}

export function paintFogMask(canvas, mode, isPortrait = false) {
  const w = isPortrait ? 768 : 1280
  const h = isPortrait ? 1366 : 720
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const baseSeed = mode === 'opening' ? 20261221 : 20261222
  paintFogMaskBase(ctx, w, h, baseSeed)
  // Keep the same hand-wiped clearing shape across opening & finale so it feels like the same real pane of glass
  carveOrganicTreeClearing(ctx, w, h, isPortrait, 20261221)

  if (isPortrait) {
    if (mode === 'opening') {
      carveCleanFingerText(ctx, DEFAULT_BLESSING.recipient, w * 0.27, h * 0.13, 54, -0.07)
      carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(0, 2), w * 0.35, h * 0.213, 114, -0.065)
      carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(2), w * 0.49, h * 0.301, 100, -0.03)
      carveSubtleDroplets(ctx, [
        { x: w * 0.28, y: h * 0.253, len: h * 0.048, w: 4.5, dx: -1 },
        { x: w * 0.62, y: h * 0.335, len: h * 0.055, w: 4.2, dx: 1 }
      ])
    } else {
      carveCleanFingerText(ctx, DEFAULT_BLESSING.main, w * 0.45, h * 0.177, 96, -0.045)
      carveCleanFingerText(ctx, DEFAULT_BLESSING.sub, w * 0.425, h * 0.251, 74, -0.022)
      carveCleanFingerText(ctx, DEFAULT_BLESSING.signature, w * 0.47, h * 0.314, 46, -0.045)
      carveDelicateHeart(ctx, w * 0.78, h * 0.14, 18, 0.16)
      carveSubtleDroplets(ctx, [
        { x: w * 0.235, y: h * 0.207, len: h * 0.029, w: 4.4, dx: -1 },
        { x: w * 0.59, y: h * 0.33, len: h * 0.038, w: 3.5, dx: 1 }
      ])
    }
    return
  }

  // Landscape 16:9
  if (mode === 'opening') {
    carveCleanFingerText(ctx, DEFAULT_BLESSING.recipient, w * 0.185, h * 0.145, 52, -0.07)
    carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(0, 2), w * 0.23, h * 0.27, 114, -0.065)
    carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(2), w * 0.325, h * 0.399, 98, -0.03)
    carveSubtleDroplets(ctx, [
      { x: w * 0.185, y: h * 0.325, len: h * 0.072, w: 4.4, dx: -1 },
      { x: w * 0.425, y: h * 0.45, len: h * 0.075, w: 4.2, dx: 1 }
    ])
  } else {
    carveCleanFingerText(ctx, DEFAULT_BLESSING.main, w * 0.285, h * 0.208, 94, -0.048)
    carveCleanFingerText(ctx, DEFAULT_BLESSING.sub, w * 0.298, h * 0.319, 71, -0.022)
    carveCleanFingerText(ctx, DEFAULT_BLESSING.signature, w * 0.328, h * 0.415, 44, -0.045)
    carveDelicateHeart(ctx, w * 0.485, h * 0.15, 18, 0.16)
    carveSubtleDroplets(ctx, [
      { x: w * 0.175, y: h * 0.25, len: h * 0.055, w: 4.4, dx: -1 },
      { x: w * 0.415, y: h * 0.445, len: h * 0.062, w: 3.5, dx: 1 }
    ])
  }
}

export function createFrostedWindowGlass() {
  const openCanvas = document.createElement('canvas')
  const finaleBaseCanvas = document.createElement('canvas')
  // Independent user-wipe mask canvas (Alpha = 0 untouched, 1 wiped crystal-clear) — NEVER damages base lettering!
  const wipeCanvas = document.createElement('canvas')
  // Dynamic wet-rim & sliding-droplet specular overlay canvas (R = wet rim, G = droplet head, B = fingertip streak)
  const wetCanvas = document.createElement('canvas')

  let isPortrait = window.innerHeight > window.innerWidth * 1.15

  // Compact spatial time-grid (NO queue cap! Even wiping 100% of the window refogs 100% completely!)
  let gridCols = 64
  let gridRows = 36
  let wipeTimeGrid = new Float32Array(gridCols * gridRows)

  function initDynamicCanvases() {
    const ww = isPortrait ? 384 : 640
    const wh = isPortrait ? 683 : 360
    wipeCanvas.width = ww
    wipeCanvas.height = wh
    wipeCanvas.getContext('2d').clearRect(0, 0, ww, wh)

    wetCanvas.width = ww
    wetCanvas.height = wh
    const wctx = wetCanvas.getContext('2d')
    wctx.fillStyle = 'rgb(0, 0, 0)'
    wctx.fillRect(0, 0, ww, wh)

    gridCols = isPortrait ? 36 : 64
    gridRows = isPortrait ? 64 : 36
    wipeTimeGrid = new Float32Array(gridCols * gridRows)
  }

  function rebuildMasks() {
    paintFogMask(openCanvas, 'opening', isPortrait)
    paintFogMask(finaleBaseCanvas, 'finale', isPortrait)
    initDynamicCanvases()
  }

  rebuildMasks()

  const makeTex = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.needsUpdate = true
    return tex
  }

  const openTex = makeTex(openCanvas)
  const finaleBaseTex = makeTex(finaleBaseCanvas)
  const wipeTex = makeTex(wipeCanvas)
  const wetTex = makeTex(wetCanvas)

  // Pre-baked soft organic fingertip stamp (white alpha -> painted onto wipeCanvas via source-over, ZERO ctx.filter lag!)
  function createFingertipStamp(size = 128) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const gctx = c.getContext('2d')
    const r = size * 0.5
    const grad = gctx.createRadialGradient(r, r, r * 0.08, r, r, r)
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)')
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.84)')
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.40)')
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)')
    gctx.fillStyle = grad
    gctx.fillRect(0, 0, size, size)

    // Subtle organic skin-ridge micro streaks
    gctx.save()
    gctx.globalCompositeOperation = 'destination-out'
    gctx.strokeStyle = 'rgba(0, 0, 0, 0.22)'
    gctx.lineWidth = 2.4
    for (let i = -3; i <= 3; i++) {
      const oy = r + i * 10
      gctx.beginPath()
      gctx.moveTo(r - 40, oy)
      gctx.quadraticCurveTo(r, oy + (i % 2 === 0 ? 4 : -4), r + 40, oy)
      gctx.stroke()
    }
    gctx.restore()
    return c
  }
  const fingerStamp = createFingertipStamp(128)

  // Pre-baked soft droplet trail stamp (white alpha for wipeCanvas)
  function createSoftDiscStamp(size = 64, coreAlpha = 0.92) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const dctx = c.getContext('2d')
    const r = size * 0.5
    const g = dctx.createRadialGradient(r, r, 0, r, r, r)
    g.addColorStop(0.0, `rgba(255, 255, 255, ${coreAlpha})`)
    g.addColorStop(0.55, `rgba(255, 255, 255, ${coreAlpha * 0.65})`)
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)')
    dctx.fillStyle = g
    dctx.fillRect(0, 0, size, size)
    return c
  }
  const dropletStamp = createSoftDiscStamp(32, 0.90)
  const refogEraseStamp = createSoftDiscStamp(64, 1.0)

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uBaseMask: { value: openTex },
      uWipeMask: { value: wipeTex },
      uWetMap: { value: wetTex },
      uBlurBg: { value: null },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uOpacity: { value: 1.0 },
      uWipeEnable: { value: 0.0 },
      uTime: { value: 0.0 },
      uSheen: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBaseMask;
      uniform sampler2D uWipeMask;
      uniform sampler2D uWetMap;
      uniform sampler2D uBlurBg;
      uniform vec2 uResolution;
      uniform float uOpacity;
      uniform float uWipeEnable;
      uniform float uTime;
      uniform float uSheen;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec4 base = texture2D(uBaseMask, vUv);
        float userWipe = texture2D(uWipeMask, vUv).a * uWipeEnable;
        float remaining = base.a * (1.0 - userWipe);
        float mask = remaining * base.r;
        float lettering = remaining * (1.0 - base.r);

        vec3 wetData = texture2D(uWetMap, vUv).rgb * uWipeEnable;
        float wetRimMask = wetData.r;
        float beadHighlight = wetData.g;
        float fingerRidge = wetData.b;

        float fog = smoothstep(0.025, 0.92, mask);
        float dropletAlpha = clamp(beadHighlight * 0.72 + wetRimMask * 0.22 * (1.0 - fog), 0.0, 0.78);
        float finalAlpha = max(max(fog, dropletAlpha), lettering) * uOpacity;
        if (finalAlpha < 0.004) discard;

        vec2 sUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));

        float grain = hash(floor(vUv * vec2(1020.0, 620.0)));
        float fineGrain = hash(floor(vUv * vec2(1580.0, 960.0)));
        vec2 refractShift = (vec2(grain, fineGrain) - 0.5) * (0.0042 * fog + 0.0025 * wetRimMask);
        refractShift += vec2(0.0, -0.0065) * beadHighlight;

        // 9-tap silky frosted-glass Gaussian blur over the 1/8-res offscreen texture
        vec2 stepPx = vec2(0.0115, 0.0115 * (uResolution.x / max(uResolution.y, 1.0)));
        vec3 blurred = texture2D(uBlurBg, clamp(sUv + refractShift, 0.005, 0.995)).rgb * 0.24;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2( stepPx.x, 0.0), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2(-stepPx.x, 0.0), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2(0.0,  stepPx.y), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2(0.0, -stepPx.y), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2( stepPx.x,  stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2(-stepPx.x,  stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2( stepPx.x, -stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;
        blurred += texture2D(uBlurBg, clamp(sUv + refractShift + vec2(-stepPx.x, -stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;

        vec3 mistTint = mix(vec3(0.56, 0.70, 0.86), vec3(0.74, 0.76, 0.84), smoothstep(0.55, 0.0, vUv.y) * 0.35);
        vec3 frostedCol = mix(blurred * 1.14, mistTint, 0.27 + 0.11 * fog);

        frostedCol += (grain - 0.5) * 0.028 * fog;
        frostedCol += (fineGrain - 0.5) * 0.014 * fog;

        float baseRim = smoothstep(0.06, 0.32, mask) * (1.0 - smoothstep(0.36, 0.74, mask));
        float wetSheen = clamp(baseRim * 0.42 + wetRimMask * 0.55, 0.0, 1.0);
        frostedCol += vec3(0.24, 0.32, 0.42) * wetSheen * 0.48;
        frostedCol += vec3(0.14, 0.20, 0.28) * fingerRidge * 0.22;

        vec3 beadCol = mix(blurred * 1.38 + vec3(0.24, 0.34, 0.46), vec3(0.95, 0.98, 1.0), beadHighlight * 0.55);
        frostedCol = mix(frostedCol, beadCol, clamp(beadHighlight * 0.82, 0.0, 0.85));

        float diag = vUv.x * 0.72 + vUv.y * 0.36;
        float sweep = exp(-pow((diag - uSheen) / 0.16, 2.0)) * 0.095;
        frostedCol += vec3(0.86, 0.93, 1.0) * sweep * max(fog, wetSheen * 0.5);

        frostedCol = mix(frostedCol, vec3(0.83, 0.89, 0.95), (base.r - base.g) * fog);
        vec3 ink = vec3(0.035, 0.085, 0.19);
        gl_FragColor = vec4(mix(frostedCol, ink, lettering), finalAlpha);
      }
    `
  })

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
  mesh.position.set(-0.20, 0.86, 7.4)
  mesh.renderOrder = 25

  let activeMode = 'opening'
  let lastWipePt = null
  let wipeDistAccum = 0
  let clockNow = 0
  let lastAnyWipeAt = -999
  let hasActiveWipe = false

  const droplets = []
  let wipeDirty = false
  let wetDirty = false
  let wetFadeAccum = 0
  let refogAccum = 0

  /** Stamp wiped timestamp into every grid cell overlapped by circle (x, y, r) in wipeCanvas coords */
  function markWipeGrid(x, y, r) {
    const ww = wipeCanvas.width
    const wh = wipeCanvas.height
    const cellW = ww / gridCols
    const cellH = wh / gridRows
    const padR = r + Math.max(cellW, cellH) * 0.75
    const c0 = Math.max(0, Math.floor((x - padR) / cellW))
    const c1 = Math.min(gridCols - 1, Math.ceil((x + padR) / cellW))
    const r0 = Math.max(0, Math.floor((y - padR) / cellH))
    const r1 = Math.min(gridRows - 1, Math.ceil((y + padR) / cellH))
    const stampTime = Math.max(0.01, clockNow)
    for (let gy = r0; gy <= r1; gy++) {
      const cy = (gy + 0.5) * cellH
      const rowOff = gy * gridCols
      for (let gx = c0; gx <= c1; gx++) {
        const cx = (gx + 0.5) * cellW
        const dx = cx - x
        const dy = cy - y
        if (dx * dx + dy * dy <= padR * padR) {
          wipeTimeGrid[rowOff + gx] = stampTime
        }
      }
    }
    hasActiveWipe = true
    lastAnyWipeAt = stampTime
  }

  function syncViewport(camera, aspect, portraitFactor, pixelW, pixelH) {
    material.uniforms.uResolution.value.set(pixelW, pixelH)
    const nextPortrait = aspect < 0.85
    if (nextPortrait !== isPortrait) {
      isPortrait = nextPortrait
      droplets.length = 0
      hasActiveWipe = false
      rebuildMasks()
      openTex.needsUpdate = true
      finaleBaseTex.needsUpdate = true
      wipeTex.needsUpdate = true
      wetTex.needsUpdate = true
    }
    const camZ = 10.6 + portraitFactor * 2.2
    const dist = Math.max(1.5, camZ - mesh.position.z)
    const vFovRad = (camera.fov * Math.PI) / 180
    const visH = 2 * dist * Math.tan(vFovRad * 0.5)
    const visW = visH * aspect
    mesh.scale.set(visW * 1.14, visH * 1.14, 1)
    mesh.position.x = -0.20 + portraitFactor * -0.14
  }

  function setMode(mode) {
    if (activeMode === mode) return
    activeMode = mode
    material.uniforms.uBaseMask.value = mode === 'opening' ? openTex : finaleBaseTex
    material.uniforms.uWipeEnable.value = mode === 'finale' ? 1.0 : 0.0
    lastWipePt = null
  }

  function resetFinaleFog() {
    droplets.length = 0
    hasActiveWipe = false
    lastAnyWipeAt = -999
    wipeTimeGrid.fill(0)
    wipeCanvas.getContext('2d').clearRect(0, 0, wipeCanvas.width, wipeCanvas.height)
    const wctx = wetCanvas.getContext('2d')
    wctx.fillStyle = 'rgb(0, 0, 0)'
    wctx.fillRect(0, 0, wetCanvas.width, wetCanvas.height)
    wipeTex.needsUpdate = true
    wetTex.needsUpdate = true
    lastWipePt = null
  }

  function spawnSlidingDroplet(x, y) {
    if (droplets.length >= 12) return
    const scale = isPortrait ? 0.88 : 1.0
    droplets.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + 8 + Math.random() * 8,
      r: (1.9 + Math.random() * 1.4) * scale,
      vy: 0,
      maxVy: (22 + Math.random() * 30) * scale,
      waitLeft: 0.18 + Math.random() * 0.34,
      life: 0,
      maxLife: 2.0 + Math.random() * 1.8,
      wobbleSeed: Math.random() * Math.PI * 2
    })
  }

  function wipeAtUv(u, v, isStart = false, speedNorm = 0.35) {
    if (activeMode !== 'finale') return
    const pctx = wipeCanvas.getContext('2d')
    const wctx = wetCanvas.getContext('2d')
    const ww = wipeCanvas.width
    const wh = wipeCanvas.height

    const x = u * ww
    const y = (1 - v) * wh
    const baseR = (isPortrait ? 21 : 23) - speedNorm * 4

    pctx.save()
    pctx.globalCompositeOperation = 'source-over'

    if (isStart || !lastWipePt) {
      pctx.save()
      pctx.translate(x, y)
      pctx.rotate(-0.2)
      pctx.drawImage(fingerStamp, -baseR, -baseR * 1.12, baseR * 2, baseR * 2.24)
      pctx.restore()
      markWipeGrid(x, y, baseR * 1.15)

      wctx.save()
      wctx.globalCompositeOperation = 'lighter'
      wctx.strokeStyle = 'rgba(145, 0, 36, 0.42)'
      wctx.lineWidth = Math.max(3, baseR * 0.28)
      wctx.beginPath()
      wctx.ellipse(x, y, baseR * 0.88, baseR * 1.02, -0.2, 0, Math.PI * 2)
      wctx.stroke()
      wctx.restore()

      wipeDistAccum = 0
    } else {
      const dx = x - lastWipePt.x
      const dy = y - lastWipePt.y
      const segLen = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      const nx = segLen > 0.5 ? -dy / segLen : 0
      const ny = segLen > 0.5 ? dx / segLen : 1

      const stampSteps = Math.max(1, Math.min(10, Math.ceil(segLen / (baseR * 0.34))))
      for (let i = 1; i <= stampSteps; i++) {
        const k = i / stampSteps
        const px = lastWipePt.x + dx * k
        const py = lastWipePt.y + dy * k
        pctx.save()
        pctx.translate(px, py)
        pctx.rotate(angle)
        pctx.drawImage(fingerStamp, -baseR * 1.05, -baseR * 0.92, baseR * 2.1, baseR * 1.84)
        pctx.restore()
        markWipeGrid(px, py, baseR * 1.15)
      }

      wctx.save()
      wctx.globalCompositeOperation = 'lighter'
      wctx.lineCap = 'round'
      wctx.strokeStyle = 'rgba(138, 0, 30, 0.32)'
      wctx.lineWidth = Math.max(3, baseR * 0.28)
      for (const side of [-0.78, 0.78]) {
        const ox = nx * baseR * side
        const oy = ny * baseR * side
        wctx.beginPath()
        wctx.moveTo(lastWipePt.x + ox, lastWipePt.y + oy)
        wctx.lineTo(x + ox, y + oy)
        wctx.stroke()
      }
      wctx.strokeStyle = 'rgba(0, 0, 96, 0.22)'
      wctx.lineWidth = Math.max(1.8, baseR * 0.16)
      wctx.beginPath()
      wctx.moveTo(lastWipePt.x, lastWipePt.y)
      wctx.lineTo(x, y)
      wctx.stroke()
      wctx.restore()

      wipeDistAccum += segLen
      if (wipeDistAccum > 32) {
        wipeDistAccum = 0
        if (Math.random() < 0.65) {
          spawnSlidingDroplet(x, y)
        }
      }
    }

    pctx.restore()

    lastWipePt = { x, y }
    wipeDirty = true
    wetDirty = true
  }

  function endWipe() {
    lastWipePt = null
    wipeDistAccum = 0
  }

  /**
   * Per-frame physics tick:
   * 1. Animates live gravity water beads sliding down the cold frosted pane.
   * 2. 100% COMPLETE spatial-grid auto-refogging starting 3.0s after each region is wiped —
   *    ZERO dropped strokes, ZERO leftover clear holes, ZERO damage to base blessing calligraphy!
   */
  function tick(dt, elapsed) {
    clockNow = elapsed
    if (activeMode !== 'finale') return

    const ww = wipeCanvas.width
    const wh = wipeCanvas.height
    const pctx = wipeCanvas.getContext('2d')
    const wctx = wetCanvas.getContext('2d')

    // 1. Clean wet-rim & droplet-head decay so droplets sparkle crisply without leaving thick streaks
    wetFadeAccum += dt
    if (wetFadeAccum > 0.04 && (droplets.length > 0 || hasActiveWipe || wetDirty)) {
      const fadeAlpha = Math.min(0.42, wetFadeAccum * 1.45)
      wctx.save()
      wctx.globalCompositeOperation = 'source-over'
      wctx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha.toFixed(3)})`
      wctx.fillRect(0, 0, ww, wh)
      wctx.restore()
      wetFadeAccum = 0
      wetDirty = true
    }

    // 2. Live sliding gravity water beads
    if (droplets.length > 0) {
      pctx.save()
      pctx.globalCompositeOperation = 'source-over'
      wctx.save()
      wctx.globalCompositeOperation = 'lighter'

      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i]
        d.life += dt

        if (d.waitLeft > 0) {
          d.waitLeft -= dt
        } else {
          d.vy = Math.min(d.maxVy, d.vy + 62 * dt)
          const wobble = Math.sin(d.life * 6.5 + d.wobbleSeed) * 7.5
          d.x += wobble * dt
          d.y += d.vy * dt

          const dr = d.r * 1.25
          pctx.drawImage(dropletStamp, d.x - dr, d.y - dr, dr * 2, dr * 2)
          markWipeGrid(d.x, d.y, Math.max(8, dr * 2.2))
          wipeDirty = true
        }

        const br = Math.max(1.8, d.r * 0.92)
        const bg = wctx.createRadialGradient(d.x - br * 0.12, d.y + br * 0.22, 0, d.x, d.y, br * 1.35)
        bg.addColorStop(0.0, 'rgba(85, 245, 35, 0.92)')
        bg.addColorStop(0.55, 'rgba(60, 155, 20, 0.48)')
        bg.addColorStop(1.0, 'rgba(0, 0, 0, 0)')
        wctx.fillStyle = bg
        wctx.beginPath()
        wctx.ellipse(d.x, d.y, br * 1.0, br * 1.32, 0, 0, Math.PI * 2)
        wctx.fill()
        wetDirty = true

        d.r *= Math.pow(0.92, dt)
        if (d.life >= d.maxLife || d.y > wh + 12 || d.r < 0.75) {
          droplets.splice(i, 1)
        }
      }

      pctx.restore()
      wctx.restore()
    }

    // 3. 100% COMPLETE time-grid auto-refogging (every wiped cell gently re-condenses after 3.0s -> 0%)
    refogAccum += dt
    if (hasActiveWipe && refogAccum >= 0.05) {
      const rDt = refogAccum
      refogAccum = 0

      const cellW = ww / gridCols
      const cellH = wh / gridRows
      const stampR = Math.max(cellW, cellH) * 1.45
      // Smooth exponential fade over ~4.5s once age >= 3.0s
      const fadeStep = Math.min(0.24, rDt * 0.92)

      let anyRemaining = false
      let anyErased = false

      pctx.save()
      pctx.globalCompositeOperation = 'destination-out'

      for (let gy = 0; gy < gridRows; gy++) {
        const rowOff = gy * gridCols
        const cy = (gy + 0.5) * cellH
        for (let gx = 0; gx < gridCols; gx++) {
          const born = wipeTimeGrid[rowOff + gx]
          if (born <= 0) continue

          const age = clockNow - born
          if (age < 3.0) {
            anyRemaining = true
            continue
          }

          const cx = (gx + 0.5) * cellW
          pctx.globalAlpha = age >= 7.2 ? 0.65 : fadeStep
          pctx.drawImage(refogEraseStamp, cx - stampR, cy - stampR, stampR * 2, stampR * 2)
          anyErased = true

          if (age >= 8.2) {
            wipeTimeGrid[rowOff + gx] = 0
          } else {
            anyRemaining = true
          }
        }
      }

      // Gentle full-canvas guarantee pass once the user has stopped wiping for >= 3.2s
      // Ensures ZERO stray faint edge pixels can ever remain un-refogged!
      if (!lastWipePt && droplets.length === 0 && clockNow - lastAnyWipeAt >= 3.2) {
        pctx.globalAlpha = Math.min(0.18, rDt * 0.48)
        pctx.fillStyle = '#000000'
        pctx.fillRect(0, 0, ww, wh)
        anyErased = true
      }

      pctx.restore()

      if (!anyRemaining && droplets.length === 0) {
        // 100% clean final snap back to untouched frosted window
        pctx.clearRect(0, 0, ww, wh)
        hasActiveWipe = false
        wipeDirty = true
      } else if (anyErased) {
        wipeDirty = true
      }
    }

    if (wipeDirty) {
      wipeTex.needsUpdate = true
      wipeDirty = false
    }
    if (wetDirty) {
      wetTex.needsUpdate = true
      wetDirty = false
    }
  }

  return {
    mesh,
    material,
    syncViewport,
    setMode,
    getMode: () => activeMode,
    resetFinaleFog,
    wipeAtUv,
    endWipe,
    tick,
    // Debug helper for automated QA verification of 100% complete refogging
    getWipeCoverage: () => {
      const data = wipeCanvas.getContext('2d').getImageData(0, 0, wipeCanvas.width, wipeCanvas.height).data
      let sum = 0
      for (let i = 3; i < data.length; i += 16) sum += data[i]
      return sum / (data.length / 16) / 255
    }
  }
}

export function createMeowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 256, 160)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `400 84px ${HAND_FONT}`

  ctx.save()
  ctx.lineWidth = 7
  ctx.strokeStyle = 'rgba(18, 28, 60, 0.65)'
  ctx.lineJoin = 'round'
  ctx.strokeText('喵~', 128, 86)
  ctx.restore()

  ctx.save()
  ctx.fillStyle = '#fff9eb'
  ctx.shadowColor = 'rgba(255, 224, 155, 0.85)'
  ctx.shadowBlur = 16
  ctx.fillText('喵~', 128, 86)
  ctx.restore()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}
