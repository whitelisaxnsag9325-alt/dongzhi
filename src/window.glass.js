import * as THREE from 'three'

/**
 * V4 Physically-Inspired Frosted Window Glass Engine (Zero Plastic Look, 60 FPS on Mobile):
 * - Instead of painting a flat blue transparent sticker with thick white-outlined text,
 *   we paint an organic condensation mask (R = fog thickness, G = delicate wet refraction edge,
 *   B = subtle realistic water-bead specular) and blend it in GLSL with a real 1/8-res blurred
 *   offscreen render of the outdoor winter scene!
 * - Fogged regions show genuinely soft, out-of-focus frosted glass bokeh of the real tree & lamps outside.
 * - Finger-traced lettering & the broad right-hand palm wipe dissolve the fog smoothly with ZERO white outline
 *   and ZERO harsh black vertical sticks, revealing the razor-sharp clear night sky directly through the strokes!
 * - Live finger wiping erases the fog mask in real time so blurred frosted glass turns crystal clear under your finger!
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

/**
 * Paint the condensation fog density canvas (Alpha = fog density 0..1).
 * Kept completely grayscale/white so the GLSL frosted-glass shader computes authentic optical blur & frost tint!
 */
function paintFogMaskBase(ctx, w, h, seed) {
  const rand = mulberry32(seed)
  ctx.clearRect(0, 0, w, h)

  // Soft natural condensation gradient: thicker near cold window perimeter, airy in center
  const base = ctx.createRadialGradient(w * 0.56, h * 0.52, w * 0.1, w * 0.45, h * 0.5, w * 0.85)
  base.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)')
  base.addColorStop(0.55, 'rgba(255, 255, 255, 0.88)')
  base.addColorStop(1.0, 'rgba(255, 255, 255, 0.96)')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

  // Organic breath-vapor cloudiness variation (eliminates flat plastic sheet appearance!)
  for (let i = 0; i < 36; i++) {
    const cx = rand() * w
    const cy = rand() * h
    const r = (0.08 + rand() * 0.22) * Math.max(w, h)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    if (rand() > 0.45) {
      g.addColorStop(0, 'rgba(255, 255, 255, 0.14)')
      g.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    } else {
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      g.addColorStop(0, 'rgba(0, 0, 0, 0.14)')
      g.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
      ctx.restore()
    }
  }
}

/**
 * Smooth, sweeping organic palm-wipe clearing on the right side for the winter tree
 * (Ultra-soft wide feathered clearing — zero choppy circular black holes!).
 */
