import * as THREE from 'three'

/**
 * V5 Hyper-Realistic Tactile Frosted Window Glass Engine (60 FPS on Mobile):
 * - Physical 1/8-res optical frost blur + micro ice-crystal grain + warm indoor window reflection.
 * - Realistic fingertip wiping:
 *   1. Textured fingertip pad strokes (soft center + subtle skin-ridge streaks, never flat circular cutouts).
 *   2. Pushed-aside wet condensation meniscus rim (uWetMap.r) glistening softly along wiped edges.
 *   3. Occasional physical gravity water droplets (uWetMap.g) that bead up along wiped rims, linger briefly,
 *      then slide down the glass leaving thin organic clear teardrop trails!
 *   4. Automatic gentle re-fogging (~3.0 seconds after wiping, wiped strokes slowly re-condense back to the
 *      base frosted glass — while permanently preserving the carved blessing lettering & tree clearing!).
 */

const HAND_FONT = '"CalligraphySC", "Kaiti SC", "STKaiti", "PingFang SC", cursive, serif'

export const DEFAULT_BLESSING = {
  open: '冬至大如年',
  main: '人间小团圆',
  sub: '岁岁常欢愉',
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

function paintFogMaskBase(ctx, w, h, seed) {
  const rand = mulberry32(seed)
  ctx.clearRect(0, 0, w, h)

  // Soft natural condensation gradient: denser near cold edges, airy in center
  const base = ctx.createRadialGradient(w * 0.56, h * 0.52, w * 0.1, w * 0.45, h * 0.5, w * 0.86)
  base.addColorStop(0.0, 'rgba(255, 255, 255, 0.80)')
  base.addColorStop(0.55, 'rgba(255, 255, 255, 0.90)')
  base.addColorStop(1.0, 'rgba(255, 255, 255, 0.97)')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

  // Organic breath-vapor cloudiness variation
  for (let i = 0; i < 40; i++) {
    const cx = rand() * w
    const cy = rand() * h
    const r = (0.07 + rand() * 0.22) * Math.max(w, h)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    if (rand() > 0.45) {
      g.addColorStop(0, 'rgba(255, 255, 255, 0.15)')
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

function carveOrganicTreeClearing(ctx, w, h, isPortrait) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (isPortrait) {
    ctx.filter = 'blur(38px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.96)'
    ctx.beginPath()
    ctx.ellipse(w * 0.78, h * 0.54, w * 0.36, h * 0.24, -0.14, 0, Math.PI * 2)
    ctx.fill()

    ctx.filter = 'blur(42px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)'
    ctx.beginPath()
    ctx.ellipse(w * 0.34, h * 0.67, w * 0.26, h * 0.11, -0.06, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.filter = 'blur(44px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.97)'
    ctx.beginPath()
    ctx.ellipse(w * 0.72, h * 0.54, w * 0.28, h * 0.44, -0.12, 0, Math.PI * 2)
    ctx.fill()

    ctx.filter = 'blur(48px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)'
    ctx.beginPath()
    ctx.ellipse(w * 0.58, h * 0.78, w * 0.28, h * 0.20, -0.05, 0, Math.PI * 2)
    ctx.fill()

    ctx.filter = 'blur(40px)'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)'
    ctx.beginPath()
    ctx.ellipse(w * 0.34, h * 0.79, w * 0.15, h * 0.14, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.filter = 'none'
  ctx.restore()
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

  ctx.filter = 'blur(4.5px)'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)'
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.lineWidth = Math.max(4, fontSize * 0.055)
  ctx.strokeText(text, 0, 0)
  ctx.fillText(text, 0, 0)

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
      } else if (text.length === 5) {
        // Staggered poetic 2 + 3 layout for "冬至 / 大如年"
        carveCleanFingerText(ctx, text.slice(0, 2), w * 0.35, h * 0.20, 114, -0.065)
        carveCleanFingerText(ctx, text.slice(2), w * 0.54, h * 0.292, 104, -0.03)
      } else {
        carveCleanFingerText(ctx, text, w * 0.47, h * 0.25, text.length <= 5 ? 96 : 74, -0.05)
      }
      carveSubtleDroplets(ctx, [
        { x: w * 0.28, y: h * 0.24, len: h * 0.048, w: 4.5, dx: -1 },
        { x: w * 0.67, y: h * 0.326, len: h * 0.055, w: 4.2, dx: 1 }
      ])
    } else {
      const main = blessing.main || DEFAULT_BLESSING.main
      const sub = blessing.sub || ''
      const from = (blessing.from || '').trim()
      const mainSize = main.length <= 4 ? 108 : main.length === 5 ? 96 : 78
      const subSize = sub.length <= 5 ? 76 : sub.length <= 8 ? 64 : 52
      carveCleanFingerText(ctx, main, w * 0.45, h * 0.20, mainSize, -0.045)
      if (sub) carveCleanFingerText(ctx, sub, w * 0.45, h * 0.282, subSize, -0.022)
      if (from) carveCleanFingerText(ctx, `— ${from}`, w * 0.48, h * 0.342, 42, -0.015)
      carveDelicateHeart(ctx, w * 0.78, h * 0.16, 18, 0.16)
      carveSubtleDroplets(ctx, [
        { x: w * 0.29, y: h * 0.24, len: h * 0.052, w: 4.4, dx: -1 },
        { x: w * 0.64, y: h * 0.322, len: h * 0.045, w: 4.0, dx: 1 }
      ])
    }
    return
  }

  // Landscape 16:9 (cleanly above left streetlamp & kittens, never overlapping the warm tree)
  if (mode === 'opening') {
    const text = blessing.open || DEFAULT_BLESSING.open
    if (text.length === 4) {
      carveCleanFingerText(ctx, text.slice(0, 2), w * 0.245, h * 0.25, 114, -0.065)
      carveCleanFingerText(ctx, text.slice(2), w * 0.34, h * 0.38, 110, -0.035)
    } else if (text.length === 5) {
      // Staggered poetic 2 + 3 layout for "冬至 / 大如年"
      carveCleanFingerText(ctx, text.slice(0, 2), w * 0.23, h * 0.24, 114, -0.065)
      carveCleanFingerText(ctx, text.slice(2), w * 0.335, h * 0.378, 102, -0.03)
    } else {
      carveCleanFingerText(ctx, text, w * 0.29, h * 0.315, text.length <= 5 ? 98 : 76, -0.045)
    }
    carveSubtleDroplets(ctx, [
      { x: w * 0.185, y: h * 0.295, len: h * 0.072, w: 4.4, dx: -1 },
      { x: w * 0.425, y: h * 0.42, len: h * 0.075, w: 4.2, dx: 1 }
    ])
  } else {
    const main = blessing.main || DEFAULT_BLESSING.main
    const sub = blessing.sub || ''
    const from = (blessing.from || '').trim()
    const mainSize = main.length <= 4 ? 110 : main.length === 5 ? 96 : 80
    const subSize = sub.length <= 5 ? 74 : sub.length <= 8 ? 62 : 52
    carveCleanFingerText(ctx, main, w * 0.285, h * 0.242, mainSize, -0.048)
    if (sub) carveCleanFingerText(ctx, sub, w * 0.31, h * 0.372, subSize, -0.022)
    if (from) carveCleanFingerText(ctx, `— ${from}`, w * 0.32, h * 0.462, 42, -0.015)
    carveDelicateHeart(ctx, w * 0.485, h * 0.165, 18, 0.16)
    carveSubtleDroplets(ctx, [
      { x: w * 0.175, y: h * 0.292, len: h * 0.075, w: 4.4, dx: -1 },
      { x: w * 0.415, y: h * 0.415, len: h * 0.062, w: 4.0, dx: 1 }
    ])
  }
}

export function createFrostedWindowGlass(blessing) {
  const openCanvas = document.createElement('canvas')
  const finaleCanvas = document.createElement('canvas')
  const finaleBaseCanvas = document.createElement('canvas')
  // Dynamic wet-rim & sliding-droplet overlay canvas (R = wet pushed rim, G = sliding bead highlight, B = fingertip texture)
  const wetCanvas = document.createElement('canvas')

  let isPortrait = window.innerHeight > window.innerWidth * 1.15
  let latestBlessing = blessing

  function initWetCanvas() {
    wetCanvas.width = isPortrait ? 384 : 640
    wetCanvas.height = isPortrait ? 683 : 360
    const wctx = wetCanvas.getContext('2d')
    wctx.fillStyle = 'rgb(0, 0, 0)'
    wctx.fillRect(0, 0, wetCanvas.width, wetCanvas.height)
  }

  function rebuildMasks(targetBlessing) {
    paintFogMask(openCanvas, 'opening', targetBlessing, isPortrait)
    paintFogMask(finaleBaseCanvas, 'finale', targetBlessing, isPortrait)
    finaleCanvas.width = finaleBaseCanvas.width
    finaleCanvas.height = finaleBaseCanvas.height
    const fctx = finaleCanvas.getContext('2d')
    fctx.clearRect(0, 0, finaleCanvas.width, finaleCanvas.height)
    fctx.drawImage(finaleBaseCanvas, 0, 0)
    initWetCanvas()
  }

  rebuildMasks(blessing)

  const makeTex = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.needsUpdate = true
    return tex
  }

  const openTex = makeTex(openCanvas)
  const finaleTex = makeTex(finaleCanvas)
  const wetTex = makeTex(wetCanvas)

  // Pre-bake a silky organic fingertip wipe stamp (ZERO per-frame ctx.filter blur -> 60 FPS on every phone!)
  function createFingertipStamp(size = 128) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const gctx = c.getContext('2d')
    const r = size * 0.5
    // Soft feathered outer melt + firmer clear fingertip core
    const grad = gctx.createRadialGradient(r, r, r * 0.08, r, r, r)
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.94)')
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.80)')
    grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.36)')
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)')
    gctx.fillStyle = grad
    gctx.fillRect(0, 0, size, size)

    // Subtle organic fingertip skin-ridge streaks carved slightly into the stamp alpha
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

  // Pre-bake a soft feathered water-droplet trail stamp (zero ctx.filter in tick!)
  function createDropletStamp(size = 32) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const dctx = c.getContext('2d')
    const r = size * 0.5
    const g = dctx.createRadialGradient(r, r, 0, r, r, r)
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.92)')
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.65)')
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)')
    dctx.fillStyle = g
    dctx.fillRect(0, 0, size, size)
    return c
  }
  const dropletStamp = createDropletStamp(32)

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMask: { value: openTex },
      uWetMap: { value: wetTex },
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
      uniform sampler2D uWetMap;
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
        vec3 wetData = texture2D(uWetMap, vUv).rgb;
        float wetRimMask = wetData.r;   // pushed-aside condensation film along wipe rim
        float beadHighlight = wetData.g; // live sliding water-bead specular & lens
        float fingerRidge = wetData.b;   // subtle organic fingertip skin-ridge streaks

        float fog = smoothstep(0.025, 0.92, mask);
        // Keep tiny visible specular even where fog is cleared if a live droplet or wet meniscus sits there!
        float dropletAlpha = clamp(beadHighlight * 0.72 + wetRimMask * 0.22 * (1.0 - fog), 0.0, 0.78);
        float finalAlpha = max(fog, dropletAlpha) * uOpacity;
        if (finalAlpha < 0.004) discard;

        vec2 sUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));

        // Micro frost crystal grain + delicate wet refraction distortion along wiped rim & sliding beads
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

        // Cool atmospheric winter window mist + subtle cozy warm indoor ambient glow near lower edges
        vec3 mistTint = mix(vec3(0.56, 0.70, 0.86), vec3(0.74, 0.76, 0.84), smoothstep(0.55, 0.0, vUv.y) * 0.35);
        vec3 frostedCol = mix(blurred * 1.14, mistTint, 0.27 + 0.11 * fog);

        // Micro frost crystal shimmer
        frostedCol += (grain - 0.5) * 0.028 * fog;
        frostedCol += (fineGrain - 0.5) * 0.014 * fog;

        // Natural wet condensation meniscus glistening along wiped edges + subtle fingertip streak sheen
        float baseRim = smoothstep(0.06, 0.32, mask) * (1.0 - smoothstep(0.36, 0.74, mask));
        float wetSheen = clamp(baseRim * 0.42 + wetRimMask * 0.55, 0.0, 1.0);
        frostedCol += vec3(0.24, 0.32, 0.42) * wetSheen * 0.48;
        frostedCol += vec3(0.14, 0.20, 0.28) * fingerRidge * 0.22;

        // Live sliding water droplet specular glint (crisp icy-gold glass bead reflection)
        vec3 beadCol = mix(blurred * 1.38 + vec3(0.24, 0.34, 0.46), vec3(0.95, 0.98, 1.0), beadHighlight * 0.55);
        frostedCol = mix(frostedCol, beadCol, clamp(beadHighlight * 0.82, 0.0, 0.85));

        // Subtle diagonal window glass reflection glint
        float diag = vUv.x * 0.72 + vUv.y * 0.36;
        float sweep = exp(-pow((diag - uSheen) / 0.16, 2.0)) * 0.095;
        frostedCol += vec3(0.86, 0.93, 1.0) * sweep * max(fog, wetSheen * 0.5);

        gl_FragColor = vec4(frostedCol, finalAlpha);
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

  // Auto-refog queue: every wiped stroke starts gently re-condensing back to base fog after 3.0s!
  const wipeTrail = []
  // Physical sliding gravity water beads spawned occasionally along wiped condensation rims
  const droplets = []
  let wetDirty = false
  let fogDirty = false
  let wetFadeAccum = 0
  let refogAccum = 0

  function syncViewport(camera, aspect, portraitFactor, pixelW, pixelH) {
    material.uniforms.uResolution.value.set(pixelW, pixelH)
    const nextPortrait = aspect < 0.85
    if (nextPortrait !== isPortrait) {
      isPortrait = nextPortrait
      wipeTrail.length = 0
      droplets.length = 0
      rebuildMasks(latestBlessing)
      openTex.needsUpdate = true
      finaleTex.needsUpdate = true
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
    material.uniforms.uMask.value = mode === 'opening' ? openTex : finaleTex
    lastWipePt = null
  }

  function updateBlessing(nextBlessing) {
    latestBlessing = nextBlessing
    wipeTrail.length = 0
    droplets.length = 0
    rebuildMasks(nextBlessing)
    openTex.needsUpdate = true
    finaleTex.needsUpdate = true
    wetTex.needsUpdate = true
  }

  function resetFinaleFog(nextBlessing) {
    if (nextBlessing) latestBlessing = nextBlessing
    wipeTrail.length = 0
    droplets.length = 0
    paintFogMask(finaleBaseCanvas, 'finale', latestBlessing, isPortrait)
    finaleCanvas.width = finaleBaseCanvas.width
    finaleCanvas.height = finaleBaseCanvas.height
    const fctx = finaleCanvas.getContext('2d')
    fctx.clearRect(0, 0, finaleCanvas.width, finaleCanvas.height)
    fctx.drawImage(finaleBaseCanvas, 0, 0)
    initWetCanvas()
    finaleTex.needsUpdate = true
    wetTex.needsUpdate = true
    lastWipePt = null
  }

  function spawnSlidingDroplet(x, y) {
    if (droplets.length >= 14) return
    const scale = isPortrait ? 0.88 : 1.0
    droplets.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y + 14 + Math.random() * 14,
      r: (3.2 + Math.random() * 2.6) * scale,
      vy: 0,
      maxVy: (42 + Math.random() * 58) * scale,
      waitLeft: 0.18 + Math.random() * 0.36, // brief realistic surface-tension pause before sliding!
      life: 0,
      maxLife: 2.1 + Math.random() * 2.0,
      wobbleSeed: Math.random() * Math.PI * 2
    })
  }

  /**
   * Tactile fingertip pad wipe using pre-baked organic fingertip stamp (ZERO ctx.filter lag, 60 FPS on mobile!),
   * with pushed wet rim, occasional sliding water beads, and automatic 3-second gentle re-condensation!
   */
  function wipeAtUv(u, v, isStart = false, speedNorm = 0.35) {
    if (activeMode !== 'finale') return
    const fctx = finaleCanvas.getContext('2d')
    const wctx = wetCanvas.getContext('2d')
    const fw = finaleCanvas.width
    const fh = finaleCanvas.height
    const sx = wetCanvas.width / fw
    const sy = wetCanvas.height / fh

    const x = u * fw
    const y = (1 - v) * fh
    const baseR = (isPortrait ? 38 : 42) - speedNorm * 7

    fctx.save()
    fctx.globalCompositeOperation = 'destination-out'

    if (isStart || !lastWipePt) {
      fctx.save()
      fctx.translate(x, y)
      fctx.rotate(-0.2)
      fctx.drawImage(fingerStamp, -baseR, -baseR * 1.12, baseR * 2, baseR * 2.24)
      fctx.restore()

      // Push subtle wet condensation ring onto wetCanvas (R channel)
      wctx.save()
      wctx.globalCompositeOperation = 'lighter'
      wctx.strokeStyle = 'rgba(145, 0, 36, 0.42)'
      wctx.lineWidth = Math.max(4, baseR * 0.28 * sx)
      wctx.beginPath()
      wctx.ellipse(x * sx, y * sy, baseR * 0.88 * sx, baseR * 1.02 * sy, -0.2, 0, Math.PI * 2)
      wctx.stroke()
      wctx.restore()

      wipeTrail.push({ x, y, r: baseR * 1.25, born: clockNow, prog: 0 })
      wipeDistAccum = 0
    } else {
      const dx = x - lastWipePt.x
      const dy = y - lastWipePt.y
      const segLen = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      const nx = segLen > 0.5 ? -dy / segLen : 0
      const ny = segLen > 0.5 ? dx / segLen : 1

      // Stamp organic fingertip along the stroke (ultra-fast drawImage, zero CPU blur!)
      const stampSteps = Math.max(1, Math.min(10, Math.ceil(segLen / (baseR * 0.34))))
      for (let i = 1; i <= stampSteps; i++) {
        const k = i / stampSteps
        const px = lastWipePt.x + dx * k
        const py = lastWipePt.y + dy * k
        fctx.save()
        fctx.translate(px, py)
        fctx.rotate(angle)
        fctx.drawImage(fingerStamp, -baseR * 1.05, -baseR * 0.92, baseR * 2.1, baseR * 1.84)
        fctx.restore()
      }

      // Pushed-aside wet water film along both outer rims of the finger path (R = rim, B = ridge sheen)
      wctx.save()
      wctx.globalCompositeOperation = 'lighter'
      wctx.lineCap = 'round'
      wctx.strokeStyle = 'rgba(138, 0, 30, 0.32)'
      wctx.lineWidth = Math.max(3.5, baseR * 0.28 * sx)
      for (const side of [-0.78, 0.78]) {
        const ox = nx * baseR * side * sx
        const oy = ny * baseR * side * sy
        wctx.beginPath()
        wctx.moveTo(lastWipePt.x * sx + ox, lastWipePt.y * sy + oy)
        wctx.lineTo(x * sx + ox, y * sy + oy)
        wctx.stroke()
      }
      wctx.strokeStyle = 'rgba(0, 0, 96, 0.22)'
      wctx.lineWidth = Math.max(2, baseR * 0.16 * sx)
      wctx.beginPath()
      wctx.moveTo(lastWipePt.x * sx, lastWipePt.y * sy)
      wctx.lineTo(x * sx, y * sy)
      wctx.stroke()
      wctx.restore()

      // Register compact refog nodes along stroke (starts gentle re-condensation after 3.0s)
      const trailSteps = Math.max(1, Math.min(4, Math.ceil(segLen / 42)))
      for (let i = 1; i <= trailSteps; i++) {
        const k = i / trailSteps
        wipeTrail.push({
          x: lastWipePt.x + dx * k,
          y: lastWipePt.y + dy * k,
          r: baseR * 1.32,
          born: clockNow,
          prog: 0
        })
      }
      if (wipeTrail.length > 180) {
        wipeTrail.splice(0, wipeTrail.length - 180)
      }

      // Occasionally bead up a realistic gravity droplet along the wiped condensation rim!
      wipeDistAccum += segLen
      if (wipeDistAccum > 58) {
        wipeDistAccum = 0
        if (Math.random() < 0.68) {
          spawnSlidingDroplet(x, y)
        }
      }
    }

    fctx.restore()

    lastWipePt = { x, y }
    fogDirty = true
    wetDirty = true
  }

  function endWipe() {
    lastWipePt = null
    wipeDistAccum = 0
  }

  /**
   * Per-frame physics tick:
   * 1. Animates live gravity water beads sliding down the cold frosted pane.
   * 2. Gently re-condenses wiped regions back toward finaleBaseCanvas starting 3.0s after wiping!
   */
  function tick(dt, elapsed) {
    clockNow = elapsed
    if (activeMode !== 'finale') return

    const fw = finaleCanvas.width
    const fh = finaleCanvas.height
    const ww = wetCanvas.width
    const wh = wetCanvas.height
    const sx = ww / fw
    const sy = wh / fh
    const fctx = finaleCanvas.getContext('2d')
    const wctx = wetCanvas.getContext('2d')

    // 1. Fast clean wet-film & droplet-head decay so sliding beads sparkle at the head without white streaks!
    wetFadeAccum += dt
    if (wetFadeAccum > 0.04 && (droplets.length > 0 || wipeTrail.length > 0 || wetDirty)) {
      const fadeAlpha = Math.min(0.42, wetFadeAccum * 1.45)
      wctx.save()
      wctx.globalCompositeOperation = 'source-over'
      wctx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha.toFixed(3)})`
      wctx.fillRect(0, 0, ww, wh)
      wctx.restore()
      wetFadeAccum = 0
      wetDirty = true
    }

    // 2. Live sliding water droplets physics
    if (droplets.length > 0) {
      fctx.save()
      fctx.globalCompositeOperation = 'destination-out'
      fctx.lineCap = 'round'

      wctx.save()
      wctx.globalCompositeOperation = 'lighter'

      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i]
        d.life += dt
        const prevX = d.x
        const prevY = d.y

        if (d.waitLeft > 0) {
          d.waitLeft -= dt
        } else {
          // Gravity acceleration with slight glass surface-tension wobble
          d.vy = Math.min(d.maxVy, d.vy + 115 * dt)
          const wobble = Math.sin(d.life * 6.5 + d.wobbleSeed) * 14
          d.x += wobble * dt
          d.y += d.vy * dt

          // Carve delicate wet tear-track through the frost using fast stamp (zero ctx.filter!)
          const dr = d.r * 1.25
          fctx.drawImage(dropletStamp, d.x - dr, d.y - dr, dr * 2, dr * 2)

          // Enqueue droplet track for gentle 3s auto-refog too
          if (Math.random() < 0.28 && wipeTrail.length < 180) {
            wipeTrail.push({ x: d.x, y: d.y, r: d.r * 4.5, born: clockNow, prog: 0 })
          }
          fogDirty = true
        }

        // Paint crisp delicate crystal teardrop bead head on wetCanvas (G = specular lens, R = tiny rim)
        const bx = d.x * sx
        const by = d.y * sy
        const br = Math.max(1.8, d.r * sx * 0.78)
        const bg = wctx.createRadialGradient(bx - br * 0.12, by + br * 0.22, 0, bx, by, br * 1.35)
        bg.addColorStop(0.0, 'rgba(85, 245, 35, 0.92)')
        bg.addColorStop(0.55, 'rgba(60, 155, 20, 0.48)')
        bg.addColorStop(1.0, 'rgba(0, 0, 0, 0)')
        wctx.fillStyle = bg
        wctx.beginPath()
        wctx.ellipse(bx, by, br * 1.0, br * 1.32, 0, 0, Math.PI * 2)
        wctx.fill()
        wetDirty = true

        // Gradually shrink bead as it leaves moisture along the trail
        d.r *= Math.pow(0.92, dt)
        if (d.life >= d.maxLife || d.y > fh + 16 || d.r < 1.1) {
          droplets.splice(i, 1)
        }
      }

      fctx.filter = 'none'
      fctx.restore()
      wctx.restore()
    }

    // 3. Automatic gentle re-condensation (~3.0s after wiping, throttled to ~16Hz for silky 60fps on mobile!)
    refogAccum += dt
    if (wipeTrail.length > 0 && refogAccum >= 0.06) {
      const rDt = refogAccum
      refogAccum = 0
      let anyRefogged = false
      fctx.save()
      fctx.globalCompositeOperation = 'source-over'

      for (let i = wipeTrail.length - 1; i >= 0; i--) {
        const item = wipeTrail[i]
        const age = clockNow - item.born
        if (age < 3.0) continue

        // Smooth organic re-condensation over ~5 seconds after the 3.0s clear pause
        const stepAlpha = Math.min(0.22, rDt * 0.36)
        item.prog += stepAlpha
        const r = item.r
        const x0 = Math.max(0, Math.floor(item.x - r))
        const y0 = Math.max(0, Math.floor(item.y - r))
        const x1 = Math.min(fw, Math.ceil(item.x + r))
        const y1 = Math.min(fh, Math.ceil(item.y + r))
        const bw = x1 - x0
        const bh = y1 - y0

        if (bw > 2 && bh > 2) {
          fctx.save()
          fctx.beginPath()
          fctx.arc(item.x, item.y, r, 0, Math.PI * 2)
          fctx.clip()
          fctx.globalAlpha = stepAlpha
          fctx.drawImage(finaleBaseCanvas, x0, y0, bw, bh, x0, y0, bw, bh)
          fctx.restore()
          anyRefogged = true
        }

        if (item.prog >= 2.2 || age > 9.5) {
          if (bw > 2 && bh > 2) {
            fctx.save()
            fctx.beginPath()
            fctx.arc(item.x, item.y, r, 0, Math.PI * 2)
            fctx.clip()
            fctx.globalAlpha = 0.65
            fctx.drawImage(finaleBaseCanvas, x0, y0, bw, bh, x0, y0, bw, bh)
            fctx.restore()
          }
          wipeTrail.splice(i, 1)
        }
      }

      fctx.restore()
      if (anyRefogged) fogDirty = true
    }

    if (fogDirty) {
      finaleTex.needsUpdate = true
      fogDirty = false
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
    updateBlessing,
    resetFinaleFog,
    wipeAtUv,
    endWipe,
    tick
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
