import './style.css'
import * as THREE from 'three'
import gsap from 'gsap'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { LAYER_DEFS } from './layers.config.js'
import { createCameraTour } from './camera.tour.js'
import {
  readBlessingFromUrl,
  buildShareUrl,
  createTextLayerPair,
  createGlassTextMaterial,
  createMeowTexture
} from './text.layer.js'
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

// Prevent duplicate mount if multiple CDN mirrors resolve simultaneously
const SHOULD_MOUNT = !window.__winterSolsticeMounted
if (SHOULD_MOUNT) window.__winterSolsticeMounted = true

let currentBlessing = readBlessingFromUrl()

function syncGateCopy(b) {
  const gt = $('#gate-title')
  const gs = $('#gate-sub')
  if (gt) gt.textContent = b.main
  if (gs) gs.textContent = b.from ? `${b.sub} · ${b.from}` : b.sub
  document.title = `${b.main} · 2.5D 手绘冬至雪夜`
}
syncGateCopy(currentBlessing)

let toastTimer = null
function showToast(text, duration = 2600) {
  const el = $('#toast')
  if (!el) return
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), duration)
}

// ---------- Procedural Painterly Textures (Zero extra network requests!) ----------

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

function makeStarSparkleTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  g.addColorStop(0.0, 'rgba(255,255,255,1)')
  g.addColorStop(0.22, 'rgba(255,244,205,0.75)')
  g.addColorStop(0.55, 'rgba(255,215,140,0.16)')
  g.addColorStop(1.0, 'rgba(255,200,120,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  // Crisp 4-point star flare
  ctx.save()
  ctx.translate(r, r)
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 0.82, r * 0.065, (i * Math.PI) / 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Hand-drawn delicate 6-pointed crystalline winter snowflake cutout (3 variants)
 * inspired directly by the floating snowflakes in the Mental Canvas reference video!
 */
function makeCrystalSnowflakeTexture(variant = 0, size = 192) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const cx = size / 2
  const cy = size / 2
  const R = size * 0.40

  // Subtle pastel snow mist glow
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.15)
  halo.addColorStop(0, 'rgba(230, 245, 255, 0.32)')
  halo.addColorStop(0.6, 'rgba(180, 220, 255, 0.08)')
  halo.addColorStop(1, 'rgba(180, 220, 255, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.94)'
  ctx.fillStyle = 'rgba(248, 252, 255, 0.92)'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgba(165, 218, 255, 0.85)'
  ctx.shadowBlur = 10

  for (let k = 0; k < 6; k++) {
    ctx.save()
    ctx.rotate((k * Math.PI) / 3)

    // Main crystal spine
    ctx.lineWidth = variant === 1 ? 3.2 : 3.8
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -R)
    ctx.stroke()

    // Branch chevrons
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

    // Tip diamond or tiny snow bead
    ctx.beginPath()
    ctx.arc(0, -R, variant === 2 ? 4.2 : 3.0, 0, Math.PI * 2)
    ctx.fill()

    // Inner hexagonal lace ring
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
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Hand-painted heart sticker texture for kitten tap reactions!
 */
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

/**
 * Midground dreamy silhouetted snow-dusted wooden utility pole & power lines
 * (Adds signature Mental Canvas mid-ground depth that stays visible behind the tree & lamps!)
 */
function makeUtilityPoleTexture() {
  const w = 1024
  const h = 1024
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  // Soft painterly silhouetted wooden pole on left-third
  ctx.save()
  ctx.shadowColor = 'rgba(6, 14, 38, 0.65)'
  ctx.shadowBlur = 14
  ctx.fillStyle = 'rgba(14, 24, 52, 0.84)'

  // Main pole
  ctx.beginPath()
  ctx.moveTo(268, 120)
  ctx.lineTo(294, 120)
  ctx.lineTo(312, 1000)
  ctx.lineTo(256, 1000)
  ctx.closePath()
  ctx.fill()

  // Two cross-arms
  ctx.fillRect(156, 206, 250, 18)
  ctx.fillRect(184, 294, 198, 15)

  // Snow dust resting gently along top of cross-arms (subtle atmospheric mist)
  ctx.fillStyle = 'rgba(182, 206, 238, 0.36)'
  ctx.fillRect(160, 201, 242, 5)
  ctx.fillRect(188, 289, 190, 4)

  // Little porcelain insulators
  ctx.fillStyle = 'rgba(20, 32, 64, 0.9)'
  for (const x of [176, 226, 336, 384]) {
    ctx.fillRect(x - 5, 192, 10, 15)
  }

  // Sweeping catenary winter power lines fading softly into right mist
  const drawWire = (x0, y0, cx, cy, x1, y1, lw) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, 'rgba(18, 30, 62, 0.72)')
    g.addColorStop(0.65, 'rgba(26, 44, 84, 0.42)')
    g.addColorStop(1, 'rgba(26, 44, 84, 0.0)')
    ctx.strokeStyle = g
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }
  drawWire(176, 200, 0, 260, -20, 240, 3.2)
  drawWire(226, 200, 580, 340, 1010, 220, 3.0)
  drawWire(336, 200, 640, 325, 1010, 260, 2.5)
  drawWire(384, 200, 680, 365, 1010, 315, 2.2)
  drawWire(205, 296, 610, 435, 1010, 365, 2.2)
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * 3D Swirling Luminous Golden Ribbon wrapped around the tree (true 3D TubeGeometry + animated glow shader!)
 */