function carveOrganicTreeClearing(ctx, w, h, isPortrait) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (isPortrait) {
    // Soft broad misty arch clearing around the tree on right & subtle peek on kittens below
    ctx.filter = 'blur(38px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.96)'
    ctx.beginPath()
    ctx.ellipse(w * 0.78, h * 0.54, w * 0.36, h * 0.24, -0.14, 0, Math.PI * 2)
    ctx.fill()

    // Soft secondary hand-wipe sweep connecting toward the warm lamp & kittens
    ctx.filter = 'blur(42px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)'
    ctx.beginPath()
    ctx.ellipse(w * 0.34, h * 0.67, w * 0.26, h * 0.11, -0.06, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // Wide natural palm-wipe clearing on right half framing the realistic snowy fir tree seamlessly
    ctx.filter = 'blur(44px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.97)'
    ctx.beginPath()
    ctx.ellipse(w * 0.72, h * 0.54, w * 0.28, h * 0.44, -0.12, 0, Math.PI * 2)
    ctx.fill()

    // Extra gentle lower-right sweep so snow ground & base flow effortlessly
    ctx.filter = 'blur(48px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)'
    ctx.beginPath()
    ctx.ellipse(w * 0.58, h * 0.78, w * 0.28, h * 0.20, -0.05, 0, Math.PI * 2)
    ctx.fill()

    // Subtle misty clearing around bottom-left kittens so their cozy faces softly peek through
    ctx.filter = 'blur(40px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)'
    ctx.beginPath()
    ctx.ellipse(w * 0.34, h * 0.79, w * 0.15, h * 0.14, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.filter = 'none'
  ctx.restore()
}

/**
 * Carve ultra-clean, soft-edged finger-traced lettering directly out of the fog mask!
 * NO thick white plastic outline, NO harsh black border — pure natural wiped condensation glass!
 */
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

  // Soft outer misty transition (mimics warm fingertip melting surrounding micro-condensation)
  ctx.filter = 'blur(4.5px)'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.lineWidth = Math.max(4, fontSize * 0.055)
  ctx.strokeText(text, 0, 0)
  ctx.fillText(text, 0, 0)

  // Crisp clear inner glass groove revealing the sharp night sky behind
  ctx.filter = 'blur(1.2px)'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.96)'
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

/**
 * Carve delicate, natural short water-droplet tracks (thin, tapered & subtle — NEVER stiff black sticks!).
 */
function carveSubtleDroplets(ctx, drops) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  for (const d of drops) {
    // Extremely fine fading trail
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

    // Small clear teardrop bead at tip
    ctx.filter = 'blur(0.6px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.92)'
    ctx.beginPath()
    ctx.ellipse(d.x + (d.dx || 0), d.y + d.len + d.w * 0.4, d.w * 0.65, d.w * 0.95, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.filter = 'none'
  ctx.restore()
}

export function paintFogMask(canvas, mode, blessing, isPortrait = false) {
  const w = isPortrait ? 768 : 1280
  const h = isPortrait ? 1366 : 720
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  paintFogMaskBase(ctx, w, h, mode === 'opening' ? 20261221 : 20261222)
  carveOrganicTreeClearing(ctx, w, h, isPortrait)

  if (isPortrait) {
    if (mode === 'opening') {
      const text = blessing.open || DEFAULT_BLESSING.open
      if (text.length === 4) {
        carveCleanFingerText(ctx, text.slice(0, 2), w * 0.37, h * 0.21, 114, -0.06)
        carveCleanFingerText(ctx, text.slice(2), w * 0.55, h * 0.295, 110, -0.03)
      } else {
        carveCleanFingerText(ctx, text, w * 0.47, h * 0.25, text.length <= 5 ? 98 : 76, -0.05)
      }
      carveSubtleDroplets(ctx, [
        { x: w * 0.29, y: h * 0.245, len: h * 0.048, w: 4.5, dx: -1 },
        { x: w * 0.62, y: h * 0.328, len: h * 0.055, w: 4.2, dx: 1 }
      ])
    } else {
      const main = blessing.main || DEFAULT_BLESSING.main
      const sub = blessing.sub || ''
      const from = (blessing.from || '').trim()
      carveCleanFingerText(ctx, main, w * 0.45, h * 0.205, main.length <= 4 ? 108 : 84, -0.05)
      if (sub) carveCleanFingerText(ctx, sub, w * 0.53, h * 0.29, sub.length <= 6 ? 78 : 56, -0.025)
      if (from) carveCleanFingerText(ctx, `— ${from}`, w * 0.55, h * 0.35, 42, -0.015)
      carveDelicateHeart(ctx, w * 0.74, h * 0.165, 20, 0.16)
      carveSubtleDroplets(ctx, [
        { x: w * 0.32, y: h * 0.24, len: h * 0.052, w: 4.4, dx: -1 },
        { x: w * 0.59, y: h * 0.322, len: h * 0.045, w: 4.0, dx: 1 }
      ])
    }
    return
  }

  // Landscape 16:9 (positioned cleanly above the glowing left streetlamp)
  if (mode === 'opening') {
    const text = blessing.open || DEFAULT_BLESSING.open
    if (text.length === 4) {
      carveCleanFingerText(ctx, text.slice(0, 2), w * 0.245, h * 0.25, 114, -0.065)
      carveCleanFingerText(ctx, text.slice(2), w * 0.34, h * 0.38, 110, -0.035)
    } else {
      carveCleanFingerText(ctx, text, w * 0.29, h * 0.315, text.length <= 5 ? 102 : 78, -0.045)
    }
    carveSubtleDroplets(ctx, [
      { x: w * 0.195, y: h * 0.305, len: h * 0.072, w: 4.4, dx: -1 },
      { x: w * 0.39, y: h * 0.42, len: h * 0.075, w: 4.2, dx: 1 }
    ])
  } else {
    const main = blessing.main || DEFAULT_BLESSING.main
    const sub = blessing.sub || ''
    const from = (blessing.from || '').trim()
    carveCleanFingerText(ctx, main, w * 0.285, h * 0.245, main.length <= 4 ? 112 : 86, -0.055)
    if (sub) carveCleanFingerText(ctx, sub, w * 0.305, h * 0.375, sub.length <= 6 ? 76 : 56, -0.025)
    if (from) carveCleanFingerText(ctx, `— ${from}`, w * 0.32, h * 0.465, 42, -0.015)
    carveDelicateHeart(ctx, w * 0.435, h * 0.18, 20, 0.16)
    carveSubtleDroplets(ctx, [
      { x: w * 0.20, y: h * 0.295, len: h * 0.075, w: 4.4, dx: -1 },
      { x: w * 0.375, y: h * 0.415, len: h * 0.062, w: 4.0, dx: 1 }
    ])
  }
}

/**
 * Create the 3D Physically-Frosted Window Pane backed by a real 1/8-res blurred background texture!
 */
export function createFrostedWindowGlass(blessing) {
  const openCanvas = document.createElement('canvas')
  const finaleCanvas = document.createElement('canvas')
  let isPortrait = window.innerHeight > window.innerWidth * 1.15
  let latestBlessing = blessing
  paintFogMask(openCanvas, 'opening', blessing, isPortrait)
  paintFogMask(finaleCanvas, 'finale', blessing, isPortrait)

  const makeTex = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.needsUpdate = true
    return tex
  }

  const openTex = makeTex(openCanvas)
  const finaleTex = makeTex(finaleCanvas)

  // Real physical frosted-glass shader:
  // Samples the 1/8-res offscreen outdoor render with a 9-tap soft Poisson blur kernel so fogged areas
  // genuinely frost-blur the real tree & streetlamps behind them, while wiped areas reveal razor-sharp 3D!
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMask: { value: openTex },
      uBlurBg: { value: null },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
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
      uniform sampler2D uMask;
      uniform sampler2D uBlurBg;
      uniform vec2 uResolution;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uSheen;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        float mask = texture2D(uMask, vUv).a;
        float fog = smoothstep(0.03, 0.92, mask);
        float finalAlpha = fog * uOpacity;
        if (finalAlpha < 0.004) discard;

        // Screen-space UV for physically aligned optical refraction of the real outdoor scene behind!
        vec2 sUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));

        // Ultra-fine optical frosted-glass micro-grain refraction (silky, never noisy or plastic)
        float grain = hash(floor(vUv * vec2(960.0, 580.0)));
        float fineGrain = hash(floor(vUv * vec2(1400.0, 860.0)));
        vec2 jitter = (vec2(grain, fineGrain) - 0.5) * 0.004 * fog;

        // 9-tap silky frosted-glass Gaussian blur over the 1/8-res offscreen texture
        vec2 stepPx = vec2(0.011, 0.011 * (uResolution.x / max(uResolution.y, 1.0)));
        vec3 blurred = texture2D(uBlurBg, clamp(sUv + jitter, 0.005, 0.995)).rgb * 0.24;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2( stepPx.x, 0.0), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2(-stepPx.x, 0.0), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2(0.0,  stepPx.y), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2(0.0, -stepPx.y), 0.005, 0.995)).rgb * 0.11;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2( stepPx.x,  stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2(-stepPx.x,  stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2( stepPx.x, -stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;
        blurred += texture2D(uBlurBg, clamp(sUv + jitter + vec2(-stepPx.x, -stepPx.y) * 0.85, 0.005, 0.995)).rgb * 0.08;

        // Cool atmospheric winter window mist scatter (translucent icy silver-blue veil, letting warm outdoor glow bleed through!)
        vec3 mistTint = vec3(0.56, 0.70, 0.86);
        vec3 frostedCol = mix(blurred * 1.12, mistTint, 0.28 + 0.10 * fog);

        // Ultra-subtle optical mist texture
        frostedCol += (grain - 0.5) * 0.024 * fog;

        // Ultra-delicate wet meniscus sheen right along the transition rim between fog and wiped clear glass
        float wetRim = smoothstep(0.08, 0.34, mask) * (1.0 - smoothstep(0.38, 0.72, mask));
        frostedCol += vec3(0.18, 0.24, 0.32) * wetRim * 0.35;

        // Subtle diagonal window glass reflection glint
        float diag = vUv.x * 0.72 + vUv.y * 0.36;
        float sweep = exp(-pow((diag - uSheen) / 0.16, 2.0)) * 0.09;
        frostedCol += vec3(0.84, 0.92, 1.0) * sweep * fog;

        gl_FragColor = vec4(frostedCol, finalAlpha);
      }
    `
  })

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
  mesh.position.set(-0.20, 0.86, 7.4)
  mesh.renderOrder = 25

  let activeMode = 'opening'
  let lastWipePt = null

  function syncViewport(camera, aspect, portraitFactor, pixelW, pixelH) {
    material.uniforms.uResolution.value.set(pixelW, pixelH)
    const nextPortrait = aspect < 0.85
    if (nextPortrait !== isPortrait) {
      isPortrait = nextPortrait
      paintFogMask(openCanvas, 'opening', latestBlessing, isPortrait)
      paintFogMask(finaleCanvas, 'finale', latestBlessing, isPortrait)
      openTex.needsUpdate = true
      finaleTex.needsUpdate = true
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
    material.uniforms.uMask.value = mode === 'opening' ? openTex : finaleTex
    lastWipePt = null
  }

  function updateBlessing(nextBlessing) {
    latestBlessing = nextBlessing
    paintFogMask(openCanvas, 'opening', nextBlessing, isPortrait)
    paintFogMask(finaleCanvas, 'finale', nextBlessing, isPortrait)
    openTex.needsUpdate = true
    finaleTex.needsUpdate = true
  }

  function resetFinaleFog(nextBlessing) {
    if (nextBlessing) latestBlessing = nextBlessing
    paintFogMask(finaleCanvas, 'finale', latestBlessing, isPortrait)
    finaleTex.needsUpdate = true
    lastWipePt = null
  }

  /**
   * Real-time physical finger wipe: erases fog mask smoothly so the frosted blurred area
   * turns razor-sharp crystal clear right beneath the user's fingertip!
   */
  function wipeAtUv(u, v, isStart = false) {
    if (activeMode !== 'finale') return
    const ctx = finaleCanvas.getContext('2d')
    const x = u * finaleCanvas.width
    const y = (1 - v) * finaleCanvas.height

    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.filter = 'blur(8px)'

    if (isStart || !lastWipePt) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.94)'
      ctx.beginPath()
      ctx.arc(x, y, 28, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.94)'
      ctx.lineWidth = 52
      ctx.beginPath()
      ctx.moveTo(lastWipePt.x, lastWipePt.y)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
    ctx.filter = 'none'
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
