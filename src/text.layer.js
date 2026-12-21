import * as THREE from 'three'

const FONT_STACK = '"CalligraphySC", "STXingkai", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif'
const SUB_FONT_STACK = '"CalligraphySC", "Kaiti SC", "STKaiti", "Songti SC", "PingFang SC", serif'

export const DEFAULT_BLESSING = {
  open: '冬至快乐',
  openSub: 'Winter Solstice',
  mid: '岁寒有梅 · 长夜有灯',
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
    mid: clean('mid', DEFAULT_BLESSING.mid, 18),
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
  ctx.shadowColor = 'rgba(255, 224, 152, 0.78)'
  ctx.shadowBlur = 14
  ctx.beginPath()
  const midX = (x1 + x2) * 0.5
  ctx.moveTo(x1, y)
  ctx.quadraticCurveTo(midX, y - 9, x2, y + 2)
  ctx.stroke()
  ctx.restore()
}

/**
 * Custom Frosted-Glass Calligraphy ShaderMaterial:
 * - Zero rectangular box edges; 100% transparent outside lettering
 * - Smooth organic left-to-right frosted-glass wipe reveal (`uReveal`) with a luminous golden-ice spark frontier!
 * - Diagonal specular glass sheen (`uSweep`) gliding across the strokes
 * - View-angle Fresnel crystal shimmer so lettering feels inscribed onto invisible 3D spatial glass panes!
 */
export function createGlassTextMaterial(texture, initialOpacity = 1.0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uOpacity: { value: initialOpacity },
      uReveal: { value: 1.0 },     // 0 -> 1 organic frost-to-light brush wipe
      uSweep: { value: -0.6 },     // diagonal glass reflection band (-0.6 -> 1.8)
      uTime: { value: 0.0 },
      uTint: { value: new THREE.Color(0xfff4d6) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uReveal;
      uniform float uSweep;
      uniform float uTime;
      uniform vec3 uTint;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.005 || uOpacity < 0.005 || uReveal < 0.005) discard;

        // Organic diagonal frosted-glass brush wipe coordinate
        float frostNoise = noise(vUv * vec2(16.0, 9.0) + vec2(0.0, uTime * 0.15)) * 0.14;
        float wipeCoord = vUv.x * 0.86 + (1.0 - vUv.y) * 0.14 + frostNoise - 0.07;
        float revealPos = mix(-0.18, 1.24, uReveal);
        float revealed = 1.0 - smoothstep(revealPos - 0.16, revealPos + 0.04, wipeCoord);

        // Luminous golden-ice crystallization frontier right along the revealing edge
        float frontier = exp(-pow((wipeCoord - (revealPos - 0.04)) / 0.075, 2.0)) * step(0.02, uReveal) * step(uReveal, 0.98);

        // Diagonal specular sheen sweeping across the spatial glass lettering
        float diag = vUv.x * 0.78 + vUv.y * 0.34;
        float sheen = exp(-pow((diag - uSweep) / 0.09, 2.0)) * 0.62;

        // Subtle view-angle glass reflection & gentle ice-blue rim sparkle
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.2);
        float twinkle = 0.95 + 0.05 * sin(uTime * 2.4 + vUv.x * 9.0);

        vec3 col = tex.rgb * twinkle;
        // Add frosted crystal specular & golden writing frontier
        col += vec3(0.74, 0.90, 1.0) * fresnel * 0.32;
        col += vec3(1.0, 0.95, 0.80) * sheen;
        col += uTint * frontier * 1.15;

        float alpha = tex.a * revealed * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  })
}

/**
 * 1. Opening Foreground Spatial-Glass Lettering ("冬至快乐 / Winter Solstice")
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

  const mainSize = title.length <= 4 ? 176 : title.length <= 6 ? 142 : 112
  ctx.font = `400 ${mainSize}px ${FONT_STACK}`

  // Crisp frost-etched outer glow & depth shadow
  ctx.save()
  ctx.lineWidth = 8
  ctx.strokeStyle = 'rgba(12, 26, 66, 0.52)'
  ctx.lineJoin = 'round'
  ctx.strokeText(title, w * 0.5, h * 0.44)
  ctx.restore()

  ctx.save()
  const grad = ctx.createLinearGradient(0, h * 0.24, 0, h * 0.62)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.5, '#ffebbc')
  grad.addColorStop(1, '#c3e2ff')
  ctx.fillStyle = grad
  ctx.shadowColor = 'rgba(255, 224, 152, 0.92)'
  ctx.shadowBlur = 30
  ctx.fillText(title, w * 0.5, h * 0.44)
  ctx.restore()

  ctx.save()
  ctx.font = `italic 400 50px Georgia, "Times New Roman", serif`
  ctx.fillStyle = 'rgba(232, 244, 255, 0.94)'
  ctx.shadowColor = 'rgba(140, 205, 255, 0.85)'
  ctx.shadowBlur = 18
  ctx.fillText(eng, w * 0.5, h * 0.70)
  ctx.restore()

  drawFourPointStar(ctx, w * 0.16, h * 0.30, 17, '#ffe59e', 0.95)
  drawFourPointStar(ctx, w * 0.84, h * 0.26, 14, '#bfe2ff', 0.90)
  drawFourPointStar(ctx, w * 0.80, h * 0.68, 11, '#ffd485', 0.85)
}

/**
 * 2. Mid-Flight Spatial-Glass Poetry ("岁寒有梅 · 长夜有灯")
 * Hidden in side perspective until Camera 2 swoops upward around the plum tree!
 */