function createTreeLightRibbon() {
  const pts = []
  const steps = 110
  const turns = 3.85
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const angle = t * Math.PI * 2 * turns - 0.8
    const y = -2.35 + t * 6.25
    // Cone radius tapers gently up to the star crown
    const radius = 2.55 * (1 - t * 0.86) + 0.16
    pts.push(
      new THREE.Vector3(
        2.25 + Math.cos(angle) * radius,
        y,
        -0.78 + Math.sin(angle) * radius * 0.56
      )
    )
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  const geo = new THREE.TubeGeometry(curve, 160, 0.048, 8, false)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }
    },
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
        // Taper gracefully at both ends
        float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
        // Flowing golden comet pulses gliding upward around the tree
        float pulse1 = pow(0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 3.4), 3.0);
        float pulse2 = pow(0.5 + 0.5 * sin(vUv.x * 11.0 - uTime * 1.9 + 1.4), 4.0);
        float core = 0.26 + 0.52 * pulse1 + 0.48 * pulse2;
        // Soft cylindrical edge falloff
        float cyl = pow(abs(vNormalV.z), 0.75);
        vec3 warmGold = mix(vec3(1.0, 0.72, 0.28), vec3(1.0, 0.96, 0.78), pulse2);
        float alpha = ends * core * cyl * 0.78;
        gl_FragColor = vec4(warmGold * (0.95 + 0.55 * pulse2), alpha);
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
  const playing = !bgm.paused && !bgm.ended
  soundBtn.setAttribute('aria-pressed', String(playing))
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
  if (!bgm) return
  bgm.play()?.then(syncSoundUi).catch(syncSoundUi)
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

