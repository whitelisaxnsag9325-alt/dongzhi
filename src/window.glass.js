import * as THREE from 'three'

/**
 * Authentic Frosted Winter Window Glass Engine (1:1 Mental Canvas Magic):
 * - Renders a real foggy, condensation-beaded winter window pane placed in 3D space right in front of the camera.
 * - The right side has broad painterly hand-wiped clear strokes revealing the glowing tree outside.
 * - The left side has finger-traced CLEAR strokes carved out of the fog (revealing the dark snowy night behind!),
 *   complete with wet glossy rim refraction, tiny doodles (tangyuan / hearts), and dripping condensation droplets!
 * - Supports live interactive finger-wiping directly on the foggy glass at the finale!
 */

const HAND_FONT = '"CalligraphySC", "Kaiti SC", "STKaiti", "PingFang SC", cursive, serif'

export const DEFAULT_BLESSING = {
  open: '冬至快乐',
  main: '岁寒有你',
  sub: '冬至安康',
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
    open: clean('open', DEFAULT_BLESSING.open, 10),
    main: clean('main', DEFAULT_BLESSING.main, 12),
    sub: clean('sub', DEFAULT_BLESSING.sub, 20),
    from: clean('from', DEFAULT_BLESSING.from, 14)
  }
}

export function buildShareUrl(blessing) {
  const url = new URL(window.location.href)
  url.search = ''
  if (blessing.open && blessing.open !== DEFAULT_BLESSING.open) url.searchParams.set('open', blessing.open)
  if (blessing.main && blessing.main !== DEFAULT_BLESSING.main) url.searchParams.set('main', blessing.main)
  if (blessing.sub && blessing.sub !== DEFAULT_BLESSING.sub) url.searchParams.set('sub', blessing.sub)
  if (blessing.from && blessing.from.trim()) url.searchParams.set('from', blessing.from.trim())
  if (!url.searchParams.toString()) {
    url.searchParams.set('main', blessing.main || DEFAULT_BLESSING.main)
    url.searchParams.set('sub', blessing.sub || DEFAULT_BLESSING.sub)
  }
  return url.toString()
}

// Seeded deterministic PRNG so window condensation droplets stay crisp and never flicker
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

