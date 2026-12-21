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
  open: '冬至大如年',
  main: '人间小团圆',
  sub: '岁岁常欢愉'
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

  const base = ctx.createRadialGradient(w * 0.56, h * 0.52, w * 0.1, w * 0.45, h * 0.5, w * 0.86)
  base.addColorStop(0.0, 'rgba(255, 255, 255, 0.80)')
  base.addColorStop(0.55, 'rgba(255, 255, 255, 0.90)')
  base.addColorStop(1.0, 'rgba(255, 255, 255, 0.97)')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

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

export function paintFogMask(canvas, mode, isPortrait = false) {
  const w = isPortrait ? 768 : 1280
  const h = isPortrait ? 1366 : 720
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  paintFogMaskBase(ctx, w, h, mode === 'opening' ? 20261221 : 20261222)
  carveOrganicTreeClearing(ctx, w, h, isPortrait)

  if (isPortrait) {
    if (mode === 'opening') {
      carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(0, 2), w * 0.35, h * 0.20, 114, -0.065)
      carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(2), w * 0.54, h * 0.292, 104, -0.03)
      carveSubtleDroplets(ctx, [
        { x: w * 0.28, y: h * 0.24, len: h * 0.048, w: 4.5, dx: -1 },
        { x: w * 0.67, y: h * 0.326, len: h * 0.055, w: 4.2, dx: 1 }
      ])
    } else {
      carveCleanFingerText(ctx, DEFAULT_BLESSING.main, w * 0.45, h * 0.20, 96, -0.045)
      carveCleanFingerText(ctx, DEFAULT_BLESSING.sub, w * 0.45, h * 0.282, 74, -0.022)
      carveDelicateHeart(ctx, w * 0.78, h * 0.16, 18, 0.16)
      carveSubtleDroplets(ctx, [
        { x: w * 0.29, y: h * 0.24, len: h * 0.052, w: 4.4, dx: -1 },
        { x: w * 0.62, y: h * 0.318, len: h * 0.045, w: 4.0, dx: 1 }
      ])
    }
    return
  }

  // Landscape 16:9
  if (mode === 'opening') {
    carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(0, 2), w * 0.23, h * 0.24, 114, -0.065)
    carveCleanFingerText(ctx, DEFAULT_BLESSING.open.slice(2), w * 0.335, h * 0.378, 102, -0.03)
    carveSubtleDroplets(ctx, [
      { x: w * 0.185, y: h * 0.295, len: h * 0.072, w: 4.4, dx: -1 },
      { x: w * 0.425, y: h * 0.42, len: h * 0.075, w: 4.2, dx: 1 }
    ])
  } else {
    carveCleanFingerText(ctx, DEFAULT_BLESSING.main, w * 0.285, h * 0.242, 96, -0.048)
    carveCleanFingerText(ctx, DEFAULT_BLESSING.sub, w * 0.31, h * 0.372, 74, -0.022)
    carveDelicateHeart(ctx, w * 0.485, h * 0.165, 18, 0.16)
    carveSubtleDroplets(ctx, [
      { x: w * 0.175, y: h * 0.292, len: h * 0.075, w: 4.4, dx: -1 },
      { x: w * 0.415, y: h * 0.415, len: h * 0.062, w: 4.0, dx: 1 }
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
        float baseMask = texture2D(uBaseMask, vUv).a;
        float userWipe = texture2D(uWipeMask, vUv).a * uWipeEnable;
        float mask = baseMask * (1.0 - userWipe);

        vec3 wetData = texture2D(uWetMap, vUv).rgb * uWipeEnable;
        float wetRimMask = wetData.r;
        float beadHighlight = wetData.g;
        float fingerRidge = wetData.b;

        float fog = smoothstep(0.025, 0.92, mask);
        float dropletAlpha = clamp(beadHighlight * 0.72 + wetRimMask * 0.22 * (1.0 - fog), 0.0, 0.78);
        float finalAlpha = max(fog, dropletAlpha) * uOpacity;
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