// ---------- Main 2.5D Three.js Scene ----------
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
  scene.fog = new THREE.FogExp2(0x0a193d, 0.015)

  const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 70)

  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    powerPreference: 'high-performance',
    alpha: false
  })
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.55)
  renderer.setPixelRatio(dpr)
  renderer.setSize(width, height)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.outputColorSpace = THREE.SRGBColorSpace
  wrap.appendChild(renderer.domElement)

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(dpr)
  composer.setSize(width, height)
  composer.addPass(new RenderPass(scene, camera))
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.44, 0.65, 0.70)
  composer.addPass(bloomPass)
  composer.addPass(new OutputPass())

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)

  // Parallel multi-CDN loading of all 7 WebP layers
  const uniqueFiles = [...new Set(LAYER_DEFS.filter((d) => d.file).map((d) => d.file))]
  const loadedEntries = await Promise.all(
    uniqueFiles.map(async (file) => [file, await loadTextureWithMirrors(THREE, file, maxAniso)])
  )
  const textureMap = new Map(loadedEntries)

  // Three frosted-glass spatial calligraphy textures
  const textPair = createTextLayerPair(currentBlessing)

  const meshes = {}
  const glassMats = []

  for (const def of LAYER_DEFS) {
    let map = null
    if (def.dynamic === 'opening') map = textPair.openTexture
    else if (def.dynamic === 'mid') map = textPair.midTexture
    else if (def.dynamic === 'finale') map = textPair.finaleTexture
    else map = textureMap.get(def.file)

    const geom = new THREE.PlaneGeometry(def.size[0], def.size[1])
    let mat
    if (def.glass) {
      mat = createGlassTextMaterial(map, def.opacity)
      glassMats.push(mat)
    } else {
      mat = new THREE.MeshBasicMaterial({
        map,
        transparent: def.transparent,
        opacity: def.opacity,
        depthWrite: def.depthWrite,
        blending: def.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide
      })
    }
    const mesh = new THREE.Mesh(geom, mat)
    mesh.position.set(...def.position)
    mesh.rotation.set(...def.rotation)
    mesh.renderOrder = def.renderOrder
    mesh.userData = {
      baseY: def.position[1],
      baseX: def.position[0],
      baseRotZ: def.rotation[2],
      baseOpacity: def.opacity
    }
    scene.add(mesh)
    meshes[def.id] = mesh
  }

  // Midground atmospheric winter utility pole & sagging wires positioned cleanly on the far left
  const poleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: makeUtilityPoleTexture(),
      transparent: true,
      opacity: 0.48,
      depthWrite: false
    })
  )
  poleMesh.position.set(-4.35, 0.95, -3.65)
  poleMesh.rotation.set(0, 0.12, 0)
  poleMesh.renderOrder = 3
  scene.add(poleMesh)

  // 3D Swirling Luminous Golden Light Ribbon orbiting around the Winter Plum-Pine Tree!
  const treeRibbon = createTreeLightRibbon()
  scene.add(treeRibbon)

  // Exponential soft glow disc + crisp 4-point star flare textures
  const warmGlowTex = makeSoftDiscTexture([
    [0.0, 'rgba(255, 248, 222, 0.94)'],
    [0.18, 'rgba(255, 222, 148, 0.54)'],
    [0.44, 'rgba(255, 188, 96, 0.16)'],
    [0.74, 'rgba(255, 160, 72, 0.03)'],
    [1.0, 'rgba(255, 150, 60, 0.0)']
  ])
  const starFlareTex = makeStarSparkleTexture(128)
  const snowDotTex = makeSoftDiscTexture([
    [0.0, 'rgba(255,255,255,1)'],
    [0.36, 'rgba(235,245,255,0.82)'],
    [0.74, 'rgba(180,215,255,0.22)'],
    [1.0, 'rgba(160,200,255,0)']
  ], 64)

  const makeGlowSprite = (x, y, z, scale, opacity = 0.72, tex = warmGlowTex, color = 0xffffff) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    )
    sp.position.set(x, y, z)
    sp.scale.set(scale, scale, 1)
    sp.renderOrder = 14
    sp.userData = { baseScale: scale, baseOpacity: opacity }
    scene.add(sp)
    return sp
  }

  const lanternGlowMain = makeGlowSprite(-2.55, 0.74, 0.74, 1.85, 0.72)
  const lanternGlowFar = makeGlowSprite(-0.45, 0.16, -1.72, 1.25, 0.52)
  const treeStarGlow = makeGlowSprite(2.25, 4.02, -0.44, 1.85, 0.76)
  const treeStarFlare = makeGlowSprite(2.25, 4.02, -0.40, 1.45, 0.90, starFlareTex, 0xfff5d4)

  // Dynamic Twinkling Fairy Light Orbs & 4-Point Sparkles draped across the 3D tree canopy!
  const fairyLights = []
  const lightPalette = [0xffe08a, 0xff6e7a, 0x7fd4ff, 0xffefc2]
  const fairyCount = isMobile ? 30 : 44
  for (let i = 0; i < fairyCount; i++) {
    const u = i / fairyCount
    const y = -2.05 + u * 5.65
    const maxR = 2.25 * (1 - u * 0.84) + 0.18
    const ang = i * 2.39996 // golden angle distribution
    const r = maxR * (0.52 + 0.48 * Math.sqrt((i * 7 % 11) / 11))
    const x = 2.25 + Math.cos(ang) * r
    const z = -0.50 + Math.sin(ang) * r * 0.34
    const useStar = i % 3 === 0
    const col = lightPalette[i % lightPalette.length]
    const sc = useStar ? 0.34 + (i % 4) * 0.08 : 0.24 + (i % 3) * 0.07
    const sp = makeGlowSprite(x, y, z, sc, 0.85, useStar ? starFlareTex : warmGlowTex, col)
    sp.renderOrder = 13
    fairyLights.push({
      sp,
      baseScale: sc,
      speed: 1.8 + (i % 7) * 0.42,
      phase: i * 1.13
    })
  }

  // 18 Layered 3D Hand-Painted Crystalline Snowflakes (foreground, midground & background parallax!)
  const flakeTextures = [0, 1, 2].map((v) => makeCrystalSnowflakeTexture(v))
  const heroFlakes = []
  const flakeSpecs = [
    // Foreground pass-through flakes (create dramatic depth as camera flies past!)
    [-3.6, 2.8, 3.6, 0.62], [-0.4, 2.3, 3.2, 0.52], [1.9, 3.2, 2.6, 0.58],
    [-2.8, -0.3, 3.4, 0.46], [3.6, 0.6, 2.4, 0.56],
    // Midground around streetlamps, kittens & plum tree (1:1 homage to Mental Canvas reference!)
    [-3.4, 0.85, 1.35, 0.56], [-0.95, 0.25, 1.55, 0.50], [-1.35, 1.75, 0.35, 0.44],
    [0.25, 1.25, 0.65, 0.54], [0.55, 3.45, -0.25, 0.60], [3.95, 2.45, -0.15, 0.64],
    [4.25, -0.35, 0.25, 0.52], [-4.5, 2.6, -0.8, 0.68], [-0.2, 4.1, -1.5, 0.64],
    // Background spacious sky flakes
    [-5.2, 4.0, -3.4, 0.78], [4.9, 4.3, -2.8, 0.82], [-2.2, 4.8, -3.2, 0.70], [1.4, 4.6, -3.5, 0.72]
  ]
  flakeSpecs.forEach(([x, y, z, size], idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: flakeTextures[idx % flakeTextures.length],
      transparent: true,
      opacity: z > 2.0 ? 0.62 : 0.82,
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
      baseY: y,
      speedY: 0.14 + (idx % 5) * 0.045,
      rotSpeed: (idx % 2 === 0 ? 1 : -1) * (0.22 + (idx % 4) * 0.08),
      phase: idx * 1.37
    })
  })

  // Floating Ambient Bokeh Light Orbs (soft depth glow across the winter night)
  const bokehCount = isMobile ? 16 : 26
  const bokehOrbs = []
  for (let i = 0; i < bokehCount; i++) {
    const col = i % 3 === 0 ? 0xffe49c : i % 3 === 1 ? 0x9fd4ff : 0xffb6c0
    const sc = 0.55 + Math.random() * 0.85
    const x = (Math.random() - 0.5) * 16
    const y = -1.6 + Math.random() * 7.2
    const z = -4.2 + Math.random() * 6.5
    const sp = makeGlowSprite(x, y, z, sc, 0.16 + Math.random() * 0.16, warmGlowTex, col)
    sp.renderOrder = 3
    bokehOrbs.push({ sp, baseX: x, baseY: y, phase: Math.random() * 6.28, speed: 0.35 + Math.random() * 0.45 })
  }

  // Cute floating "喵~" hand-drawn bubble right above the smiling kittens
  const meowTex = createMeowTexture()
  const meowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.60),
    new THREE.MeshBasicMaterial({
      map: meowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  )
  meowMesh.position.set(-1.14, -0.58, 1.28)
  meowMesh.rotation.set(0, 0.14, -0.06)
  meowMesh.renderOrder = 16
  scene.add(meowMesh)

  // ---------- 3D Atmospheric Particle Systems ----------
  // 1. Multi-depth 3D Snowfall
  const snowCount = isMobile ? 360 : 580
  const snowPos = new Float32Array(snowCount * 3)
  const snowMeta = new Float32Array(snowCount * 3)
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 22
    snowPos[i * 3 + 1] = Math.random() * 13 - 3.8
    snowPos[i * 3 + 2] = Math.random() * 14 - 6.5
    snowMeta[i * 3] = 0.38 + Math.random() * 0.62
    snowMeta[i * 3 + 1] = Math.random() * Math.PI * 2
    snowMeta[i * 3 + 2] = 0.28 + Math.random() * 0.48
  }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: snowDotTex,
      size: isMobile ? 0.21 : 0.17,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xeaf4ff
    })
  )
  snowPoints.renderOrder = 16
  scene.add(snowPoints)

  // 2. Swirling Golden & Ice-Blue Tree Starlight Dust
  const orbitCount = isMobile ? 120 : 190
  const orbitPos = new Float32Array(orbitCount * 3)
  const orbitColors = new Float32Array(orbitCount * 3)
  const orbitData = []
  const cGold = new THREE.Color(0xffe296)
  const cIce = new THREE.Color(0xa6dcff)
  const cPlum = new THREE.Color(0xff7d8a)

  for (let i = 0; i < orbitCount; i++) {
    const t = i / orbitCount
    const turns = 4.4
    const ang = t * Math.PI * 2 * turns + (Math.random() - 0.5) * 0.48
    const y = -2.2 + t * 6.3 + (Math.random() - 0.5) * 0.25
    const r = 2.68 * (1 - t * 0.84) + 0.28 + (Math.random() - 0.5) * 0.22
    orbitData.push({ ang, y, r, speed: 0.22 + Math.random() * 0.18, phase: Math.random() * 6.28 })
    orbitPos[i * 3] = 2.25 + Math.cos(ang) * r
    orbitPos[i * 3 + 1] = y
    orbitPos[i * 3 + 2] = -0.82 + Math.sin(ang) * r * 0.58

    const col = i % 7 === 0 ? cPlum : i % 5 === 0 ? cIce : cGold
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
      map: warmGlowTex,
      size: isMobile ? 0.30 : 0.26,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  )
  orbitPoints.renderOrder = 14
  scene.add(orbitPoints)

  // 3. Dynamic Swirling Steam Wisps above the Tangyuan Bowl
  const steamCount = 28
  const steamPos = new Float32Array(steamCount * 3)
  const steamPhase = new Float32Array(steamCount)
  for (let i = 0; i < steamCount; i++) steamPhase[i] = Math.random()
  const steamGeo = new THREE.BufferGeometry()
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3))
  const steamMat = new THREE.PointsMaterial({
    map: snowDotTex,
    size: 0.36,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xfff5e4
  })
  const steamPoints = new THREE.Points(steamGeo, steamMat)
  steamPoints.renderOrder = 15
  scene.add(steamPoints)

  // ---------- Interactive Kitten & Tangyuan Pop Reactions (Hearts + Sparkles + Bounce!) ----------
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
      sp.renderOrder = 18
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

  function handleSceneTap(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect()
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(ndc, camera)

    if (meshes.hero_cats) {
      const hits = raycaster.intersectObject(meshes.hero_cats)
      if (hits.length > 0) {
        const hit = hits[0]
        const uv = hit.uv
        // Right lower corner of hero_cats texture is the steaming tangyuan bowl!
        if (uv && uv.x > 0.62 && uv.y < 0.52) {
          steamBoost = 1.0
          playWarmSparkle()
          spawnPopBurst(new THREE.Vector3(-0.98, -1.85, 1.3), 'tangyuan')
          showToast('热腾腾的冬至汤圆，祝你岁岁团圆暖心 ✦', 2400)
        } else {
          catBounce = 1.0
          playMeow((Math.random() - 0.5) * 140)
          spawnPopBurst(new THREE.Vector3(-1.85, -1.15, 1.32), 'cat')
          // Also give the "喵~" bubble a joyful wiggle!
          gsap.fromTo(meowMesh.scale, { x: 1.28, y: 1.28 }, { x: 1.0, y: 1.0, duration: 0.55, ease: 'elastic.out(1, 0.45)' })
        }
        return
      }
    }

    // Tapping the high sky blessing replays its crystal glass reflection sheen!
    if (meshes.text_finale && meshes.text_finale.visible) {
      const fHits = raycaster.intersectObject(meshes.text_finale)
      if (fHits.length > 0) {
        playGlassChime(false)
        tour.triggerFinaleSweepReplay()
      }
    }
  }

  // ---------- Camera Tour & UI Hooks ----------
  const stagePill = $('#stage-pill')
  const stageLabel = $('#stage-label')
  const hudBottom = $('#hud-bottom')
  const dragHint = $('#drag-hint')
  let dragHintTimer = null

  const tour = createCameraTour(camera, renderer.domElement, {
    onStageChange(_num, title) {
      if (stageLabel) stageLabel.textContent = title
      stagePill?.classList.add('visible')
      dragHint?.classList.remove('visible')
    },
    onTourComplete() {
      if (stageLabel) stageLabel.textContent = '轻触小猫或拖拽漫游'
      if (dragHint) {
        dragHint.textContent = '轻拖屏幕 3D 环顾 · 轻点小猫与汤圆有惊喜 ✦'
        dragHint.classList.add('visible')
      }
      clearTimeout(dragHintTimer)
      dragHintTimer = setTimeout(() => dragHint?.classList.remove('visible'), 5800)
    },
    onSfx(kind) {
      if (kind === 'whoosh') playWhoosh(true)
      else if (kind === 'whooshDown') playWhoosh(false)
      else if (kind === 'chime') playGlassChime(false)
      else if (kind === 'grandChime') playGlassChime(true)
      else if (kind === 'meow') playMeow(0)
    },
    onTap: handleSceneTap,
    onVisualState(st) {
      if (meshes.text_opening) {
        const u = meshes.text_opening.material.uniforms
        u.uOpacity.value = st.openAlpha
        u.uReveal.value = st.openReveal
        u.uSweep.value = st.openSweep
        meshes.text_opening.visible = st.openAlpha > 0.008 && st.openReveal > 0.008
      }
      if (meshes.text_mid) {
        const u = meshes.text_mid.material.uniforms
        u.uOpacity.value = st.midAlpha
        u.uReveal.value = st.midReveal
        u.uSweep.value = st.midSweep
        meshes.text_mid.visible = st.midAlpha > 0.008 && st.midReveal > 0.008
      }
      if (meshes.text_finale) {
        const u = meshes.text_finale.material.uniforms
        u.uOpacity.value = st.finaleAlpha
        u.uReveal.value = st.finaleReveal
        u.uSweep.value = st.finaleSweep
        meshes.text_finale.visible = st.finaleAlpha > 0.008 && st.finaleReveal > 0.008
      }
      meowMesh.material.opacity = st.meowAlpha
      meowMesh.visible = st.meowAlpha > 0.01
      if (catBounce <= 0.01) {
        meowMesh.scale.setScalar(st.meowScale)
      }
    }
  })

  tour.updateViewport(width, height)
  tour.setIdleOpening()

  window.addEventListener('resize', () => {
    const w = window.innerWidth
    const h = window.innerHeight
    tour.updateViewport(w, h)
    renderer.setSize(w, h)
    composer.setSize(w, h)
    bloomPass.resolution.set(w, h)
  })

  // Opening Gate
  const gate = $('#gate')
  const gateCard = $('#gate-card')
  function openExperience() {
    if (gate?.classList.contains('hidden')) return
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    playBgm()
    tour.startTour()
  }
  gateCard?.addEventListener('click', openExperience)
  gateCard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openExperience()
    }
  })
  gate?.addEventListener('click', (e) => {
    if (e.target === gate) openExperience()
  })

  $('#btn-replay')?.addEventListener('click', () => {
    if (audioWanted && bgm && bgm.paused) playBgm()
    tour.startTour()
  })

  // Custom Blessing Modal
  const modal = $('#modal')
  const inpMain = $('#inp-main')
  const inpSub = $('#inp-sub')
  const inpFrom = $('#inp-from')
  const inpOpen = $('#inp-open')

  function openModal() {
    if (!modal) return
    inpMain.value = currentBlessing.main
    inpSub.value = currentBlessing.sub
    inpFrom.value = currentBlessing.from
    inpOpen.value = currentBlessing.open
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
      main: inpMain.value.trim() || '冬至安康',
      sub: inpSub.value.trim() || '长夜有灯，岁寒有你',
      from: inpFrom.value.trim(),
      open: inpOpen.value.trim() || '冬至快乐',
      openSub: currentBlessing.openSub,
      mid: currentBlessing.mid
    }
    textPair.update(currentBlessing)
    syncGateCopy(currentBlessing)
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    tour.jumpToFinaleInstant()
    tour.triggerFinaleSweepReplay()
    playGlassChime(true)
    if (stageLabel) stageLabel.textContent = '专属冬至祝福'
    stagePill?.classList.add('visible')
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
    showToast('已更新高空玻璃祝福文字')
  })
  $('#custom-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const shareUrl = applyCustomBlessing()
    try { window.history.replaceState(null, '', shareUrl) } catch {}
    try {
      await copyText(shareUrl)
      closeModal()
      showToast('专属祝福链接已复制，快发给 TA 吧 ✦', 3200)
    } catch {
      closeModal()
      showToast('祝福已更新，可直接复制浏览器地址栏分享', 3200)
    }
  })

  // Debug shot helper for visual QA (?shot=2 or ?shot=4)
  const debugShot = new URLSearchParams(window.location.search).get('shot')
  if (debugShot === '4') {
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    tour.jumpToFinaleInstant()
    if (stageLabel) stageLabel.textContent = '冬至安康 · 雪夜彩蛋'
    stagePill?.classList.add('visible')
  } else if (debugShot === '2') {
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    tour.jumpToAct2Instant?.()
    if (stageLabel) stageLabel.textContent = '梅雪流光 · 星带萦绕'
    stagePill?.classList.add('visible')
  }
  window.__sceneDebug = { tour, meshes, camera, spawnPopBurst }

  // ---------- Main Render Loop ----------
  const clock = new THREE.Clock()

  function animate() {
    requestAnimationFrame(animate)
    const dt = Math.min(clock.getDelta(), 0.05)
    const t = clock.elapsedTime

    tour.applyState(t)

    // Update frosted-glass calligraphy shader time & tree light ribbon flow
    for (const gm of glassMats) gm.uniforms.uTime.value = t
    treeRibbon.material.uniforms.uTime.value = t

    // Warm breathing on streetlamp light cones & star halos
    const pulse = 0.93 + Math.sin(t * 2.3) * 0.07
    if (meshes.light_cone) meshes.light_cone.material.opacity = 0.66 * pulse
    if (meshes.light_cone_far) meshes.light_cone_far.material.opacity = 0.44 * (0.94 + Math.cos(t * 1.9) * 0.06)

    lanternGlowMain.scale.setScalar(lanternGlowMain.userData.baseScale * (0.96 + Math.sin(t * 2.4) * 0.05))
    lanternGlowFar.scale.setScalar(lanternGlowFar.userData.baseScale * (0.96 + Math.cos(t * 2.0) * 0.05))
    treeStarGlow.scale.setScalar(treeStarGlow.userData.baseScale * (0.92 + Math.sin(t * 2.8) * 0.1))
    treeStarFlare.material.rotation = Math.sin(t * 0.9) * 0.22
    treeStarFlare.scale.setScalar(treeStarFlare.userData.baseScale * (0.88 + Math.sin(t * 3.4) * 0.14))

    // Living kittens: gentle cozy breathing, tiny cheerful sway, plus joyful tap bounce!
    if (meshes.hero_cats) {
      catBounce = Math.max(0, catBounce - dt * 2.4)
      const hop = Math.sin(catBounce * Math.PI) * 0.22
      const squash = Math.sin(catBounce * Math.PI * 2) * 0.065
      const breathe = Math.sin(t * 2.35) * 0.016
      meshes.hero_cats.scale.set(1.0 - squash * 0.5, 1.0 + breathe + squash, 1.0)
      meshes.hero_cats.position.y = meshes.hero_cats.userData.baseY + hop + breathe * 0.35
      meshes.hero_cats.rotation.z = Math.sin(t * 1.35) * 0.014
    }

    // Gentle bob on cute "喵~" bubble
    if (meowMesh.visible) {
      meowMesh.position.y = -0.58 + Math.sin(t * 2.8) * 0.06
      meowMesh.rotation.z = -0.06 + Math.sin(t * 1.9) * 0.045
    }

    // Dynamic twinkling fairy lights on the plum-pine tree
    for (let i = 0; i < fairyLights.length; i++) {
      const fl = fairyLights[i]
      const tw = 0.52 + 0.48 * Math.sin(t * fl.speed + fl.phase)
      fl.sp.scale.setScalar(fl.baseScale * (0.72 + tw * 0.48))
      fl.sp.material.opacity = 0.42 + tw * 0.55
    }

    // Gentle spinning 3D crystalline hero snowflakes
    for (let i = 0; i < heroFlakes.length; i++) {
      const f = heroFlakes[i]
      f.mesh.rotation.z += f.rotSpeed * dt
      f.mesh.position.y -= f.speedY * dt
      f.mesh.position.x = f.baseX + Math.sin(t * 0.65 + f.phase) * 0.24
      if (f.mesh.position.y < -3.4) f.mesh.position.y = 5.4
    }

    // Soft floating bokeh orbs
    for (let i = 0; i < bokehOrbs.length; i++) {
      const b = bokehOrbs[i]
      b.sp.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * 0.32
      b.sp.position.x = b.baseX + Math.cos(t * b.speed * 0.7 + b.phase) * 0.22
    }

    // 3D Snowfall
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

    // Swirling tree starlight dust
    const oPos = orbitGeo.attributes.position.array
    for (let i = 0; i < orbitCount; i++) {
      const d = orbitData[i]
      const a = d.ang + t * d.speed
      oPos[i * 3] = 2.25 + Math.cos(a) * d.r
      oPos[i * 3 + 1] = d.y + Math.sin(t * 1.6 + d.phase) * 0.09
      oPos[i * 3 + 2] = -0.82 + Math.sin(a) * d.r * 0.58
    }
    orbitGeo.attributes.position.needsUpdate = true

    // Dynamic rising steam wisps above tangyuan bowl
    steamBoost = Math.max(0, steamBoost - dt * 0.55)
    steamMat.opacity = 0.30 + steamBoost * 0.28
    const stPos = steamGeo.attributes.position.array
    for (let i = 0; i < steamCount; i++) {
      steamPhase[i] = (steamPhase[i] + dt * (0.30 + steamBoost * 0.18)) % 1.0
      const p = steamPhase[i]
      stPos[i * 3] = -1.04 + Math.sin(p * 5.8 + i) * (0.17 + p * 0.1)
      stPos[i * 3 + 1] = -1.96 + p * (1.05 + steamBoost * 0.35)
      stPos[i * 3 + 2] = 1.24 + Math.cos(p * 4.2 + i) * 0.07
    }
    steamGeo.attributes.position.needsUpdate = true

    // Interactive heart & star burst particles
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

    composer.render()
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
