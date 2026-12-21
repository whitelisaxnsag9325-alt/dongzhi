import * as THREE from 'three'

const FONT_STACK = '"CalligraphySC", "STXingkai", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif'
const SUB_FONT_STACK = '"CalligraphySC", "Kaiti SC", "STKaiti", "Songti SC", "PingFang SC", serif'

export const DEFAULT_BLESSING = {
  open: '冬至快乐',
  openSub: 'Winter Solstice',
  main: '冬至安康',
  sub: '长夜有灯，岁寒有你',
  from: ''
}

export function readBlessingFromUrl() {
  const params = new URLSearchParams(window.location.search)
  const clean = (key, fallback, maxLen) => {
    const raw = params.get(key)
    if (!raw || !raw.trim()) return fallback
    return raw.trim().slice(0, maxLen)
  }
  return {
    open: clean('open', DEFAULT_BLESSING.open, 12),
    openSub: clean('openSub', DEFAULT_BLESSING.openSub, 24),
    main: clean('main', DEFAULT_BLESSING.main, 14),
    sub: clean('sub', DEFAULT_BLESSING.sub, 28),
    from: clean('from', DEFAULT_BLESSING.from, 16)
  }
}

export function buildShareUrl(blessing) {
  const url = new URL(window.location.href)
  url.search = ''
  if (blessing.main && blessing.main !== DEFAULT_BLESSING.main) {
    url.searchParams.set('main', blessing.main)
  }
  if (blessing.sub && blessing.sub !== DEFAULT_BLESSING.sub) {
    url.searchParams.set('sub', blessing.sub)
  }
  if (blessing.from && blessing.from.trim()) {
    url.searchParams.set('from', blessing.from.trim())
  }
  if (blessing.open && blessing.open !== DEFAULT_BLESSING.open) {
    url.searchParams.set('open', blessing.open)
  }
  // If user didn't change anything, still include explicit default params so the custom link is obvious
  if (!url.searchParams.toString()) {
    url.searchParams.set('main', blessing.main || DEFAULT_BLESSING.main)
    url.searchParams.set('sub', blessing.sub || DEFAULT_BLESSING.sub)
  }
  return url.toString()
}

function drawFourPointStar(ctx, cx, cy, r, color, alpha = 0.9) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = r * 1.4
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.24
    const ang = (i * Math.PI) / 4
    const x = cx + Math.cos(ang) * rad
    const y = cy + Math.sin(ang) * rad
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawChalkUnderline(ctx, x1, y, x2, color) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 4.5
  ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(255, 220, 145, 0.7)'
  ctx.shadowBlur = 12
  ctx.beginPath()
  const midX = (x1 + x2) * 0.5
  ctx.moveTo(x1, y)
  ctx.quadraticCurveTo(midX, y - 9, x2, y + 2)
  ctx.stroke()
  ctx.restore()
}

/**
 * Draw the left-side opening angled hand-lettered text ("冬至快乐 / Winter Solstice").
 * Mimics the pastel-chalk painterly blue-silver & warm-cream lettering from Mental Canvas.
 */
export function renderOpeningTextCanvas(canvas, blessing) {
  const w = 1024
  const h = 576
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  const title = blessing.open || DEFAULT_BLESSING.open
  const eng = blessing.openSub || DEFAULT_BLESSING.openSub

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Fit font size dynamically for longer custom text (no rectangular background glow box!)
  const mainSize = title.length <= 4 ? 176 : title.length <= 6 ? 142 : 112
  ctx.font = `400 ${mainSize}px ${FONT_STACK}`

  // Soft deep indigo shadow for crisp legibility on snowy night sky
  ctx.save()
  ctx.shadowColor = 'rgba(8, 20, 56, 0.75)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8
  ctx.fillStyle = 'rgba(12, 24, 64, 0.55)'
  ctx.fillText(title, w * 0.5, h * 0.44 + 4)
  ctx.restore()

  // Main luminous icy-cream gradient fill with warm chalk glow
  ctx.save()
  const grad = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.62)
  grad.addColorStop(0, '#fffdf5')
  grad.addColorStop(0.52, '#ffe9b8')
  grad.addColorStop(1, '#c9e4ff')
  ctx.fillStyle = grad
  ctx.shadowColor = 'rgba(255, 224, 152, 0.85)'
  ctx.shadowBlur = 28
  ctx.fillText(title, w * 0.5, h * 0.44)
  ctx.restore()

  // Delicate subtitle script
  ctx.save()
  ctx.font = `italic 400 50px Georgia, "Times New Roman", serif`
  ctx.fillStyle = 'rgba(225, 240, 255, 0.90)'
  ctx.shadowColor = 'rgba(130, 195, 255, 0.75)'
  ctx.shadowBlur = 16
  ctx.fillText(eng, w * 0.5, h * 0.70)
  ctx.restore()

  // Tiny hand-drawn sparkles around text
  drawFourPointStar(ctx, w * 0.16, h * 0.30, 16, '#ffe59e', 0.92)
  drawFourPointStar(ctx, w * 0.85, h * 0.26, 13, '#bfe2ff', 0.88)
  drawFourPointStar(ctx, w * 0.81, h * 0.68, 10, '#ffd485', 0.82)
}