function drawFogBase(ctx, w, h, seed) {
  const rand = mulberry32(seed)
  ctx.clearRect(0, 0, w, h)

  // 1. Soft icy-blue condensation fog base (thicker on the left & edges, dreamy misty skylight tone)
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0.0, 'rgba(138, 178, 224, 0.78)')
  bg.addColorStop(0.42, 'rgba(122, 164, 214, 0.70)')
  bg.addColorStop(0.78, 'rgba(104, 148, 204, 0.62)')
  bg.addColorStop(1.0, 'rgba(92, 134, 192, 0.72)')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // 2. Soft cloudy breath-vapor patches for organic frosted glass depth
  for (let i = 0; i < 42; i++) {
    const cx = rand() * w
    const cy = rand() * h
    const r = (0.09 + rand() * 0.22) * w
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    const bright = rand() > 0.45
    g.addColorStop(0, bright ? 'rgba(202, 226, 252, 0.16)' : 'rgba(72, 108, 162, 0.14)')
    g.addColorStop(1, 'rgba(130, 170, 220, 0)')
    ctx.fillStyle = g
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }

  // 3. Subtle warm amber glow refracted through the foggy glass near bottom-left streetlamp
  const warmBleed = ctx.createRadialGradient(w * 0.26, h * 0.72, 10, w * 0.26, h * 0.72, w * 0.24)
  warmBleed.addColorStop(0, 'rgba(255, 222, 160, 0.22)')
  warmBleed.addColorStop(0.55, 'rgba(218, 192, 172, 0.08)')
  warmBleed.addColorStop(1, 'rgba(140, 175, 220, 0)')
  ctx.fillStyle = warmBleed
  ctx.fillRect(0, 0, w, h)

  // 4. Fine condensation micro-beads sprinkled across the foggy pane
  for (let i = 0; i < 160; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 1.2 + rand() * 4.2
    ctx.fillStyle = `rgba(224, 240, 255, ${0.08 + rand() * 0.14})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/**
 * Carve the iconic broad diagonal hand-wiped clear opening on the right half of the glass
 * so the glowing winter tree shines sharply through the fogged pane (1:1 homage to f_01 & f_14!).
 */
function carveRightTreeWindow(ctx, w, h) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Soft feathered wipe passes forming an organic conical clearing over the tree on the right
  const passes = [
    { blur: 24, alpha: 0.55, lwScale: 1.18 },
    { blur: 10, alpha: 0.82, lwScale: 1.02 },
    { blur: 2, alpha: 0.96, lwScale: 0.90 }
  ]

  // Broad sweeping diagonal hand-wipe strokes across the right tree silhouette
  const strokes = [
    [0.64, 0.16, 0.80, 0.12, 0.10],
    [0.57, 0.29, 0.86, 0.22, 0.13],
    [0.52, 0.44, 0.91, 0.36, 0.15],
    [0.47, 0.60, 0.94, 0.51, 0.17],
    [0.45, 0.76, 0.96, 0.68, 0.18],
    [0.48, 0.90, 0.96, 0.86, 0.17]
  ]

  for (const p of passes) {
    ctx.filter = p.blur ? `blur(${p.blur}px)` : 'none'
    ctx.strokeStyle = `rgba(0, 0, 0, ${p.alpha})`
    for (const [x0, y0, x1, y1, lw] of strokes) {
      ctx.lineWidth = h * lw * p.lwScale
      ctx.beginPath()
      ctx.moveTo(w * x0, h * y0)
      ctx.quadraticCurveTo(w * ((x0 + x1) * 0.5), h * ((y0 + y1) * 0.5 - 0.02), w * x1, h * y1)
      ctx.stroke()
    }
  }

  // Also lightly wipe a soft peeking patch around the bottom-left kittens so their rosy faces peek through mist!
  ctx.filter = 'blur(26px)'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
  ctx.beginPath()
  ctx.ellipse(w * 0.28, h * 0.81, w * 0.13, h * 0.13, -0.05, 0, Math.PI * 2)
  ctx.fill()

  ctx.filter = 'none'
  ctx.restore()
}

/**
 * Draw realistic transparent condensation droplets sliding down from wiped strokes!
 */
function drawWaterDrips(ctx, drips) {
  for (const d of drips) {
    // 1. Carve thin transparent drip trail downward through the fog
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.86)'
    ctx.lineWidth = d.w
    ctx.beginPath()
    ctx.moveTo(d.x, d.y)
    ctx.quadraticCurveTo(d.x + (d.sway || 0), d.y + d.len * 0.55, d.x, d.y + d.len)
    ctx.stroke()
    // Tear-shaped clear bulb at the tip
    ctx.fillStyle = 'rgba(0, 0, 0, 0.92)'
    ctx.beginPath()
    ctx.ellipse(d.x, d.y + d.len + d.w * 0.4, d.w * 0.82, d.w * 1.15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // 2. Crisp glossy water-meniscus edge highlight on the droplet bulb
    ctx.save()
    ctx.strokeStyle = 'rgba(218, 240, 255, 0.55)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(d.x, d.y + d.len + d.w * 0.4, d.w * 0.82, d.w * 1.15, 0, 0.2, Math.PI * 0.9)
    ctx.stroke()
    // Tiny specular catchlight dot
    ctx.fillStyle = 'rgba(245, 252, 255, 0.82)'
    ctx.beginPath()
    ctx.arc(d.x - d.w * 0.25, d.y + d.len + d.w * 0.15, Math.max(1.5, d.w * 0.24), 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

/**
 * Carve finger-traced transparent lettering into the fogged glass (NO glowing gold card font!):
 * - First carves crisp clear channels out of the condensation fog so the dark snowy sky shows through
 * - Adds a subtle wet water-rim specular edge around the carved finger stroke so it reads clearly & authentically
 */
function carveFingerText(ctx, text, x, y, fontSize, tiltRad = -0.05) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tiltRad)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `400 ${fontSize}px ${HAND_FONT}`
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // Subtle wet frost rim around the finger-traced stroke (drawn BEFORE carving interior so only rim remains!)
  ctx.save()
  ctx.strokeStyle = 'rgba(214, 236, 255, 0.42)'
  ctx.lineWidth = Math.max(10, fontSize * 0.14)
  ctx.strokeText(text, 0, 0)
  ctx.restore()

  // Deep clear wipe carving completely through the mist layer (shows true dark night sky & tree lights behind!)
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.96)'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.96)'
  ctx.lineWidth = Math.max(5, fontSize * 0.065)
  ctx.strokeText(text, 0, 0)
  ctx.fillText(text, 0, 0)
  ctx.restore()

  // Very subtle dark wet glass edge inside the carved groove for crisp contrast on bright snow/light behind
  ctx.save()
  ctx.strokeStyle = 'rgba(12, 26, 58, 0.34)'
  ctx.lineWidth = Math.max(2.5, fontSize * 0.025)
  ctx.strokeText(text, 0, 1.5)
  ctx.restore()

  ctx.restore()
}

/**
 * Carve cute finger-drawn minimalist doodles right into the foggy glass (heart or cozy tangyuan bowl)
 */
function carveFingerHeart(ctx, cx, cy, r, tilt = 0.12) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const trace = () => {
    ctx.beginPath()
    ctx.moveTo(0, r * 0.72)
    ctx.bezierCurveTo(-r * 1.15, 0, -r * 1.1, -r * 0.85, -r * 0.42, -r * 0.88)
    ctx.bezierCurveTo(-r * 0.1, -r * 0.9, 0, -r * 0.52, 0, -r * 0.42)
    ctx.bezierCurveTo(0, -r * 0.52, r * 0.1, -r * 0.9, r * 0.42, -r * 0.88)
    ctx.bezierCurveTo(r * 1.1, -r * 0.85, r * 1.15, 0, 0, r * 0.72)
    ctx.closePath()
  }

  // Wet outer frost ridge
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.42)'
  ctx.lineWidth = r * 0.34
  trace()
  ctx.stroke()

  // Clear carved finger line
  ctx.globalCompositeOperation = 'destination-out'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)'
  ctx.lineWidth = r * 0.20
  trace()
  ctx.stroke()
  ctx.restore()
}

function carveFingerTangyuanDoodle(ctx, cx, cy, r, tilt = -0.08) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const trace = () => {
    ctx.beginPath()
    // Cute round bowl arc
    ctx.arc(0, 0, r * 0.95, 0.08 * Math.PI, 0.92 * Math.PI)
    ctx.moveTo(-r * 0.92, r * 0.18)
    ctx.lineTo(r * 0.92, r * 0.18)
    // Two plump tangyuan bumps peeking out
    ctx.moveTo(-r * 0.1, r * 0.12)
    ctx.arc(-r * 0.35, r * 0.06, r * 0.28, Math.PI, 0)
    ctx.moveTo(r * 0.62, r * 0.12)
    ctx.arc(r * 0.30, r * 0.04, r * 0.30, Math.PI, 0)
    // Two playful wavy steam curls
    ctx.moveTo(-r * 0.24, -r * 0.34)
    ctx.quadraticCurveTo(-r * 0.42, -r * 0.64, -r * 0.18, -r * 0.92)
    ctx.moveTo(r * 0.26, -r * 0.32)
    ctx.quadraticCurveTo(r * 0.46, -r * 0.64, r * 0.20, -r * 0.94)
  }

  ctx.strokeStyle = 'rgba(218, 240, 255, 0.40)'
  ctx.lineWidth = r * 0.26
  trace()
  ctx.stroke()

  ctx.globalCompositeOperation = 'destination-out'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.94)'
  ctx.lineWidth = r * 0.15
  trace()
  ctx.stroke()
  ctx.restore()
}

/**
 * Paint Pane 1 (Opening Foggy Window: "冬至快乐" + cute tangyuan doodle + drips)
 * or Pane 2 (Finale Foggy Window: staggered organic "岁寒有你" + quiet "冬至安康" + hearts + drips).
 */
export function paintFoggyWindow(canvas, mode, blessing, isPortrait = false) {
  const w = isPortrait ? 900 : 1536
  const h = isPortrait ? 1600 : 864
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  drawFogBase(ctx, w, h, mode === 'opening' ? 20261221 : 20261222)

  if (isPortrait) {
    // Portrait 9:16 layout: upper-left fogged pane for finger lettering, mid-right wiped opening for tree,
    // soft misty peek at bottom-left for the kittens & lamp!
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    const passes = [
      { blur: 24, alpha: 0.55, lwScale: 1.18 },
      { blur: 10, alpha: 0.82, lwScale: 1.02 },
      { blur: 2, alpha: 0.96, lwScale: 0.90 }
    ]
    const strokes = [
      [0.58, 0.34, 0.94, 0.31, 0.08],
      [0.48, 0.43, 0.98, 0.39, 0.10],
      [0.44, 0.53, 0.98, 0.49, 0.11],
      [0.44, 0.63, 0.98, 0.59, 0.12],
      [0.46, 0.72, 0.98, 0.69, 0.12]
    ]
    for (const p of passes) {
      ctx.filter = p.blur ? `blur(${p.blur}px)` : 'none'
      ctx.strokeStyle = `rgba(0, 0, 0, ${p.alpha})`
      for (const [x0, y0, x1, y1, lw] of strokes) {
        ctx.lineWidth = h * lw * p.lwScale
        ctx.beginPath()
        ctx.moveTo(w * x0, h * y0)
        ctx.quadraticCurveTo(w * ((x0 + x1) * 0.5), h * ((y0 + y1) * 0.5 - 0.012), w * x1, h * y1)
        ctx.stroke()
      }
    }
    ctx.filter = 'blur(26px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)'
    ctx.beginPath()
    ctx.ellipse(w * 0.28, h * 0.67, w * 0.22, h * 0.085, -0.04, 0, Math.PI * 2)
    ctx.fill()
    ctx.filter = 'none'
    ctx.restore()

    if (mode === 'opening') {
      const text = blessing.open || DEFAULT_BLESSING.open
      if (text.length === 4) {
        carveFingerText(ctx, text.slice(0, 2), w * 0.38, h * 0.20, 128, -0.07)
        carveFingerText(ctx, text.slice(2), w * 0.56, h * 0.285, 124, -0.04)
      } else {
        carveFingerText(ctx, text, w * 0.48, h * 0.24, text.length <= 5 ? 110 : 84, -0.05)
      }
      carveFingerTangyuanDoodle(ctx, w * 0.69, h * 0.165, 30, 0.08)
      drawWaterDrips(ctx, [
        { x: w * 0.27, y: h * 0.235, len: h * 0.085, w: 5.8, sway: -2 },
        { x: w * 0.47, y: h * 0.318, len: h * 0.08, w: 5.2, sway: 2 },
        { x: w * 0.66, y: h * 0.31, len: h * 0.095, w: 5.4, sway: -2 }
      ])
    } else {
      const main = blessing.main || DEFAULT_BLESSING.main
      const sub = blessing.sub || ''
      const from = (blessing.from || '').trim()
      carveFingerText(ctx, main, w * 0.46, h * 0.20, main.length <= 4 ? 120 : 92, -0.06)
      if (sub) carveFingerText(ctx, sub, w * 0.54, h * 0.288, sub.length <= 6 ? 86 : 62, -0.03)
      if (from) carveFingerText(ctx, `— ${from}`, w * 0.56, h * 0.35, 46, -0.02)
      carveFingerHeart(ctx, w * 0.77, h * 0.155, 25, 0.18)
      carveFingerHeart(ctx, w * 0.20, h * 0.155, 20, -0.2)
      drawWaterDrips(ctx, [
        { x: w * 0.32, y: h * 0.235, len: h * 0.09, w: 6.0, sway: -2 },
        { x: w * 0.54, y: h * 0.32, len: h * 0.08, w: 5.2, sway: 2 },
        { x: w * 0.76, y: h * 0.18, len: h * 0.055, w: 4.0, sway: 1 }
      ])
    }
    return
  }

  carveRightTreeWindow(ctx, w, h)

  if (mode === 'opening') {
    const text = blessing.open || DEFAULT_BLESSING.open
    // Effortless staggered diagonal finger-writing with safe margin inside 1.14x overscan & clear above streetlamp
    if (text.length === 4) {
      carveFingerText(ctx, text.slice(0, 2), w * 0.25, h * 0.28, 134, -0.08)
      carveFingerText(ctx, text.slice(2), w * 0.34, h * 0.42, 128, -0.045)
    } else {
      const sz = text.length <= 5 ? 118 : 90
      carveFingerText(ctx, text, w * 0.29, h * 0.35, sz, -0.06)
    }

    // Playful finger-drawn steaming tangyuan bowl doodle floating neatly beside the strokes
    carveFingerTangyuanDoodle(ctx, w * 0.40, h * 0.22, 32, 0.08)

    // Authentic condensation droplets running directly down from the wiped letters
    drawWaterDrips(ctx, [
      { x: w * 0.195, y: h * 0.33, len: h * 0.14, w: 6.0, sway: -2 },
      { x: w * 0.295, y: h * 0.47, len: h * 0.13, w: 5.2, sway: 2 },
      { x: w * 0.395, y: h * 0.46, len: h * 0.14, w: 5.6, sway: -2 }
    ])
  } else {
    // Finale Pane: safely inset from left edge & well above the glowing left streetlamp!
    const main = blessing.main || DEFAULT_BLESSING.main
    const sub = blessing.sub || ''
    const from = (blessing.from || '').trim()

    const mainSize = main.length <= 4 ? 128 : main.length <= 7 ? 102 : 82
    carveFingerText(ctx, main, w * 0.29, h * 0.29, mainSize, -0.07)

    if (sub) {
      const subSize = sub.length <= 6 ? 88 : sub.length <= 12 ? 66 : 52
      carveFingerText(ctx, sub, w * 0.31, h * 0.43, subSize, -0.035)
    }

    if (from) {
      carveFingerText(ctx, `— ${from}`, w * 0.33, h * 0.54, 46, -0.02)
    }

    // Playful finger-drawn hearts just like Mental Canvas f_14.jpg!
    carveFingerHeart(ctx, w * 0.45, h * 0.215, 25, 0.18)
    carveFingerHeart(ctx, w * 0.15, h * 0.215, 20, -0.22)

    // Condensation water trails dripping organically down from the carved strokes
    drawWaterDrips(ctx, [
      { x: w * 0.195, y: h * 0.34, len: h * 0.16, w: 6.0, sway: -2 },
      { x: w * 0.30, y: h * 0.335, len: h * 0.10, w: 4.8, sway: 2 },
      { x: w * 0.385, y: h * 0.47, len: h * 0.12, w: 5.2, sway: -2 },
      { x: w * 0.45, y: h * 0.245, len: h * 0.08, w: 4.0, sway: 1 }
    ])
  }
}

/**
 * Create the 3D frosted-window glass plane with interactive finger-wiping support!
 */
export function createFrostedWindowGlass(blessing) {
  const openCanvas = document.createElement('canvas')
  const finaleCanvas = document.createElement('canvas')
  let isPortrait = window.innerHeight > window.innerWidth * 1.15
  let latestBlessing = blessing
  paintFoggyWindow(openCanvas, 'opening', blessing, isPortrait)
  paintFoggyWindow(finaleCanvas, 'finale', blessing, isPortrait)

  const makeTex = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.needsUpdate = true
    return tex
  }

  const openTex = makeTex(openCanvas)
  const finaleTex = makeTex(finaleCanvas)

  // Lightweight single-pass material (zero extra FBO / Bloom overhead -> rock-solid 60 FPS on mobile!)
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: openTex },
      uOpacity: { value: 1.0 },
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
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uSheen;
      varying vec2 vUv;

      void main() {
        vec4 fog = texture2D(uMap, vUv);
        float a = fog.a * uOpacity;
        if (a < 0.004) discard;

        // Subtle cool window-pane glass reflection sweep across foggy areas
        float diag = vUv.x * 0.72 + vUv.y * 0.38;
        float sweep = exp(-pow((diag - uSheen) / 0.14, 2.0)) * 0.18;
        float shimmer = 0.97 + 0.03 * sin(uTime * 1.4 + vUv.x * 5.0);

        vec3 col = fog.rgb * shimmer + vec3(0.82, 0.93, 1.0) * sweep;
        gl_FragColor = vec4(col, a);
      }
    `
  })

  // Unit plane scaled dynamically on resize so the glass fills 100% of any desktop/phone viewport with zero border gap
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
  mesh.position.set(-0.22, 0.88, 7.4)
  mesh.renderOrder = 25

  let activeMode = 'opening'
  let lastWipePt = null

  function syncViewport(camera, aspect, portraitFactor) {
    const nextPortrait = aspect < 0.85
    if (nextPortrait !== isPortrait) {
      isPortrait = nextPortrait
      paintFoggyWindow(openCanvas, 'opening', latestBlessing, isPortrait)
      paintFoggyWindow(finaleCanvas, 'finale', latestBlessing, isPortrait)
      openTex.needsUpdate = true
      finaleTex.needsUpdate = true
    }
    // Compute exact visible frustum size at z = 7.4 from behindWindow camera position
    const camZ = 10.65 + portraitFactor * 2.2
    const dist = Math.max(1.5, camZ - mesh.position.z)
    const vFovRad = (camera.fov * Math.PI) / 180
    const visH = 2 * dist * Math.tan(vFovRad * 0.5)
    const visW = visH * aspect
    // 1.14x overscan guarantees zero pane edges during subtle handheld breathing or light sway
    mesh.scale.set(visW * 1.14, visH * 1.14, 1)
    mesh.position.x = -0.22 + portraitFactor * -0.14
  }

  function setMode(mode) {
    if (activeMode === mode) return
    activeMode = mode
    material.uniforms.uMap.value = mode === 'opening' ? openTex : finaleTex
    lastWipePt = null
  }

  function updateBlessing(nextBlessing) {
    latestBlessing = nextBlessing
    paintFoggyWindow(openCanvas, 'opening', nextBlessing, isPortrait)
    paintFoggyWindow(finaleCanvas, 'finale', nextBlessing, isPortrait)
    openTex.needsUpdate = true
    finaleTex.needsUpdate = true
  }

  function resetFinaleFog(nextBlessing) {
    if (nextBlessing) latestBlessing = nextBlessing
    paintFoggyWindow(finaleCanvas, 'finale', latestBlessing, isPortrait)
    finaleTex.needsUpdate = true
    lastWipePt = null
  }

  /**
   * Real-time interactive finger wipe on the finale foggy glass!
   * Carves clear wet strokes smoothly at the exact 3D raycast UV coordinate.
   */
  function wipeAtUv(u, v, isStart = false) {
    if (activeMode !== 'finale') return
    const ctx = finaleCanvas.getContext('2d')
    const x = u * finaleCanvas.width
    const y = (1 - v) * finaleCanvas.height

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (isStart || !lastWipePt) {
      // Soft wet rim
      ctx.fillStyle = 'rgba(214, 238, 255, 0.28)'
      ctx.beginPath()
      ctx.arc(x, y, 36, 0, Math.PI * 2)
      ctx.fill()

      // Clear wiped fingertip
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = 'rgba(0, 0, 0, 0.92)'
      ctx.beginPath()
      ctx.arc(x, y, 30, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.strokeStyle = 'rgba(214, 238, 255, 0.24)'
      ctx.lineWidth = 68
      ctx.beginPath()
      ctx.moveTo(lastWipePt.x, lastWipePt.y)
      ctx.lineTo(x, y)
      ctx.stroke()

      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)'
      ctx.lineWidth = 56
      ctx.beginPath()
      ctx.moveTo(lastWipePt.x, lastWipePt.y)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
    ctx.restore()

    lastWipePt = { x, y }
    finaleTex.needsUpdate = true
  }

  function endWipe() {
    lastWipePt = null
  }

  return {
    mesh,
    material,
    syncViewport,
    setMode,
    getMode: () => activeMode,
    updateBlessing,
    resetFinaleFog,
    wipeAtUv,
    endWipe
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

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}
