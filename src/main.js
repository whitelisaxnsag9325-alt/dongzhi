import './style.css'
import * as THREE from 'three'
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
  createMeowTexture
} from './text.layer.js'
import { loadTextureWithMirrors, prefetchAudioBlob } from './cdn.js'

const $ = (sel) => document.querySelector(sel)
const isMobile = /Mobi|Android|iPhone|iPad|MicroMessenger/i.test(navigator.userAgent) || window.innerWidth < 768

// Prevent duplicate mount when multiple CDN mirrors race and more than one resolves
const SHOULD_MOUNT = !window.__winterSolsticeMounted
if (SHOULD_MOUNT) window.__winterSolsticeMounted = true

let currentBlessing = readBlessingFromUrl()

// Update gate overlay text to reflect URL params right away
function syncGateCopy(b) {
  const gt = $('#gate-title')
  const gs = $('#gate-sub')
  if (gt) gt.textContent = b.main
  if (gs) gs.textContent = b.from ? `${b.sub} · ${b.from}` : b.sub
  document.title = `${b.main} · 2.5D 手绘冬至雪夜`
}
syncGateCopy(currentBlessing)

// Toast helper
let toastTimer = null
function showToast(text, duration = 2600) {
  const el = $('#toast')
  if (!el) return
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), duration)
}

// Create soft radial glow sprite texture (for lamp cores, tree star, snow & dust particles)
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

function makeSnowflakeTexture(size = 64) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const r = size / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  g.addColorStop(0.0, 'rgba(255,255,255,1)')
  g.addColorStop(0.38, 'rgba(235,245,255,0.82)')
  g.addColorStop(0.75, 'rgba(180,215,255,0.22)')
  g.addColorStop(1.0, 'rgba(160,200,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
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
  bgm.volume = 0.56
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
  if (!bgm) return
  bgm.play()?.then(syncSoundUi).catch(syncSoundUi)
}

function toggleBgm() {
  if (!bgm) return
  if (bgm.paused) {
    audioWanted = true
    bgm.play()?.then(syncSoundUi).catch(() => showToast('请再轻触一次开启音乐'))
  } else {
    audioWanted = false
    bgm.pause()
    syncSoundUi()
  }
}

document.addEventListener('WeixinJSBridgeReady', () => {
  if (audioWanted && bgm && bgm.paused) bgm.play()?.then(syncSoundUi).catch(() => {})
})

document.addEventListener('visibilitychange', () => {
  if (!bgm) return
  if (document.hidden) bgm.pause()
  else if (audioWanted) bgm.play()?.catch(() => {})
})

soundBtn?.addEventListener('click', (e) => {
  e.stopPropagation()
  toggleBgm()
})

