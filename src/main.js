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
  playWarmSparkle,
  updateWipeSound,
  stopWipeSound
} from './sfx.js'

const $ = (sel) => document.querySelector(sel)
const isMobile = /Mobi|Android|iPhone|iPad|MicroMessenger/i.test(navigator.userAgent) || window.innerWidth < 768

// Prevent duplicate mount when multiple CDN mirrors resolve concurrently
const SHOULD_MOUNT = !window.__winterSolsticeMounted
if (SHOULD_MOUNT) window.__winterSolsticeMounted = true

let currentBlessing = readBlessingFromUrl()
document.title = `${currentBlessing.open} · 冬夜雾窗里的雪景`

let toastTimer = null
function showToast(text, duration = 2600) {
  const el = $('#toast')
  if (!el) return
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), duration)
}

// ---------- Refined Realistic Micro-Glow & Atmospheric Textures ----------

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

function makeStarFlareTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  g.addColorStop(0.0, 'rgba(255,250,235,0.95)')
  g.addColorStop(0.20, 'rgba(255,232,175,0.55)')
  g.addColorStop(0.52, 'rgba(255,208,128,0.12)')
  g.addColorStop(1.0, 'rgba(255,190,110,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(r, r)
  ctx.fillStyle = 'rgba(255,248,230,0.85)'
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 0.72, r * 0.045, (i * Math.PI) / 2, 0, Math.PI * 2)
    ctx.fill()
  }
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
  ctx.shadowColor = 'rgba(255, 118, 138, 0.80)'
  ctx.shadowBlur = 10
  ctx.fillStyle = '#ff7b8e'
  ctx.strokeStyle = '#fff3e8'
  ctx.lineWidth = 2.2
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
  ctx.shadowColor = 'rgba(6, 14, 38, 0.6)'
  ctx.shadowBlur = 14
  ctx.fillStyle = 'rgba(12, 22, 48, 0.78)'
  ctx.beginPath()
  ctx.moveTo(270, 120)
  ctx.lineTo(294, 120)
  ctx.lineTo(310, 1000)
  ctx.lineTo(258, 1000)
  ctx.closePath()
  ctx.fill()
  ctx.fillRect(162, 208, 240, 16)
  ctx.fillRect(188, 294, 190, 13)

  ctx.fillStyle = 'rgba(182, 206, 238, 0.30)'
  ctx.fillRect(166, 203, 232, 4)
  ctx.fillRect(192, 290, 182, 3.5)

  const drawWire = (x0, y0, cx, cy, x1, y1, lw) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, 'rgba(16, 28, 58, 0.62)')
    g.addColorStop(0.65, 'rgba(24, 42, 82, 0.32)')
    g.addColorStop(1, 'rgba(24, 42, 82, 0.0)')
    ctx.strokeStyle = g
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }
  drawWire(176, 202, 0, 260, -20, 240, 2.8)
  drawWire(226, 202, 580, 338, 1010, 220, 2.6)
  drawWire(336, 202, 640, 322, 1010, 260, 2.2)
  ctx.restore()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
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
  bgm.volume = 0.52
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

