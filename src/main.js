import './style.css'
import * as THREE from 'three'
import gsap from 'gsap'
import { LAYER_DEFS } from './layers.config.js'
import { createCameraTour } from './camera.tour.js'
import {
  readBlessingFromUrl,
  buildShareUrl,
  createFrostedWindowGlass,
  createMeowTexture
} from './window.glass.js'
import { loadTextureWithMirrors, prefetchAudioBlob } from './cdn.js'
import {
  warmSfx,
  setSfxEnabled,
  playWhoosh,
  playGlassChime,
  playMeow,
  playWarmSparkle
} from './sfx.js'

const $ = (sel) => document.querySelector(sel)
const isMobile = /Mobi|Android|iPhone|iPad|MicroMessenger/i.test(navigator.userAgent) || window.innerWidth < 768

// Prevent duplicate mount when multiple CDN mirrors resolve concurrently
const SHOULD_MOUNT = !window.__winterSolsticeMounted
if (SHOULD_MOUNT) window.__winterSolsticeMounted = true

let currentBlessing = readBlessingFromUrl()
document.title = `${currentBlessing.open} · 起雾玻璃窗里的冬夜`

let toastTimer = null
function showToast(text, duration = 2600) {
  const el = $('#toast')
  if (!el) return
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), duration)
}

// ---------- Zero-Bloom High-Luminance Procedural Painterly Sprites (Rock-Solid 60 FPS on Mobile!) ----------