export function renderMidTextCanvas(canvas, blessing) {
  const w = 1280
  const h = 420
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  const line = blessing.mid || DEFAULT_BLESSING.mid

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const size = line.length <= 10 ? 112 : 88
  ctx.font = `400 ${size}px ${FONT_STACK}`

  ctx.save()
  ctx.lineWidth = 7
  ctx.strokeStyle = 'rgba(10, 22, 56, 0.55)'
  ctx.lineJoin = 'round'
  ctx.strokeText(line, w * 0.5, h * 0.46)
  ctx.restore()

  ctx.save()
  const grad = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.68)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.55, '#d8eeff')
  grad.addColorStop(1, '#ffe4aa')
  ctx.fillStyle = grad
  ctx.shadowColor = 'rgba(150, 212, 255, 0.90)'
  ctx.shadowBlur = 26
  ctx.fillText(line, w * 0.5, h * 0.46)
  ctx.restore()

  drawChalkUnderline(ctx, w * 0.28, h * 0.72, w * 0.72, 'rgba(190, 226, 255, 0.65)')
  drawFourPointStar(ctx, w * 0.14, h * 0.34, 15, '#ffe8a8', 0.92)
  drawFourPointStar(ctx, w * 0.86, h * 0.54, 14, '#c4e6ff', 0.90)
}

/**
 * 3. Grand Finale Panoramic Spatial-Glass Blessing ("冬至安康 / 长夜有灯，岁寒有你")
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

  const mainSize = main.length <= 4 ? 220 : main.length <= 7 ? 172 : main.length <= 10 ? 136 : 110
  ctx.font = `400 ${mainSize}px ${FONT_STACK}`

  ctx.save()
  ctx.lineWidth = 10
  ctx.strokeStyle = 'rgba(12, 24, 62, 0.56)'
  ctx.lineJoin = 'round'
  ctx.strokeText(main, w * 0.5, h * 0.37)
  ctx.restore()

  ctx.save()
  const grad = ctx.createLinearGradient(0, h * 0.15, 0, h * 0.57)
  grad.addColorStop(0, '#fffef8')
  grad.addColorStop(0.48, '#ffe9ae')
  grad.addColorStop(1, '#fabf7d')
  ctx.fillStyle = grad
  ctx.shadowColor = 'rgba(255, 214, 130, 0.95)'
  ctx.shadowBlur = 34
  ctx.fillText(main, w * 0.5, h * 0.37)
  ctx.restore()

  drawChalkUnderline(ctx, w * 0.29, h * 0.56, w * 0.71, 'rgba(255, 226, 158, 0.72)')

  if (sub) {
    const subSize = sub.length <= 12 ? 72 : sub.length <= 18 ? 58 : 48
    ctx.save()
    ctx.font = `400 ${subSize}px ${SUB_FONT_STACK}`
    ctx.fillStyle = 'rgba(246, 250, 255, 0.96)'
    ctx.shadowColor = 'rgba(135, 198, 255, 0.88)'
    ctx.shadowBlur = 22
    ctx.fillText(sub, w * 0.5, h * 0.69)
    ctx.restore()
  }

  if (from) {
    ctx.save()
    ctx.font = `400 48px ${SUB_FONT_STACK}`
    ctx.fillStyle = 'rgba(255, 232, 180, 0.95)'
    ctx.shadowColor = 'rgba(10, 22, 56, 0.85)'
    ctx.shadowBlur = 14
    ctx.fillText(`—— ${from}`, w * 0.5, h * 0.85)
    ctx.restore()
  }

  drawFourPointStar(ctx, w * 0.14, h * 0.24, 22, '#ffe8a6', 0.95)
  drawFourPointStar(ctx, w * 0.86, h * 0.28, 19, '#c2e4ff', 0.92)
  drawFourPointStar(ctx, w * 0.20, h * 0.68, 13, '#ffb3b8', 0.85)
  drawFourPointStar(ctx, w * 0.82, h * 0.66, 15, '#ffe39c', 0.88)
}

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

  drawFourPointStar(ctx, 204, 42, 11, '#ffd485', 0.92)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function createTextLayerPair(blessing) {
  const openCanvas = document.createElement('canvas')
  const midCanvas = document.createElement('canvas')
  const finaleCanvas = document.createElement('canvas')
  renderOpeningTextCanvas(openCanvas, blessing)
  renderMidTextCanvas(midCanvas, blessing)
  renderFinaleTextCanvas(finaleCanvas, blessing)

  const makeTex = (c) => {
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    tex.needsUpdate = true
    return tex
  }

  const openTexture = makeTex(openCanvas)
  const midTexture = makeTex(midCanvas)
  const finaleTexture = makeTex(finaleCanvas)

  return {
    openTexture,
    midTexture,
    finaleTexture,
    update(nextBlessing) {
      renderOpeningTextCanvas(openCanvas, nextBlessing)
      renderMidTextCanvas(midCanvas, nextBlessing)
      renderFinaleTextCanvas(finaleCanvas, nextBlessing)
      openTexture.needsUpdate = true
      midTexture.needsUpdate = true
      finaleTexture.needsUpdate = true
    }
  }
}