// ---------- Main Ultra-Clean 60-FPS Realistic Scene + 1/8-Res Frosted Blur ----------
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
  scene.fog = new THREE.FogExp2(0x0a193d, 0.013)

  const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 70)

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

  // Tiny 1/8-resolution offscreen render target for true physical frosted-glass blur (<0.15ms GPU cost!)
  let blurRT = new THREE.WebGLRenderTarget(
    Math.max(64, Math.floor(width / 8)),
    Math.max(64, Math.floor(height / 8)),
    { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }
  )

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)

  // Load all static WebP layers in parallel via China-5G multi-CDN racing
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

  // Physically-frosted window pane at z = 7.4 bound to our tiny 1/8-res blur render target!
  const frostedWindow = createFrostedWindowGlass(currentBlessing)
  frostedWindow.material.uniforms.uBlurBg.value = blurRT.texture
  scene.add(frostedWindow.mesh)

  // Subtle silhouetted winter utility pole far left
  const poleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: makeUtilityPoleTexture(),
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    })
  )
  poleMesh.position.set(-4.4, 0.95, -3.65)
  poleMesh.rotation.set(0, 0.1, 0)
  poleMesh.renderOrder = 3
  scene.add(poleMesh)

  // Delicate, realistic light halos (NO giant neon arcade orbs, NO plastic white tubes!)
  const warmGlowTex = makeSoftDiscTexture([
    [0.0, 'rgba(255, 248, 224, 0.92)'],
    [0.20, 'rgba(255, 224, 156, 0.46)'],
    [0.50, 'rgba(255, 192, 108, 0.12)'],
    [0.82, 'rgba(255, 164, 78, 0.02)'],
    [1.0, 'rgba(255, 150, 60, 0.0)']
  ])
  const starFlareTex = makeStarFlareTexture(128)
  const snowDotTex = makeSoftDiscTexture([
    [0.0, 'rgba(255,255,255,0.96)'],
    [0.36, 'rgba(235,245,255,0.72)'],
    [0.74, 'rgba(180,215,255,0.16)'],
    [1.0, 'rgba(160,200,255,0)']
  ], 64)

  const makeSprite = (x, y, z, scale, opacity, tex, color = 0xffffff) => {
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

  // Natural warm halos on the two streetlamps, cozy warm aura embracing the watercolor tree & star crown
  const lanternGlowMain = makeSprite(-2.45, 0.78, 0.74, 1.85, 0.68, warmGlowTex)
  const lanternGlowFar = makeSprite(-0.42, 0.18, -1.78, 1.25, 0.48, warmGlowTex)
  const treeWarmAuraCore = makeSprite(2.15, 0.35, -0.92, 6.2, 0.28, warmGlowTex, 0xffcc7a)
  treeWarmAuraCore.renderOrder = 8
  const treeWarmAuraBase = makeSprite(2.15, -1.65, -0.32, 4.8, 0.24, warmGlowTex, 0xffd78c)
  treeWarmAuraBase.renderOrder = 10
  const treeTopGlow = makeSprite(2.15, 4.18, -0.56, 1.65, 0.62, warmGlowTex, 0xffe4a0)
  const treeTopFlare = makeSprite(2.15, 4.18, -0.52, 1.32, 0.64, starFlareTex, 0xfff5d8)

  // Multi-depth warm micro fairy-lights layered across back / mid / foreground boughs for immersive 2.5D depth!
  const microLights = []
  const microCount = isMobile ? 26 : 38
  const warmPalette = [0xffe7a8, 0xffcf78, 0xfff5dc, 0xffb978]
  const depthPlanes = [-1.22, -0.52, 0.34]
  for (let i = 0; i < microCount; i++) {
    const u = (i + 0.5) / microCount
    const y = -2.25 + u * 5.75
    const maxR = 2.15 * (1 - u * 0.84) + 0.14
    const ang = i * 2.39996
    const r = maxR * (0.28 + 0.64 * Math.sqrt(((i * 7) % 11) / 11))
    const planeIdx = i % 3
    // Keep foreground layer lights mainly on mid-lower boughs where tree_fore sits
    const usePlane = (planeIdx === 2 && u > 0.62) ? 1 : planeIdx
    const x = 2.15 + Math.cos(ang) * r
    const z = depthPlanes[usePlane] + Math.sin(ang) * 0.14
    const sc = (usePlane === 2 ? 0.24 : 0.18) + (i % 3) * 0.06
    const sp = makeSprite(x, y, z, sc, 0.66, i % 4 === 0 ? starFlareTex : warmGlowTex, warmPalette[i % warmPalette.length])
    sp.renderOrder = usePlane === 0 ? 8 : usePlane === 1 ? 10 : 12
    microLights.push({ sp, baseScale: sc, speed: 1.25 + (i % 6) * 0.32, phase: i * 1.27 })
  }

  // Cozy floating golden firefly/snow-glint motes drifting gently around the 3-layer warm tree
  const treeMotes = []
  const moteCount = isMobile ? 14 : 22
  for (let i = 0; i < moteCount; i++) {
    const ang = (i / moteCount) * Math.PI * 2
    const rad = 1.15 + (i % 4) * 0.52
    const baseY = -1.6 + (i / moteCount) * 5.2
    const sc = 0.11 + (i % 3) * 0.045
    const sp = makeSprite(
      2.15 + Math.cos(ang) * rad,
      baseY,
      -0.55 + Math.sin(ang) * 1.05,
      sc,
      0.52,
      i % 2 === 0 ? warmGlowTex : starFlareTex,
      i % 3 === 0 ? 0xfff2cc : 0xffd584
    )
    sp.renderOrder = 13
    treeMotes.push({
      sp,
      ang,
      rad,
      baseY,
      zAmp: 0.95 + (i % 3) * 0.22,
      speed: 0.16 + (i % 5) * 0.045,
      bobSpeed: 0.65 + (i % 4) * 0.2,
      phase: i * 1.41
    })
  }

  // Subtle distant soft atmospheric bokeh glows (very restrained & cinematic)
  const bokehOrbs = []
  const bokehCount = isMobile ? 10 : 16
  for (let i = 0; i < bokehCount; i++) {
    const col = i % 3 === 0 ? 0xffe4aa : i % 3 === 1 ? 0x9cd2ff : 0xe4d4ff
    const sc = 0.65 + Math.random() * 0.85
    const x = (Math.random() - 0.5) * 16
    const y = -0.8 + Math.random() * 6.5
    const z = -5.2 + Math.random() * 3.8
    const sp = makeSprite(x, y, z, sc, 0.12 + Math.random() * 0.12, warmGlowTex, col)
    sp.renderOrder = 3
    bokehOrbs.push({ sp, baseX: x, baseY: y, phase: Math.random() * 6.28, speed: 0.28 + Math.random() * 0.3 })
  }

  // Cute "喵~" bubble above the kittens
  const meowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.58),
    new THREE.MeshBasicMaterial({
      map: createMeowTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  )
  meowMesh.position.set(-1.14, -0.58, 1.26)
  meowMesh.rotation.set(0, 0.08, -0.05)
  meowMesh.renderOrder = 16
  scene.add(meowMesh)

  // Natural 3D winter snowfall (fine, quiet, atmospheric snowflakes — zero stiff sticker flakes!)
  const snowCount = isMobile ? 320 : 520
  const snowPos = new Float32Array(snowCount * 3)
  const snowMeta = new Float32Array(snowCount * 3)
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 22
    snowPos[i * 3 + 1] = Math.random() * 13 - 3.8
    snowPos[i * 3 + 2] = Math.random() * 13 - 6.2
    snowMeta[i * 3] = 0.34 + Math.random() * 0.54
    snowMeta[i * 3 + 1] = Math.random() * Math.PI * 2
    snowMeta[i * 3 + 2] = 0.22 + Math.random() * 0.38
  }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: snowDotTex,
      size: isMobile ? 0.17 : 0.145,
      transparent: true,
      opacity: 0.80,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xeef6ff
    })
  )
  snowPoints.renderOrder = 16
  scene.add(snowPoints)

  // Gentle rising steam wisps above the tangyuan bowl
  const steamCount = 24
  const steamPos = new Float32Array(steamCount * 3)
  const steamPhase = new Float32Array(steamCount)
  for (let i = 0; i < steamCount; i++) steamPhase[i] = Math.random()
  const steamGeo = new THREE.BufferGeometry()
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3))
  const steamMat = new THREE.PointsMaterial({
    map: snowDotTex,
    size: 0.34,
    transparent: true,
    opacity: 0.28,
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
          color: useHeart ? 0xffffff : 0xffe8b0,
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
      const s = useHeart ? 0.28 + Math.random() * 0.12 : 0.24 + Math.random() * 0.14
      sp.scale.set(s, s, 1)
      sp.renderOrder = 26
      scene.add(sp)
      popParticles.push({
        sp,
        vx: (Math.random() - 0.5) * 0.9,
        vy: 0.9 + Math.random() * 0.85,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.45,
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

  function handleWindowWipe(clientX, clientY, isStart, speedNorm = 0.35) {
    if (!frostedWindow.mesh.visible) return
    screenToNdc(clientX, clientY)
    raycaster.setFromCamera(ndc, camera)
    const hits = raycaster.intersectObject(frostedWindow.mesh)
    if (hits.length > 0 && hits[0].uv) {
      frostedWindow.wipeAtUv(hits[0].uv.x, hits[0].uv.y, isStart, speedNorm)
      updateWipeSound(speedNorm)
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
          gsap.fromTo(meowMesh.scale, { x: 1.25, y: 1.25 }, { x: 1.0, y: 1.0, duration: 0.5, ease: 'elastic.out(1, 0.45)' })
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
    onViewportUpdate(aspect, portraitFactor, pxW, pxH) {
      frostedWindow.syncViewport(camera, aspect, portraitFactor, pxW, pxH)
    },
    onWindowMode(wm) {
      frostedWindow.setMode(wm)
    },
    onTourComplete() {
      hudBottom?.classList.add('visible')
      syncToolUi(tour.getInteractTool())
      if (dragHint) {
        dragHint.textContent = '轻擦磨砂雾窗，几秒后还会慢慢重新起雾 · 轻点小猫有惊喜'
        dragHint.classList.add('visible')
      }
      clearTimeout(dragHintTimer)
      dragHintTimer = setTimeout(() => dragHint?.classList.remove('visible'), 5600)
    },
    onSfx(kind) {
      if (kind === 'whoosh') playWhoosh(true)
      else if (kind === 'whooshDown') playWhoosh(false)
      else if (kind === 'chime') playGlassChime(false)
      else if (kind === 'meow') playMeow(0)
    },
    onWipe: handleWindowWipe,
    onWipeEnd: () => {
      frostedWindow.endWipe()
      stopWipeSound()
    },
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

  tour.updateViewport(width, height, dpr)
  tour.setIdleOpening()
  syncToolUi('wipe')

  window.addEventListener('resize', () => {
    const w = window.innerWidth
    const h = window.innerHeight
    const curDpr = renderer.getPixelRatio()
    renderer.setSize(w, h)
    blurRT.setSize(Math.max(64, Math.floor(w / 8)), Math.max(64, Math.floor(h / 8)))
    tour.updateViewport(w, h, curDpr)
  })

  const gate = $('#gate')
  function openExperience() {
    if (gate?.classList.contains('hidden')) return
    gate?.classList.add('hidden')
    playBgm()
    tour.startTour()
  }
  gate?.addEventListener('click', openExperience)

  btnMode?.addEventListener('click', () => {
    const next = tour.getInteractTool() === 'wipe' ? 'orbit' : 'wipe'
    tour.setInteractTool(next)
    syncToolUi(next)
    showToast(next === 'wipe' ? '已切换：稳稳擦开磨砂雾窗（3秒后自动缓慢回雾）' : '已切换：自由拖拽与双指缩放 3D 雪夜', 2400)
  })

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
      open: inpOpen.value.trim() || '冬至大如年',
      main: inpMain.value.trim() || '人间小团圆',
      sub: inpSub.value.trim(),
      from: inpFrom.value.trim()
    }
    frostedWindow.updateBlessing(currentBlessing)
    document.title = `${currentBlessing.open} · 冬夜雾窗里的雪景`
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
    showToast('已在磨砂雾窗上划好你的字 ✦')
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

  const debugShot = new URLSearchParams(window.location.search).get('shot')
  if (debugShot && ['1', '2', '3', '4'].includes(debugShot)) {
    gate?.classList.add('hidden')
    if (debugShot === '4') hudBottom?.classList.add('visible')
    tour.jumpToShot(debugShot)
  }
  window.__sceneDebug = { tour, frostedWindow, meshes, camera }

  // ---------- Main 60-FPS Render Loop (with ultra-cheap 1/8-res frosted refraction pass) ----------
  const clock = new THREE.Clock()

  function animate() {
    requestAnimationFrame(animate)
    const dt = Math.min(clock.getDelta(), 0.05)
    const t = clock.elapsedTime

    tour.applyState(t)

    frostedWindow.material.uniforms.uTime.value = t
    frostedWindow.tick(dt, t)

    const pulse = 0.94 + Math.sin(t * 2.1) * 0.06
    if (meshes.light_cone) meshes.light_cone.material.opacity = 0.62 * pulse
    if (meshes.light_cone_far) meshes.light_cone_far.material.opacity = 0.42 * (0.95 + Math.cos(t * 1.8) * 0.05)

    lanternGlowMain.scale.setScalar(lanternGlowMain.userData.baseScale * (0.96 + Math.sin(t * 2.2) * 0.04))
    lanternGlowFar.scale.setScalar(lanternGlowFar.userData.baseScale * (0.96 + Math.cos(t * 1.9) * 0.04))
    treeWarmAuraCore.scale.setScalar(treeWarmAuraCore.userData.baseScale * (0.97 + Math.sin(t * 1.4) * 0.03))
    treeWarmAuraBase.scale.setScalar(treeWarmAuraBase.userData.baseScale * (0.97 + Math.cos(t * 1.3) * 0.03))
    treeTopGlow.scale.setScalar(treeTopGlow.userData.baseScale * (0.94 + Math.sin(t * 2.4) * 0.07))
    treeTopFlare.material.rotation = Math.sin(t * 0.7) * 0.16

    // Gentle living breeze sway on the 3-layer watercolor pine tree (subtle phase offset for authentic depth)
    if (meshes.tree_back) meshes.tree_back.rotation.z = Math.sin(t * 0.65 + 0.8) * 0.006
    if (meshes.tree_front) meshes.tree_front.rotation.z = Math.sin(t * 0.72) * 0.005
    if (meshes.tree_fore) {
      meshes.tree_fore.rotation.z = Math.sin(t * 0.82 - 0.5) * 0.008
      meshes.tree_fore.position.y = meshes.tree_fore.userData.baseY + Math.sin(t * 0.9) * 0.018
    }

    for (let i = 0; i < treeMotes.length; i++) {
      const m = treeMotes[i]
      const a = m.ang + t * m.speed
      m.sp.position.x = 2.15 + Math.cos(a) * m.rad
      m.sp.position.y = m.baseY + Math.sin(t * m.bobSpeed + m.phase) * 0.22
      m.sp.position.z = -0.55 + Math.sin(a) * m.zAmp
      m.sp.material.opacity = 0.28 + 0.36 * (0.5 + 0.5 * Math.sin(t * 1.8 + m.phase))
    }

    // Living kittens gentle breathing & bounce
    if (meshes.hero_cats) {
      catBounce = Math.max(0, catBounce - dt * 2.4)
      const hop = Math.sin(catBounce * Math.PI) * 0.22
      const squash = Math.sin(catBounce * Math.PI * 2) * 0.06
      const breathe = Math.sin(t * 2.2) * 0.015
      meshes.hero_cats.scale.set(1.0 - squash * 0.5, 1.0 + breathe + squash, 1.0)
      meshes.hero_cats.position.y = meshes.hero_cats.userData.baseY + hop + breathe * 0.32
      meshes.hero_cats.rotation.z = Math.sin(t * 1.25) * 0.012
    }

    if (meowMesh.visible) {
      meowMesh.position.y = -0.58 + Math.sin(t * 2.6) * 0.055
      meowMesh.rotation.z = -0.05 + Math.sin(t * 1.8) * 0.04
    }

    // Subtle micro fairy-light twinkles inside the real spruce tree
    for (let i = 0; i < microLights.length; i++) {
      const fl = microLights[i]
      const tw = 0.42 + 0.58 * Math.sin(t * fl.speed + fl.phase)
      fl.sp.scale.setScalar(fl.baseScale * (0.72 + tw * 0.42))
      fl.sp.material.opacity = 0.26 + tw * 0.56
    }

    for (let i = 0; i < bokehOrbs.length; i++) {
      const b = bokehOrbs[i]
      b.sp.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * 0.24
      b.sp.position.x = b.baseX + Math.cos(t * b.speed * 0.7 + b.phase) * 0.18
    }

    const sPos = snowGeo.attributes.position.array
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3
      sPos[idx + 1] -= snowMeta[idx] * dt
      sPos[idx] += Math.sin(t * 0.75 + snowMeta[idx + 1]) * snowMeta[idx + 2] * dt
      if (sPos[idx + 1] < -3.8) {
        sPos[idx + 1] = 8.8
        sPos[idx] = (Math.random() - 0.5) * 22
      }
    }
    snowGeo.attributes.position.needsUpdate = true

    steamBoost = Math.max(0, steamBoost - dt * 0.55)
    steamMat.opacity = 0.28 + steamBoost * 0.26
    const stPos = steamGeo.attributes.position.array
    for (let i = 0; i < steamCount; i++) {
      steamPhase[i] = (steamPhase[i] + dt * (0.28 + steamBoost * 0.16)) % 1.0
      const p = steamPhase[i]
      stPos[i * 3] = -1.04 + Math.sin(p * 5.4 + i) * (0.16 + p * 0.09)
      stPos[i * 3 + 1] = -1.96 + p * (1.02 + steamBoost * 0.32)
      stPos[i * 3 + 2] = 1.24 + Math.cos(p * 4.0 + i) * 0.06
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

    // Physical frosted-glass optical pass: only runs when the foggy window is visible!
    if (frostedWindow.mesh.visible) {
      frostedWindow.mesh.visible = false
      renderer.setRenderTarget(blurRT)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      frostedWindow.mesh.visible = true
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