function makeSoftDiscTexture(stops, size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  for (const [offset, color] of stops) g.addColorStop(offset, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Hand-painted cozy yellow 5-point star sticker (1:1 homage to Mental Canvas reference f_03 & f_14!)
 */
function makeYellowStarTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const cx = size / 2
  const cy = size / 2

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.48)
  glow.addColorStop(0, 'rgba(255, 246, 175, 0.85)')
  glow.addColorStop(0.45, 'rgba(255, 224, 118, 0.25)')
  glow.addColorStop(1, 'rgba(255, 210, 90, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(cx, cy)
  ctx.fillStyle = '#fff5a8'
  ctx.shadowColor = 'rgba(255, 232, 128, 0.95)'
  ctx.shadowBlur = 12
  ctx.beginPath()
  const outer = size * 0.28
  const inner = size * 0.13
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeStarFlareTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  g.addColorStop(0.0, 'rgba(255,255,255,1)')
  g.addColorStop(0.24, 'rgba(255,244,205,0.78)')
  g.addColorStop(0.58, 'rgba(255,215,140,0.18)')
  g.addColorStop(1.0, 'rgba(255,200,120,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(r, r)
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 0.84, r * 0.07, (i * Math.PI) / 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeCrystalSnowflakeTexture(variant = 0, size = 192) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const cx = size / 2
  const cy = size / 2
  const R = size * 0.40

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.12)
  halo.addColorStop(0, 'rgba(232, 246, 255, 0.30)')
  halo.addColorStop(0.6, 'rgba(180, 220, 255, 0.08)')
  halo.addColorStop(1, 'rgba(180, 220, 255, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = 'rgba(242, 249, 255, 0.94)'
  ctx.fillStyle = 'rgba(248, 252, 255, 0.92)'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgba(165, 218, 255, 0.85)'
  ctx.shadowBlur = 10

  for (let k = 0; k < 6; k++) {
    ctx.save()
    ctx.rotate((k * Math.PI) / 3)
    ctx.lineWidth = variant === 1 ? 3.2 : 3.8
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -R)
    ctx.stroke()

    const branches = variant === 0 ? [0.36, 0.64, 0.84] : variant === 1 ? [0.42, 0.72] : [0.32, 0.58, 0.80]
    branches.forEach((f, idx) => {
      const y = -R * f
      const len = R * (0.28 - idx * 0.055)
      ctx.lineWidth = 2.6 - idx * 0.35
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(-len * 0.82, y - len * 0.56)
      ctx.moveTo(0, y)
      ctx.lineTo(len * 0.82, y - len * 0.56)
      ctx.stroke()
    })

    ctx.beginPath()
    ctx.arc(0, -R, variant === 2 ? 4.2 : 3.0, 0, Math.PI * 2)
    ctx.fill()

    if (variant !== 1) {
      const ir = R * 0.28
      ctx.lineWidth = 2.0
      ctx.beginPath()
      ctx.moveTo(0, -ir)
      ctx.lineTo(ir * Math.sin(Math.PI / 3), -ir * Math.cos(Math.PI / 3))
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.beginPath()
  ctx.arc(0, 0, 5.0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeHeartTexture(size = 96) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.save()
  ctx.translate(size * 0.5, size * 0.54)
  ctx.scale(size / 64, size / 64)
  ctx.shadowColor = 'rgba(255, 118, 138, 0.85)'
  ctx.shadowBlur = 10
  ctx.fillStyle = '#ff7b8e'
  ctx.strokeStyle = '#fff3e8'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(0, 14)
  ctx.bezierCurveTo(-22, 0, -24, -18, -10, -20)
  ctx.bezierCurveTo(-3, -21, 0, -14, 0, -11)
  ctx.bezierCurveTo(0, -14, 3, -21, 10, -20)
  ctx.bezierCurveTo(24, -18, 22, 0, 0, 14)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeUtilityPoleTexture() {
  const w = 1024
  const h = 1024
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  ctx.save()
  ctx.shadowColor = 'rgba(6, 14, 38, 0.65)'
  ctx.shadowBlur = 14
  ctx.fillStyle = 'rgba(12, 22, 48, 0.82)'
  ctx.beginPath()
  ctx.moveTo(270, 120)
  ctx.lineTo(294, 120)
  ctx.lineTo(310, 1000)
  ctx.lineTo(258, 1000)
  ctx.closePath()
  ctx.fill()
  ctx.fillRect(162, 208, 240, 16)
  ctx.fillRect(188, 294, 190, 13)

  ctx.fillStyle = 'rgba(182, 206, 238, 0.34)'
  ctx.fillRect(166, 203, 232, 4.5)
  ctx.fillRect(192, 290, 182, 4)

  const drawWire = (x0, y0, cx, cy, x1, y1, lw) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, 'rgba(16, 28, 58, 0.68)')
    g.addColorStop(0.65, 'rgba(24, 42, 82, 0.38)')
    g.addColorStop(1, 'rgba(24, 42, 82, 0.0)')
    ctx.strokeStyle = g
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }
  drawWire(176, 202, 0, 260, -20, 240, 3.0)
  drawWire(226, 202, 580, 338, 1010, 220, 2.8)
  drawWire(336, 202, 640, 322, 1010, 260, 2.4)
  drawWire(384, 202, 680, 362, 1010, 315, 2.0)
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Delicate gossamer 3D golden light ribbon swirling gracefully around the tree
 * (Lighter & silkier than V2 so it enhances the snowy branches like Mental Canvas f_03!)
 */
function createTreeLightRibbon() {
  const pts = []
  const steps = 100
  const turns = 3.75
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const angle = t * Math.PI * 2 * turns - 0.8
    const y = -2.25 + t * 6.3
    const radius = 2.62 * (1 - t * 0.86) + 0.16
    pts.push(
      new THREE.Vector3(
        2.18 + Math.cos(angle) * radius,
        y,
        -0.78 + Math.sin(angle) * radius * 0.56
      )
    )
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  const geo = new THREE.TubeGeometry(curve, 140, 0.036, 6, false)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      void main() {
        float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
        float p1 = pow(0.5 + 0.5 * sin(vUv.x * 24.0 - uTime * 3.1), 3.0);
        float p2 = pow(0.5 + 0.5 * sin(vUv.x * 10.0 - uTime * 1.8 + 1.2), 4.0);
        float cyl = pow(abs(vNormalV.z), 0.7);
        vec3 col = mix(vec3(1.0, 0.76, 0.34), vec3(1.0, 0.96, 0.80), p2);
        float alpha = ends * (0.24 + 0.44 * p1 + 0.38 * p2) * cyl * 0.68;
        gl_FragColor = vec4(col, alpha);
      }
    `
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.renderOrder = 12
  return mesh
}

// ---------- Audio Management (Zero Boot Block + Multi-CDN Memory Blob Cache) ----------
const bgm = $('#bgm')
const soundBtn = $('#btn-sound')
let audioWanted = false
let bgmBlobUrl = null
let bgmUsingBlob = false

function syncSoundUi() {
  if (!soundBtn || !bgm) return
  soundBtn.setAttribute('aria-pressed', String(!bgm.paused && !bgm.ended))
}

function switchToBlob(url) {
  if (!bgm || bgmUsingBlob) return
  bgmUsingBlob = true
  const wasPlaying = !bgm.paused
  const curTime = bgm.currentTime || 0
  bgm.src = url
  bgm.load()
  if (wasPlaying || audioWanted) {
    const resume = () => {
      if (curTime > 0.2 && curTime < (bgm.duration || 999) - 0.5) {
        try { bgm.currentTime = curTime } catch {}
      }
      bgm.play()?.then(syncSoundUi).catch(syncSoundUi)
    }
    if (bgm.readyState >= 1) resume()
    else bgm.addEventListener('loadedmetadata', resume, { once: true })
  }
}

function startBgmPrefetch() {
  prefetchAudioBlob('./assets/bgm_winter.mp3')
    .then((blobUrl) => {
      if (!blobUrl) return
      bgmBlobUrl = blobUrl
      const fullyBuffered =
        bgm.readyState >= 4 &&
        bgm.buffered.length > 0 &&
        bgm.duration > 0 &&
        bgm.buffered.end(bgm.buffered.length - 1) >= bgm.duration - 1
      if (!audioWanted || !fullyBuffered) switchToBlob(blobUrl)
    })
    .catch(() => {})
}

if (bgm) {
  bgm.volume = 0.54
  for (const ev of ['playing', 'pause', 'error']) bgm.addEventListener(ev, syncSoundUi)
  bgm.addEventListener('ended', () => {
    if (audioWanted) {
      bgm.currentTime = 0
      bgm.play()?.catch(syncSoundUi)
    }
  })
  for (const ev of ['stalled', 'waiting']) {
    bgm.addEventListener(ev, () => {
      if (bgmBlobUrl && !bgmUsingBlob) switchToBlob(bgmBlobUrl)
    })
  }
}

function playBgm() {
  audioWanted = true
  setSfxEnabled(true)
  warmSfx()
  bgm?.play()?.then(syncSoundUi).catch(syncSoundUi)
}

function toggleBgm() {
  if (!bgm) return
  if (bgm.paused) {
    audioWanted = true
    setSfxEnabled(true)
    warmSfx()
    bgm.play()?.then(syncSoundUi).catch(() => showToast('请再轻触一次开启音乐'))
  } else {
    audioWanted = false
    setSfxEnabled(false)
    bgm.pause()
    syncSoundUi()
  }
}

document.addEventListener('WeixinJSBridgeReady', () => {
  if (audioWanted && bgm && bgm.paused) bgm.play()?.then(syncSoundUi).catch(() => {})
})
document.addEventListener('visibilitychange', () => {
  if (!bgm) return
  if (document.hidden) {
    bgm.pause()
    setSfxEnabled(false)
  } else if (audioWanted) {
    setSfxEnabled(true)
    bgm.play()?.catch(() => {})
  }
})
soundBtn?.addEventListener('click', (e) => {
  e.stopPropagation()
  toggleBgm()
})

// ---------- Main Zero-Bloom 60-FPS Three.js Scene ----------
async function initScene() {
  await Promise.race([
    document.fonts?.load('400 48px CalligraphySC').catch(() => {}),
    new Promise((r) => setTimeout(r, 800))
  ])

  const wrap = $('#canvas-wrap')
  const width = window.innerWidth
  const height = window.innerHeight

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x07122c)
  scene.fog = new THREE.FogExp2(0x0a193d, 0.014)

  const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 70)

  // Direct single-pass WebGL rendering (ZERO EffectComposer/Bloom FBO passes -> silky 60 FPS on mobile WeChat!)
  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    powerPreference: 'high-performance',
    alpha: false
  })
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.45 : 1.75)
  renderer.setPixelRatio(dpr)
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  wrap.appendChild(renderer.domElement)

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)

  // Parallel multi-CDN loading of all 7 compact WebP layers
  const uniqueFiles = [...new Set(LAYER_DEFS.filter((d) => d.file).map((d) => d.file))]
  const loadedEntries = await Promise.all(
    uniqueFiles.map(async (file) => [file, await loadTextureWithMirrors(THREE, file, maxAniso)])
  )
  const textureMap = new Map(loadedEntries)

  const meshes = {}
  for (const def of LAYER_DEFS) {
    const map = textureMap.get(def.file)
    const geom = new THREE.PlaneGeometry(def.size[0], def.size[1])
    const mat = new THREE.MeshBasicMaterial({
      map,
      transparent: def.transparent,
      opacity: def.opacity,
      depthWrite: def.depthWrite,
      blending: def.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide
    })
    const mesh = new THREE.Mesh(geom, mat)
    mesh.position.set(...def.position)
    mesh.rotation.set(...def.rotation)
    mesh.renderOrder = def.renderOrder
    mesh.userData = { baseY: def.position[1], baseOpacity: def.opacity }
    scene.add(mesh)
    meshes[def.id] = mesh
  }

  // Authentic Frosted Winter Window Pane placed physically at z = 7.4!
  const frostedWindow = createFrostedWindowGlass(currentBlessing)
  scene.add(frostedWindow.mesh)

  // Midground atmospheric winter utility pole on far left
  const poleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: makeUtilityPoleTexture(),
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    })
  )
  poleMesh.position.set(-4.35, 0.95, -3.65)
  poleMesh.rotation.set(0, 0.12, 0)
  poleMesh.renderOrder = 3
  scene.add(poleMesh)

  // Gossamer 3D swirling golden light ribbon
  const treeRibbon = createTreeLightRibbon()
  scene.add(treeRibbon)

  // Vibrant bokeh orb, warm halo, star flare & cozy 5-point yellow star textures
  const bokehOrbTex = makeSoftDiscTexture([
    [0.0, 'rgba(255, 255, 255, 1.0)'],
    [0.24, 'rgba(255, 255, 255, 0.88)'],
    [0.52, 'rgba(255, 255, 255, 0.34)'],
    [0.82, 'rgba(255, 255, 255, 0.06)'],
    [1.0, 'rgba(255, 255, 255, 0.0)']
  ])
  const warmGlowTex = makeSoftDiscTexture([
    [0.0, 'rgba(255, 248, 222, 0.96)'],
    [0.20, 'rgba(255, 222, 148, 0.56)'],
    [0.48, 'rgba(255, 188, 96, 0.18)'],
    [0.78, 'rgba(255, 160, 72, 0.03)'],
    [1.0, 'rgba(255, 150, 60, 0.0)']
  ])
  const yellowStarTex = makeYellowStarTexture(128)
  const starFlareTex = makeStarFlareTexture(128)
  const snowDotTex = makeSoftDiscTexture([
    [0.0, 'rgba(255,255,255,1)'],
    [0.36, 'rgba(235,245,255,0.82)'],
    [0.74, 'rgba(180,215,255,0.22)'],
    [1.0, 'rgba(160,200,255,0)']
  ], 64)

  const makeSprite = (x, y, z, scale, opacity, tex, color = 0xffffff, additive = true) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
      })
    )
    sp.position.set(x, y, z)
    sp.scale.set(scale, scale, 1)
    sp.renderOrder = 14
    sp.userData = { baseScale: scale, baseOpacity: opacity }
    scene.add(sp)
    return sp
  }

  const lanternGlowMain = makeSprite(-2.48, 0.80, 0.74, 2.0, 0.78, warmGlowTex)
  const lanternGlowFar = makeSprite(-0.38, 0.22, -1.72, 1.35, 0.56, warmGlowTex)
  const treeStarGlow = makeSprite(2.18, 4.24, -0.44, 2.1, 0.82, warmGlowTex)
  const treeStarTop = makeSprite(2.18, 4.24, -0.38, 1.12, 0.96, yellowStarTex, 0xffffff, false)
  const treeStarFlare = makeSprite(2.18, 4.24, -0.36, 1.55, 0.82, starFlareTex, 0xfff5d4)

  // Vibrant Mental Canvas Neon Bokeh Tree Orbs (Red, Cyan, Magenta-Pink, Warm Yellow) + Cute 5-Point Stars!
  const fairyLights = []
  const vividPalette = [0xff4d5a, 0x4de6ff, 0xf27dff, 0xffe46b, 0x69b8ff, 0xff8a65]
  const fairyCount = isMobile ? 38 : 52
  for (let i = 0; i < fairyCount; i++) {
    const u = i / fairyCount
    const y = -2.05 + u * 5.85
    const maxR = 2.35 * (1 - u * 0.84) + 0.16
    const ang = i * 2.39996
    const r = maxR * (0.48 + 0.52 * Math.sqrt(((i * 7) % 11) / 11))
    const x = 2.18 + Math.cos(ang) * r
    const z = -0.48 + Math.sin(ang) * r * 0.36
    const isStar = i % 4 === 0
    const col = isStar ? 0xffffff : vividPalette[i % vividPalette.length]
    const sc = isStar ? 0.34 + (i % 3) * 0.08 : 0.38 + (i % 4) * 0.09
    const sp = makeSprite(x, y, z, sc, isStar ? 0.92 : 0.84, isStar ? yellowStarTex : bokehOrbTex, col, !isStar)
    sp.renderOrder = 13
    fairyLights.push({ sp, baseScale: sc, speed: 1.7 + (i % 7) * 0.42, phase: i * 1.13 })
  }

  // 16 Layered Hand-Painted Crystalline Snowflakes
  const flakeTextures = [0, 1, 2].map((v) => makeCrystalSnowflakeTexture(v))
  const heroFlakes = []
  const flakeSpecs = [
    [-3.4, 2.7, 3.3, 0.56], [-0.4, 2.2, 2.9, 0.48], [1.9, 3.1, 2.5, 0.54],
    [-2.7, -0.3, 3.1, 0.44], [3.6, 0.6, 2.3, 0.52],
    [-3.3, 0.85, 1.35, 0.52], [-0.95, 0.25, 1.55, 0.48], [-1.35, 1.75, 0.35, 0.42],
    [0.25, 1.25, 0.65, 0.50], [0.55, 3.45, -0.25, 0.58], [3.95, 2.45, -0.15, 0.60],
    [4.25, -0.35, 0.25, 0.50], [-4.5, 2.6, -0.8, 0.64], [-0.2, 4.1, -1.5, 0.60],
    [-5.0, 4.0, -3.4, 0.72], [4.9, 4.3, -2.8, 0.76]
  ]
  flakeSpecs.forEach(([x, y, z, size], idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: flakeTextures[idx % flakeTextures.length],
      transparent: true,
      opacity: z > 2.0 ? 0.58 : 0.80,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat)
    m.position.set(x, y, z)
    m.rotation.z = idx * 0.8
    m.renderOrder = z > 1.0 ? 15 : 13
    scene.add(m)
    heroFlakes.push({
      mesh: m,
      baseX: x,
      speedY: 0.14 + (idx % 5) * 0.045,
      rotSpeed: (idx % 2 === 0 ? 1 : -1) * (0.22 + (idx % 4) * 0.08),
      phase: idx * 1.37
    })
  })

  // Dreamy Shallow-DOF Background Neon Bokeh Orbs (purple/pink/cyan/amber like reference f_06 & f_08!)
  const bokehCount = isMobile ? 20 : 30
  const bokehOrbs = []
  const bgBokehColors = [0xd67bff, 0x70c8ff, 0xffe092, 0xff6b7a, 0xffffff]
  for (let i = 0; i < bokehCount; i++) {
    const col = bgBokehColors[i % bgBokehColors.length]
    const sc = 0.68 + Math.random() * 1.1
    const x = (Math.random() - 0.5) * 16
    const y = -1.2 + Math.random() * 6.8
    const z = -4.8 + Math.random() * 5.2
    const sp = makeSprite(x, y, z, sc, 0.20 + Math.random() * 0.22, bokehOrbTex, col, true)
    sp.renderOrder = 3
    bokehOrbs.push({ sp, baseX: x, baseY: y, phase: Math.random() * 6.28, speed: 0.35 + Math.random() * 0.4 })
  }

  // Cute "喵~" bubble above the kittens
  const meowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.60),
    new THREE.MeshBasicMaterial({
      map: createMeowTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  )
  meowMesh.position.set(-1.14, -0.56, 1.28)
  meowMesh.rotation.set(0, 0.14, -0.06)
  meowMesh.renderOrder = 16
  scene.add(meowMesh)

  // 3D Snowfall
  const snowCount = isMobile ? 340 : 520
  const snowPos = new Float32Array(snowCount * 3)
  const snowMeta = new Float32Array(snowCount * 3)
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 22
    snowPos[i * 3 + 1] = Math.random() * 13 - 3.8
    snowPos[i * 3 + 2] = Math.random() * 13 - 6.2
    snowMeta[i * 3] = 0.38 + Math.random() * 0.62
    snowMeta[i * 3 + 1] = Math.random() * Math.PI * 2
    snowMeta[i * 3 + 2] = 0.26 + Math.random() * 0.44
  }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: snowDotTex,
      size: isMobile ? 0.22 : 0.18,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xeef6ff
    })
  )
  snowPoints.renderOrder = 16
  scene.add(snowPoints)

  // Swirling tree starlight dust
  const orbitCount = isMobile ? 110 : 170
  const orbitPos = new Float32Array(orbitCount * 3)
  const orbitColors = new Float32Array(orbitCount * 3)
  const orbitData = []
  const cGold = new THREE.Color(0xffe69c)
  const cIce = new THREE.Color(0x88dcff)
  const cPink = new THREE.Color(0xff92c2)
  for (let i = 0; i < orbitCount; i++) {
    const t = i / orbitCount
    const ang = t * Math.PI * 2 * 4.4 + (Math.random() - 0.5) * 0.45
    const y = -2.2 + t * 6.3 + (Math.random() - 0.5) * 0.25
    const r = 2.68 * (1 - t * 0.84) + 0.28 + (Math.random() - 0.5) * 0.22
    orbitData.push({ ang, y, r, speed: 0.22 + Math.random() * 0.16, phase: Math.random() * 6.28 })
    orbitPos[i * 3] = 2.18 + Math.cos(ang) * r
    orbitPos[i * 3 + 1] = y
    orbitPos[i * 3 + 2] = -0.82 + Math.sin(ang) * r * 0.58
    const col = i % 6 === 0 ? cPink : i % 4 === 0 ? cIce : cGold
    orbitColors[i * 3] = col.r
    orbitColors[i * 3 + 1] = col.g
    orbitColors[i * 3 + 2] = col.b
  }
  const orbitGeo = new THREE.BufferGeometry()
  orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitPos, 3))
  orbitGeo.setAttribute('color', new THREE.BufferAttribute(orbitColors, 3))
  const orbitPoints = new THREE.Points(
    orbitGeo,
    new THREE.PointsMaterial({
      map: bokehOrbTex,
      size: isMobile ? 0.26 : 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.90,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  )
  orbitPoints.renderOrder = 14
  scene.add(orbitPoints)

  // Dynamic rising tangyuan steam wisps
  const steamCount = 26
  const steamPos = new Float32Array(steamCount * 3)
  const steamPhase = new Float32Array(steamCount)
  for (let i = 0; i < steamCount; i++) steamPhase[i] = Math.random()
  const steamGeo = new THREE.BufferGeometry()
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3))
  const steamMat = new THREE.PointsMaterial({
    map: snowDotTex,
    size: 0.36,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xfff5e4
  })
  const steamPoints = new THREE.Points(steamGeo, steamMat)
  steamPoints.renderOrder = 15
  scene.add(steamPoints)

  // Interactive heart & sparkle bursts (kittens + tangyuan)
  const heartTex = makeHeartTexture(96)
  const popParticles = []
  let catBounce = 0
  let steamBoost = 0

  function spawnPopBurst(origin, kind = 'cat') {
    const count = kind === 'cat' ? 7 : 9
    for (let i = 0; i < count; i++) {
      const useHeart = kind === 'cat' && i % 2 === 0
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: useHeart ? heartTex : starFlareTex,
          color: useHeart ? 0xffffff : i % 3 === 0 ? 0xffe49a : 0xc6e8ff,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          blending: useHeart ? THREE.NormalBlending : THREE.AdditiveBlending
        })
      )
      sp.position.set(
        origin.x + (Math.random() - 0.5) * 0.8,
        origin.y + (Math.random() - 0.5) * 0.25,
        origin.z + 0.15
      )
      const s = useHeart ? 0.30 + Math.random() * 0.14 : 0.28 + Math.random() * 0.16
      sp.scale.set(s, s, 1)
      sp.renderOrder = 26
      scene.add(sp)
      popParticles.push({
        sp,
        vx: (Math.random() - 0.5) * 0.95,
        vy: 0.95 + Math.random() * 0.9,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.45,
        baseScale: s
      })
    }
  }

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  function screenToNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect()
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
  }

  function handleWindowWipe(clientX, clientY, isStart) {
    if (!frostedWindow.mesh.visible) return
    screenToNdc(clientX, clientY)
    raycaster.setFromCamera(ndc, camera)
    const hits = raycaster.intersectObject(frostedWindow.mesh)
    if (hits.length > 0 && hits[0].uv) {
      frostedWindow.wipeAtUv(hits[0].uv.x, hits[0].uv.y, isStart)
    }
  }

  function handleSceneTap(clientX, clientY) {
    screenToNdc(clientX, clientY)
    raycaster.setFromCamera(ndc, camera)

    if (meshes.hero_cats) {
      const hits = raycaster.intersectObject(meshes.hero_cats)
      if (hits.length > 0) {
        const uv = hits[0].uv
        if (uv && uv.x > 0.62 && uv.y < 0.52) {
          steamBoost = 1.0
          playWarmSparkle()
          spawnPopBurst(new THREE.Vector3(-0.98, -1.85, 1.3), 'tangyuan')
          showToast('热腾腾的冬至汤圆，祝你温暖常伴 ✦', 2400)
        } else {
          catBounce = 1.0
          playMeow((Math.random() - 0.5) * 140)
          spawnPopBurst(new THREE.Vector3(-1.82, -1.12, 1.32), 'cat')
          gsap.fromTo(meowMesh.scale, { x: 1.28, y: 1.28 }, { x: 1.0, y: 1.0, duration: 0.55, ease: 'elastic.out(1, 0.45)' })
        }
      }
    }
  }

  // ---------- Camera Tour & UI ----------
  const hudBottom = $('#hud-bottom')
  const dragHint = $('#drag-hint')
  const btnMode = $('#btn-mode')
  const modeText = $('#mode-text')
  let dragHintTimer = null

  function syncToolUi(tool) {
    if (tool === 'wipe') {
      wrap.classList.remove('orbit-mode')
      btnMode?.classList.add('pill-active')
      if (modeText) modeText.textContent = '擦玻璃中'
    } else {
      wrap.classList.add('orbit-mode')
      btnMode?.classList.remove('pill-active')
      if (modeText) modeText.textContent = '3D 观景中'
    }
  }

  const tour = createCameraTour(camera, renderer.domElement, {
    onViewportUpdate(aspect, portraitFactor) {
      frostedWindow.syncViewport(camera, aspect, portraitFactor)
    },
    onWindowMode(wm) {
      frostedWindow.setMode(wm)
    },
    onTourComplete() {
      hudBottom?.classList.add('visible')
      syncToolUi(tour.getInteractTool())
      if (dragHint) {
        dragHint.textContent = '手指可在雾玻璃上擦一擦 · 轻点小猫有惊喜 ✦'
        dragHint.classList.add('visible')
      }
      clearTimeout(dragHintTimer)
      dragHintTimer = setTimeout(() => dragHint?.classList.remove('visible'), 5800)
    },
    onSfx(kind) {
      if (kind === 'whoosh') playWhoosh(true)
      else if (kind === 'whooshDown') playWhoosh(false)
      else if (kind === 'chime') playGlassChime(false)
      else if (kind === 'meow') playMeow(0)
    },
    onWipe: handleWindowWipe,
    onWipeEnd: () => frostedWindow.endWipe(),
    onTap: handleSceneTap,
    onVisualState(st) {
      frostedWindow.material.uniforms.uOpacity.value = st.windowOpacity
      frostedWindow.material.uniforms.uSheen.value = st.windowSheen
      frostedWindow.mesh.visible = st.windowOpacity > 0.008

      meowMesh.material.opacity = st.meowAlpha
      meowMesh.visible = st.meowAlpha > 0.01
      if (catBounce <= 0.01) meowMesh.scale.setScalar(st.meowScale)
    }
  })

  tour.updateViewport(width, height)
  tour.setIdleOpening()
  syncToolUi('wipe')

  window.addEventListener('resize', () => {
    const w = window.innerWidth
    const h = window.innerHeight
    tour.updateViewport(w, h)
    renderer.setSize(w, h)
  })

  // Opening Gate (clicking anywhere passes smoothly THROUGH Foggy Window 1!)
  const gate = $('#gate')
  function openExperience() {
    if (gate?.classList.contains('hidden')) return
    gate?.classList.add('hidden')
    playBgm()
    tour.startTour()
  }
  gate?.addEventListener('click', openExperience)

  // Toggle Wipe Fog vs 3D Orbit
  btnMode?.addEventListener('click', () => {
    const next = tour.getInteractTool() === 'wipe' ? 'orbit' : 'wipe'
    tour.setInteractTool(next)
    syncToolUi(next)
    showToast(next === 'wipe' ? '已切换：用手指直接在起雾玻璃上擦一擦' : '已切换：自由拖拽与双指缩放 3D 雪夜', 2200)
  })

  // Replay full 14s frosted-window pass-through tour (restores fresh fog on Finale Window 2!)
  $('#btn-replay')?.addEventListener('click', () => {
    hudBottom?.classList.remove('visible')
    dragHint?.classList.remove('visible')
    frostedWindow.resetFinaleFog(currentBlessing)
    if (audioWanted && bgm && bgm.paused) playBgm()
    tour.startTour()
  })

  // Custom Blessing Modal
  const modal = $('#modal')
  const inpOpen = $('#inp-open')
  const inpMain = $('#inp-main')
  const inpSub = $('#inp-sub')
  const inpFrom = $('#inp-from')

  function openModal() {
    if (!modal) return
    inpOpen.value = currentBlessing.open
    inpMain.value = currentBlessing.main
    inpSub.value = currentBlessing.sub
    inpFrom.value = currentBlessing.from
    modal.classList.add('open')
    modal.setAttribute('aria-hidden', 'false')
  }
  function closeModal() {
    if (!modal) return
    modal.classList.remove('open')
    modal.setAttribute('aria-hidden', 'true')
  }

  function applyCustomBlessing() {
    currentBlessing = {
      open: inpOpen.value.trim() || '冬至快乐',
      main: inpMain.value.trim() || '岁寒有你',
      sub: inpSub.value.trim(),
      from: inpFrom.value.trim()
    }
    frostedWindow.updateBlessing(currentBlessing)
    document.title = `${currentBlessing.open} · 起雾玻璃窗里的冬夜`
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    tour.jumpToShot('4')
    playGlassChime(false)
    return buildShareUrl(currentBlessing)
  }

  async function copyText(str) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(str)
      return true
    }
    const ta = document.createElement('textarea')
    ta.value = str
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.focus()
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    if (!ok) throw new Error('execCommand copy failed')
    return true
  }

  $('#btn-custom')?.addEventListener('click', openModal)
  $('#modal-close')?.addEventListener('click', closeModal)
  $('#modal-backdrop')?.addEventListener('click', closeModal)
  $('#btn-apply-preview')?.addEventListener('click', () => {
    applyCustomBlessing()
    closeModal()
    showToast('已重新在雾玻璃上划好你的字 ✦')
  })
  $('#custom-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const shareUrl = applyCustomBlessing()
    try { window.history.replaceState(null, '', shareUrl) } catch {}
    try {
      await copyText(shareUrl)
      closeModal()
      showToast('专属雾窗链接已复制，发给 TA 吧 ✦', 3200)
    } catch {
      closeModal()
      showToast('雾窗字已更新，可直接复制浏览器地址分享', 3200)
    }
  })

  // Visual QA shot shortcut (?shot=1|2|3|4)
  const debugShot = new URLSearchParams(window.location.search).get('shot')
  if (debugShot && ['1', '2', '3', '4'].includes(debugShot)) {
    gate?.classList.add('hidden')
    if (debugShot === '4') hudBottom?.classList.add('visible')
    tour.jumpToShot(debugShot)
  }
  window.__sceneDebug = { tour, frostedWindow, meshes, camera }

  // ---------- Main 60-FPS Render Loop ----------
  const clock = new THREE.Clock()

  function animate() {
    requestAnimationFrame(animate)
    const dt = Math.min(clock.getDelta(), 0.05)
    const t = clock.elapsedTime

    tour.applyState(t)

    frostedWindow.material.uniforms.uTime.value = t
    treeRibbon.material.uniforms.uTime.value = t

    const pulse = 0.93 + Math.sin(t * 2.3) * 0.07
    if (meshes.light_cone) meshes.light_cone.material.opacity = 0.68 * pulse
    if (meshes.light_cone_far) meshes.light_cone_far.material.opacity = 0.46 * (0.94 + Math.cos(t * 1.9) * 0.06)

    lanternGlowMain.scale.setScalar(lanternGlowMain.userData.baseScale * (0.96 + Math.sin(t * 2.4) * 0.05))
    lanternGlowFar.scale.setScalar(lanternGlowFar.userData.baseScale * (0.96 + Math.cos(t * 2.0) * 0.05))
    treeStarGlow.scale.setScalar(treeStarGlow.userData.baseScale * (0.92 + Math.sin(t * 2.8) * 0.1))
    treeStarTop.scale.setScalar(treeStarTop.userData.baseScale * (0.96 + Math.sin(t * 3.1) * 0.06))
    treeStarFlare.material.rotation = Math.sin(t * 0.9) * 0.22

    // Living kittens breathing & bounce
    if (meshes.hero_cats) {
      catBounce = Math.max(0, catBounce - dt * 2.4)
      const hop = Math.sin(catBounce * Math.PI) * 0.22
      const squash = Math.sin(catBounce * Math.PI * 2) * 0.065
      const breathe = Math.sin(t * 2.35) * 0.016
      meshes.hero_cats.scale.set(1.0 - squash * 0.5, 1.0 + breathe + squash, 1.0)
      meshes.hero_cats.position.y = meshes.hero_cats.userData.baseY + hop + breathe * 0.35
      meshes.hero_cats.rotation.z = Math.sin(t * 1.35) * 0.014
    }

    if (meowMesh.visible) {
      meowMesh.position.y = -0.56 + Math.sin(t * 2.8) * 0.06
      meowMesh.rotation.z = -0.06 + Math.sin(t * 1.9) * 0.045
    }

    for (let i = 0; i < fairyLights.length; i++) {
      const fl = fairyLights[i]
      const tw = 0.50 + 0.50 * Math.sin(t * fl.speed + fl.phase)
      fl.sp.scale.setScalar(fl.baseScale * (0.76 + tw * 0.44))
      fl.sp.material.opacity = 0.46 + tw * 0.52
    }

    for (let i = 0; i < heroFlakes.length; i++) {
      const f = heroFlakes[i]
      f.mesh.rotation.z += f.rotSpeed * dt
      f.mesh.position.y -= f.speedY * dt
      f.mesh.position.x = f.baseX + Math.sin(t * 0.65 + f.phase) * 0.24
      if (f.mesh.position.y < -3.4) f.mesh.position.y = 5.4
    }

    for (let i = 0; i < bokehOrbs.length; i++) {
      const b = bokehOrbs[i]
      b.sp.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * 0.30
      b.sp.position.x = b.baseX + Math.cos(t * b.speed * 0.7 + b.phase) * 0.20
    }

    const sPos = snowGeo.attributes.position.array
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3
      sPos[idx + 1] -= snowMeta[idx] * dt
      sPos[idx] += Math.sin(t * 0.8 + snowMeta[idx + 1]) * snowMeta[idx + 2] * dt
      if (sPos[idx + 1] < -3.8) {
        sPos[idx + 1] = 8.8
        sPos[idx] = (Math.random() - 0.5) * 22
      }
    }
    snowGeo.attributes.position.needsUpdate = true

    const oPos = orbitGeo.attributes.position.array
    for (let i = 0; i < orbitCount; i++) {
      const d = orbitData[i]
      const a = d.ang + t * d.speed
      oPos[i * 3] = 2.18 + Math.cos(a) * d.r
      oPos[i * 3 + 1] = d.y + Math.sin(t * 1.6 + d.phase) * 0.08
      oPos[i * 3 + 2] = -0.82 + Math.sin(a) * d.r * 0.58
    }
    orbitGeo.attributes.position.needsUpdate = true

    steamBoost = Math.max(0, steamBoost - dt * 0.55)
    steamMat.opacity = 0.32 + steamBoost * 0.28
    const stPos = steamGeo.attributes.position.array
    for (let i = 0; i < steamCount; i++) {
      steamPhase[i] = (steamPhase[i] + dt * (0.30 + steamBoost * 0.18)) % 1.0
      const p = steamPhase[i]
      stPos[i * 3] = -1.04 + Math.sin(p * 5.8 + i) * (0.17 + p * 0.1)
      stPos[i * 3 + 1] = -1.96 + p * (1.05 + steamBoost * 0.35)
      stPos[i * 3 + 2] = 1.24 + Math.cos(p * 4.2 + i) * 0.07
    }
    steamGeo.attributes.position.needsUpdate = true

    for (let i = popParticles.length - 1; i >= 0; i--) {
      const p = popParticles[i]
      p.life += dt
      const k = p.life / p.maxLife
      if (k >= 1) {
        scene.remove(p.sp)
        p.sp.material.dispose()
        popParticles.splice(i, 1)
        continue
      }
      p.sp.position.x += p.vx * dt
      p.sp.position.y += p.vy * dt * (1 - k * 0.45)
      p.sp.material.opacity = 1 - Math.pow(k, 1.5)
      const sc = p.baseScale * (0.75 + Math.sin(k * Math.PI) * 0.55)
      p.sp.scale.set(sc, sc, 1)
    }

    renderer.render(scene, camera)
  }

  window.__bootOk = true
  $('#loading')?.classList.add('hidden')
  animate()
  setTimeout(startBgmPrefetch, 120)
}

if (SHOULD_MOUNT) {
  initScene().catch((err) => {
    console.error(err)
    const msg = $('#boot-msg')
    const retry = $('#boot-retry')
    if (msg) {
      msg.textContent = '当前网络不稳定或浏览器未开启 WebGL，请轻触重试'
      msg.classList.add('show')
    }
    if (retry) retry.classList.add('show')
  })
}