/**
 * Draw the grand panoramic sky blessing ("冬至安康 / 长夜有灯，岁寒有你 / — 署名").
 * Appears magically in the upper-left sky during Camera 4's wide pullback!
 */
export function renderFinaleTextCanvas(canvas, blessing) {
  const w = 1536
  const h = 720
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  const main = blessing.main || DEFAULT_BLESSING.main
  const sub = blessing.sub || DEFAULT_BLESSING.sub
  const from = (blessing.from || '').trim()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Dynamic font sizing for main title (clean transparent canvas, zero rectangular halo seam)
  const mainSize = main.length <= 4 ? 220 : main.length <= 7 ? 172 : main.length <= 10 ? 136 : 110
  ctx.font = `400 ${mainSize}px ${FONT_STACK}`

  // Subtle dark depth stroke so bright sky mist never washes it out
  ctx.save()
  ctx.lineWidth = 10
  ctx.strokeStyle = 'rgba(12, 24, 62, 0.55)'
  ctx.lineJoin = 'round'
  ctx.strokeText(main, w * 0.5, h * 0.38)
  ctx.restore()

  // Warm golden-ivory luminous brush lettering
  ctx.save()
  const grad = ctx.createLinearGradient(0, h * 0.16, 0, h * 0.58)
  grad.addColorStop(0, '#fffef7')
  grad.addColorStop(0.48, '#ffe7a8')
  grad.addColorStop(1, '#f9be7c')
  ctx.fillStyle = grad
  ctx.shadowColor = 'rgba(255, 212, 128, 0.92)'
  ctx.shadowBlur = 34
  ctx.fillText(main, w * 0.5, h * 0.38)
  ctx.restore()

  // Gentle chalk flourish underline
  drawChalkUnderline(ctx, w * 0.30, h * 0.57, w * 0.70, 'rgba(255, 224, 155, 0.65)')

  // Poetic subtitle
  if (sub) {
    const subSize = sub.length <= 12 ? 72 : sub.length <= 18 ? 58 : 48
    ctx.save()
    ctx.font = `400 ${subSize}px ${SUB_FONT_STACK}`
    ctx.fillStyle = 'rgba(244, 248, 255, 0.95)'
    ctx.shadowColor = 'rgba(130, 192, 255, 0.85)'
    ctx.shadowBlur = 22
    ctx.fillText(sub, w * 0.5, h * 0.70)
    ctx.restore()
  }

  // Optional sender signature — centered cleanly below subtitle so it stays in open sky
  if (from) {
    ctx.save()
    ctx.font = `400 48px ${SUB_FONT_STACK}`
    ctx.fillStyle = 'rgba(255, 232, 180, 0.94)'
    ctx.shadowColor = 'rgba(10, 22, 56, 0.85)'
    ctx.shadowBlur = 14
    ctx.fillText(`—— ${from}`, w * 0.5, h * 0.86)
    ctx.restore()
  }

  // Hand-drawn winter stars & plum-red sparkle accents
  drawFourPointStar(ctx, w * 0.14, h * 0.24, 22, '#ffe8a6', 0.95)
  drawFourPointStar(ctx, w * 0.86, h * 0.28, 19, '#c2e4ff', 0.92)
  drawFourPointStar(ctx, w * 0.20, h * 0.68, 13, '#ffb3b8', 0.85)
  drawFourPointStar(ctx, w * 0.82, h * 0.66, 15, '#ffe39c', 0.88)
}

/**
 * Draw the playful floating "喵~" speech doodle above the two tuxedo kittens
 * (1:1 homage to the Mental Canvas video's cute kitten moment!).
 */
export function createMeowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 256, 160)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `400 84px ${FONT_STACK}`

  ctx.save()
  ctx.lineWidth = 7
  ctx.strokeStyle = 'rgba(18, 28, 60, 0.72)'
  ctx.lineJoin = 'round'
  ctx.strokeText('喵~', 128, 86)
  ctx.restore()

  ctx.save()
  ctx.fillStyle = '#fff9eb'
  ctx.shadowColor = 'rgba(255, 220, 145, 0.9)'
  ctx.shadowBlur = 18
  ctx.fillText('喵~', 128, 86)
  ctx.restore()

  drawFourPointStar(ctx, 204, 42, 10, '#ffd485', 0.9)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function createTextLayerPair(blessing) {
  const openCanvas = document.createElement('canvas')
  const finaleCanvas = document.createElement('canvas')
  renderOpeningTextCanvas(openCanvas, blessing)
  renderFinaleTextCanvas(finaleCanvas, blessing)

  const openTexture = new THREE.CanvasTexture(openCanvas)
  openTexture.colorSpace = THREE.SRGBColorSpace
  openTexture.anisotropy = 4
  openTexture.needsUpdate = true

  const finaleTexture = new THREE.CanvasTexture(finaleCanvas)
  finaleTexture.colorSpace = THREE.SRGBColorSpace
  finaleTexture.anisotropy = 4
  finaleTexture.needsUpdate = true

  return {
    openTexture,
    finaleTexture,
    update(nextBlessing) {
      renderOpeningTextCanvas(openCanvas, nextBlessing)
      renderFinaleTextCanvas(finaleCanvas, nextBlessing)
      openTexture.needsUpdate = true
      finaleTexture.needsUpdate = true
    }
  }
}