// ---------- Main 2.5D Three.js Scene ----------
async function initScene() {
  // Wait briefly (max 800ms) for the lightweight 116KB calligraphy WOFF2 so canvas text uses authentic brushwork
  await Promise.race([
    document.fonts?.load('400 48px CalligraphySC').catch(() => {}),
    new Promise((r) => setTimeout(r, 800))
  ])

  const wrap = $('#canvas-wrap')
  const width = window.innerWidth
  const height = window.innerHeight

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x07122c)
  scene.fog = new THREE.FogExp2(0x0a193d, 0.016)

  const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 60)

  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    powerPreference: 'high-performance',
    alpha: false
  })
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.55)
  renderer.setPixelRatio(dpr)
  renderer.setSize(width, height)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.outputColorSpace = THREE.SRGBColorSpace
  wrap.appendChild(renderer.domElement)

  // Post-processing: RenderPass + UnrealBloomPass (Dreamy Mental Canvas pastel glow) + OutputPass
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(dpr)
  composer.setSize(width, height)
  composer.addPass(new RenderPass(scene, camera))
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.42, // strength
    0.65, // radius
    0.72  // threshold
  )
  composer.addPass(bloomPass)
  composer.addPass(new OutputPass())

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)

  // Load all unique static WebP textures in parallel via China-5G multi-CDN racing
  const uniqueFiles = [...new Set(LAYER_DEFS.filter((d) => d.file).map((d) => d.file))]
  const loadedEntries = await Promise.all(
    uniqueFiles.map(async (file) => [file, await loadTextureWithMirrors(THREE, file, maxAniso)])
  )
  const textureMap = new Map(loadedEntries)

  // Dynamic high-res calligraphy text textures
  const textPair = createTextLayerPair(currentBlessing)

  // Build 2.5D spatial planes
  const meshes = {}
  for (const def of LAYER_DEFS) {
    let map = null
    if (def.dynamic === 'opening') map = textPair.openTexture
    else if (def.dynamic === 'finale') map = textPair.finaleTexture
    else map = textureMap.get(def.file)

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

  // Soft exponential-falloff radial warm glow halos (zero hard disc edge)
  const warmGlowTex = makeSoftDiscTexture([
    [0.0, 'rgba(255, 248, 220, 0.92)'],
    [0.18, 'rgba(255, 222, 148, 0.52)'],
    [0.44, 'rgba(255, 188, 96, 0.16)'],
    [0.74, 'rgba(255, 160, 72, 0.03)'],
    [1.0, 'rgba(255, 150, 60, 0.0)']
  ])

  const makeGlowSprite = (x, y, z, scale, opacity = 0.72) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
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

  const lanternGlowMain = makeGlowSprite(-2.55, 0.74, 0.74, 1.75, 0.68)
  const lanternGlowFar = makeGlowSprite(-0.45, 0.16, -1.72, 1.2, 0.48)
  const treeStarGlow = makeGlowSprite(2.25, 4.02, -0.46, 1.75, 0.72)

  // Cute floating "喵~" hand-drawn doodle right above the smiling kittens
  const meowTex = createMeowTexture()
  const meowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.58),
    new THREE.MeshBasicMaterial({
      map: meowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  )
  meowMesh.position.set(-1.18, -0.60, 1.24)
  meowMesh.rotation.set(0, 0.14, -0.06)
  meowMesh.renderOrder = 15
  scene.add(meowMesh)

  // ---------- 3D Atmospheric Particle Systems ----------
  const snowTex = makeSnowflakeTexture(64)

  // 1. 3D Winter Snowfall (layered depth across Z from -6 to +7)
  const snowCount = isMobile ? 320 : 520
  const snowPos = new Float32Array(snowCount * 3)
  const snowMeta = new Float32Array(snowCount * 3) // fallSpeed, phase, swayAmp
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 20
    snowPos[i * 3 + 1] = Math.random() * 12 - 3.5
    snowPos[i * 3 + 2] = Math.random() * 13 - 6
    snowMeta[i * 3] = 0.35 + Math.random() * 0.55
    snowMeta[i * 3 + 1] = Math.random() * Math.PI * 2
    snowMeta[i * 3 + 2] = 0.25 + Math.random() * 0.45
  }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowMat = new THREE.PointsMaterial({
    map: snowTex,
    size: isMobile ? 0.19 : 0.16,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xe6f2ff
  })
  const snowPoints = new THREE.Points(snowGeo, snowMat)
  snowPoints.renderOrder = 16
  scene.add(snowPoints)

  // 2. 3D Swirling Golden Starlight Ribbons orbiting the Winter Plum-Pine Tree
  // (Gives unmistakable 3D parallax volume during Camera 2's close-up crown orbit!)
  const orbitCount = isMobile ? 110 : 170
  const orbitPos = new Float32Array(orbitCount * 3)
  const orbitColors = new Float32Array(orbitCount * 3)
  const orbitData = []
  const cGold = new THREE.Color(0xffe092)
  const cIce = new THREE.Color(0xa6dcff)
  const cPlum = new THREE.Color(0xff7d8a)

  for (let i = 0; i < orbitCount; i++) {
    const t = i / orbitCount
    const turns = 4.2
    const ang = t * Math.PI * 2 * turns + (Math.random() - 0.5) * 0.45
    const y = -2.2 + t * 6.3 + (Math.random() - 0.5) * 0.25
    const r = (2.65 * (1 - t * 0.84) + 0.28) + (Math.random() - 0.5) * 0.22
    orbitData.push({ ang, y, r, speed: 0.16 + Math.random() * 0.14, phase: Math.random() * 6.28 })
    orbitPos[i * 3] = 2.25 + Math.cos(ang) * r
    orbitPos[i * 3 + 1] = y
    orbitPos[i * 3 + 2] = -0.92 + Math.sin(ang) * r * 0.58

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
      size: isMobile ? 0.28 : 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  )
  orbitPoints.renderOrder = 14
  scene.add(orbitPoints)

  // 3. Gentle Rising Steam Wisps above the Tangyuan Bowl
  const steamCount = 22
  const steamPos = new Float32Array(steamCount * 3)
  const steamPhase = new Float32Array(steamCount)
  for (let i = 0; i < steamCount; i++) {
    steamPhase[i] = Math.random()
  }
  const steamGeo = new THREE.BufferGeometry()
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3))
  const steamPoints = new THREE.Points(
    steamGeo,
    new THREE.PointsMaterial({
      map: snowTex,
      size: 0.34,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfff5e4
    })
  )
  steamPoints.renderOrder = 15
  scene.add(steamPoints)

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
      if (stageLabel) stageLabel.textContent = '自由漫游雪夜'
      dragHint?.classList.add('visible')
      clearTimeout(dragHintTimer)
      dragHintTimer = setTimeout(() => dragHint?.classList.remove('visible'), 5200)
    },
    onVisualState({ openAlpha, finaleAlpha, meowAlpha }) {
      if (meshes.text_opening) {
        meshes.text_opening.material.opacity = openAlpha
        meshes.text_opening.visible = openAlpha > 0.01
      }
      if (meshes.text_finale) {
        meshes.text_finale.material.opacity = finaleAlpha
        meshes.text_finale.visible = finaleAlpha > 0.01
      }
      meowMesh.material.opacity = meowAlpha
      meowMesh.visible = meowAlpha > 0.01
    }
  })

  tour.updateViewport(width, height)
  tour.setIdleOpening()

  // Handle Resize (with mobile portrait FOV compensation)
  window.addEventListener('resize', () => {
    const w = window.innerWidth
    const h = window.innerHeight
    tour.updateViewport(w, h)
    renderer.setSize(w, h)
    composer.setSize(w, h)
    bloomPass.resolution.set(w, h)
  })

  // Opening Gate Click -> Unlock Audio & Launch 14s Mental Canvas Camera Choreography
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

  // Replay Button
  $('#btn-replay')?.addEventListener('click', () => {
    if (audioWanted && bgm && bgm.paused) playBgm()
    tour.startTour()
  })

  // Custom Blessing Modal Logic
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
      openSub: currentBlessing.openSub
    }
    textPair.update(currentBlessing)
    syncGateCopy(currentBlessing)
    // Show finale panorama immediately so user sees their custom sky text right away!
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    tour.jumpToFinaleInstant()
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
    showToast('已更新高空祝福文字')
  })
  $('#custom-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const shareUrl = applyCustomBlessing()
    try {
      window.history.replaceState(null, '', shareUrl)
    } catch {}
    try {
      await copyText(shareUrl)
      closeModal()
      showToast('专属祝福链接已复制，快发给 TA 吧 ✦', 3200)
    } catch {
      closeModal()
      showToast('祝福已更新，可直接复制浏览器地址栏分享', 3200)
    }
  })

  // Optional debug helper for automated visual verification (e.g. ?shot=1..4)
  const debugShot = new URLSearchParams(window.location.search).get('shot')
  if (debugShot) {
    gate?.classList.add('hidden')
    hudBottom?.classList.add('visible')
    if (debugShot === '4') {
      tour.jumpToFinaleInstant()
      if (stageLabel) stageLabel.textContent = '冬至安康'
      stagePill?.classList.add('visible')
    } else {
      window.__tour = tour
    }
  }
  window.__sceneDebug = { tour, meshes, camera }

  // ---------- Main Render Loop ----------
  const clock = new THREE.Clock()

  function animate() {
    requestAnimationFrame(animate)
    const dt = Math.min(clock.getDelta(), 0.05)
    const t = clock.elapsedTime

    // 1. Update camera bookmark / free-roam parallax
    tour.applyState(t)

    // 2. Soft breathing on lantern light cones & star halos
    const pulse = 0.94 + Math.sin(t * 2.1) * 0.06
    if (meshes.light_cone) meshes.light_cone.material.opacity = 0.68 * pulse
    if (meshes.light_cone_far) meshes.light_cone_far.material.opacity = 0.42 * (0.95 + Math.cos(t * 1.7) * 0.05)

    lanternGlowMain.scale.setScalar(lanternGlowMain.userData.baseScale * (0.96 + Math.sin(t * 2.4) * 0.05))
    lanternGlowFar.scale.setScalar(lanternGlowFar.userData.baseScale * (0.96 + Math.cos(t * 2.0) * 0.05))
    treeStarGlow.scale.setScalar(treeStarGlow.userData.baseScale * (0.92 + Math.sin(t * 2.8) * 0.1))

    // Gentle bob on cute "喵~" doodle
    if (meowMesh.visible) {
      meowMesh.position.y = -0.60 + Math.sin(t * 2.6) * 0.06
      meowMesh.rotation.z = -0.06 + Math.sin(t * 1.8) * 0.04
    }

    // 3. Animate 3D snowfall
    const sPos = snowGeo.attributes.position.array
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3
      sPos[idx + 1] -= snowMeta[idx] * dt
      sPos[idx] += Math.sin(t * 0.75 + snowMeta[idx + 1]) * snowMeta[idx + 2] * dt
      if (sPos[idx + 1] < -3.6) {
        sPos[idx + 1] = 8.4
        sPos[idx] = (Math.random() - 0.5) * 20
      }
    }
    snowGeo.attributes.position.needsUpdate = true

    // 4. Animate swirling tree starlight dust
    const oPos = orbitGeo.attributes.position.array
    for (let i = 0; i < orbitCount; i++) {
      const d = orbitData[i]
      const a = d.ang + t * d.speed
      oPos[i * 3] = 2.25 + Math.cos(a) * d.r
      oPos[i * 3 + 1] = d.y + Math.sin(t * 1.4 + d.phase) * 0.08
      oPos[i * 3 + 2] = -0.92 + Math.sin(a) * d.r * 0.58
    }
    orbitGeo.attributes.position.needsUpdate = true

    // 5. Animate gentle rising steam wisps above the tangyuan bowl
    const stPos = steamGeo.attributes.position.array
    for (let i = 0; i < steamCount; i++) {
      steamPhase[i] = (steamPhase[i] + dt * 0.28) % 1.0
      const p = steamPhase[i]
      stPos[i * 3] = -1.04 + Math.sin(p * 5.2 + i) * 0.16
      stPos[i * 3 + 1] = -1.96 + p * 0.95
      stPos[i * 3 + 2] = 1.24 + Math.cos(p * 4.0 + i) * 0.06
    }
    steamGeo.attributes.position.needsUpdate = true

    composer.render()
  }

  // Reveal scene!
  window.__bootOk = true
  $('#loading')?.classList.add('hidden')
  animate()

  // Background prefetch BGM into memory Blob 120ms after first frame (zero boot block!)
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
