import gsap from 'gsap'
import * as THREE from 'three'

/**
 * 1:1 Mental Canvas 14-second 4-bookmark camera choreography + free-roam 2.5D parallax controls.
 *
 * Bookmarks:
 * 1. Opening Side View   (0.0s - 3.0s): Left angled hand-lettering + glowing tree establishing shot
 * 2. Tree Crown Upward   (3.0s - 6.0s): Glide in toward the snowy plum-blossom tree & sparkling ribbons
 * 3. Lantern & Kittens   (6.0s - 9.5s): Sweep across the golden lantern light cone to close-up kittens + tangyuan
 * 4. Grand Finale Reveal (9.5s - 14.0s): Pull back smoothly to reveal the hidden sky-high Winter Solstice blessing
 */

export const BOOKMARKS = {
  opening: {
    pos: { x: -3.25, y: 0.95, z: 9.0 },
    look: { x: -0.15, y: 0.62, z: -0.25 }
  },
  treeCrown: {
    pos: { x: 0.45, y: 1.65, z: 5.15 },
    look: { x: 2.2, y: 1.38, z: -0.65 }
  },
  lanternSweep: {
    pos: { x: -1.15, y: 0.15, z: 4.85 },
    look: { x: -1.85, y: -0.82, z: 1.05 }
  },
  catsClose: {
    pos: { x: -1.28, y: -0.78, z: 4.75 },
    look: { x: -1.72, y: -1.32, z: 1.15 }
  },
  finale: {
    pos: { x: -0.35, y: 0.95, z: 11.45 },
    look: { x: -0.05, y: 0.82, z: -1.35 }
  }
}

export function createCameraTour(camera, domElement, hooks = {}) {
  const state = {
    px: BOOKMARKS.opening.pos.x,
    py: BOOKMARKS.opening.pos.y,
    pz: BOOKMARKS.opening.pos.z,
    lx: BOOKMARKS.opening.look.x,
    ly: BOOKMARKS.opening.look.y,
    lz: BOOKMARKS.opening.look.z,
    openAlpha: 1.0,
    finaleAlpha: 0.0,
    meowAlpha: 0.0
  }

  let mode = 'idle' // 'idle' | 'tour' | 'free'
  let timeline = null
  let portraitFactor = 0

  // Free-roam interactive orbital/parallax offsets around finale viewpoint
  const free = {
    yaw: 0,
    pitch: 0,
    zoom: 0,
    targetYaw: 0,
    targetPitch: 0,
    targetZoom: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    pinchDist: 0
  }

  const lookVec = new THREE.Vector3()
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

  function updateViewport(width, height) {
    const aspect = width / Math.max(height, 1)
    camera.aspect = aspect
    // Automatic mobile 9:16 portrait FOV compensation so neither cats nor plum tree get cropped
    if (aspect < 0.85) {
      portraitFactor = clamp((0.85 - aspect) / 0.42, 0, 1)
      camera.fov = 45 + portraitFactor * 16.5 // smoothly rises up to ~61.5 deg on 9:16 phones
    } else {
      portraitFactor = 0
      camera.fov = 45
    }
    camera.updateProjectionMatrix()
  }

  function applyState(elapsed) {
    // Subtle organic handheld breathing drift
    const breathX = Math.sin(elapsed * 0.55) * (mode === 'free' ? 0.08 : 0.06)
    const breathY = Math.cos(elapsed * 0.43) * (mode === 'free' ? 0.05 : 0.04)

    // Extra pullback on narrow portrait screens so full panorama (kittens + tree + sky blessing) fits cleanly
    const extraZ = portraitFactor * (mode === 'free' ? 3.25 : 2.85)
    const portraitShiftX = portraitFactor * -0.18

    if (mode === 'free') {
      free.yaw += (free.targetYaw - free.yaw) * 0.08
      free.pitch += (free.targetPitch - free.pitch) * 0.08
      free.zoom += (free.targetZoom - free.zoom) * 0.09

      const basePos = BOOKMARKS.finale.pos
      const baseLook = BOOKMARKS.finale.look
      const radius = 11.6 + extraZ + free.zoom
      const baseAngle = Math.atan2(basePos.x - baseLook.x, basePos.z - baseLook.z)
      const angle = baseAngle + free.yaw

      camera.position.set(
        baseLook.x + portraitShiftX + Math.sin(angle) * radius + breathX,
        clamp(basePos.y + free.pitch * 3.2 + breathY, -1.1, 3.6),
        baseLook.z + Math.cos(angle) * radius
      )
      lookVec.set(
        baseLook.x + portraitShiftX + free.yaw * 0.65,
        baseLook.y + free.pitch * 0.55,
        baseLook.z
      )
      camera.lookAt(lookVec)
    } else {
      const zScale = state.pz > 7.0 ? extraZ : extraZ * 0.35
      camera.position.set(state.px + portraitShiftX + breathX, state.py + breathY, state.pz + zScale)
      lookVec.set(state.lx + portraitShiftX * 0.6, state.ly, state.lz)
      camera.lookAt(lookVec)
    }

    hooks.onVisualState?.({
      openAlpha: state.openAlpha,
      finaleAlpha: state.finaleAlpha,
      meowAlpha: state.meowAlpha,
      mode
    })
  }

  function setIdleOpening() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'idle'
    state.px = BOOKMARKS.opening.pos.x
    state.py = BOOKMARKS.opening.pos.y
    state.pz = BOOKMARKS.opening.pos.z
    state.lx = BOOKMARKS.opening.look.x
    state.ly = BOOKMARKS.opening.look.y
    state.lz = BOOKMARKS.opening.look.z
    state.openAlpha = 1.0
    state.finaleAlpha = 0.0
    state.meowAlpha = 0.0
  }

  function startTour() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'tour'
    free.yaw = free.pitch = free.zoom = 0
    free.targetYaw = free.targetPitch = free.targetZoom = 0

    // Reset neatly to Opening Bookmark
    state.px = BOOKMARKS.opening.pos.x
    state.py = BOOKMARKS.opening.pos.y
    state.pz = BOOKMARKS.opening.pos.z
    state.lx = BOOKMARKS.opening.look.x
    state.ly = BOOKMARKS.opening.look.y
    state.lz = BOOKMARKS.opening.look.z
    state.openAlpha = 1.0
    state.finaleAlpha = 0.0
    state.meowAlpha = 0.0

    hooks.onStageChange?.(1, '雪夜初见')

    timeline = gsap.timeline({
      onComplete: () => {
        mode = 'free'
        hooks.onTourComplete?.()
      }
    })

    // Segment 1 (0.0s -> 2.8s): Gentle establishing drift at opening side view
    timeline.to(state, {
      px: -3.2,
      py: 1.08,
      pz: 8.15,
      lx: 0.72,
      ly: 0.68,
      lz: -0.35,
      duration: 2.8,
      ease: 'sine.inOut'
    })

    // Segment 2 (2.8s -> 6.0s): Push in & look up at glowing snow-plum tree crown
    timeline.add(() => hooks.onStageChange?.(2, '梅雪星光'), 2.8)
    timeline.to(
      state,
      {
        px: BOOKMARKS.treeCrown.pos.x,
        py: BOOKMARKS.treeCrown.pos.y,
        pz: BOOKMARKS.treeCrown.pos.z,
        lx: BOOKMARKS.treeCrown.look.x,
        ly: BOOKMARKS.treeCrown.look.y,
        lz: BOOKMARKS.treeCrown.look.z,
        openAlpha: 0.0,
        duration: 2.2,
        ease: 'power2.inOut'
      },
      2.8
    )
    // Subtle orbit around tree crown
    timeline.to(
      state,
      {
        px: 0.95,
        py: 1.92,
        pz: 4.55,
        lx: 2.15,
        ly: 1.55,
        lz: -0.75,
        duration: 1.0,
        ease: 'sine.inOut'
      },
      5.0
    )

    // Segment 3 (6.0s -> 9.6s): Sweep gracefully past the vintage streetlamp to close-up kittens & tangyuan
    timeline.add(() => hooks.onStageChange?.(3, '暖灯喵语'), 6.0)
    timeline.to(
      state,
      {
        px: BOOKMARKS.lanternSweep.pos.x,
        py: BOOKMARKS.lanternSweep.pos.y,
        pz: BOOKMARKS.lanternSweep.pos.z,
        lx: BOOKMARKS.lanternSweep.look.x,
        ly: BOOKMARKS.lanternSweep.look.y,
        lz: BOOKMARKS.lanternSweep.look.z,
        duration: 1.5,
        ease: 'power2.inOut'
      },
      6.0
    )
    timeline.to(
      state,
      {
        px: BOOKMARKS.catsClose.pos.x,
        py: BOOKMARKS.catsClose.pos.y,
        pz: BOOKMARKS.catsClose.pos.z,
        lx: BOOKMARKS.catsClose.look.x,
        ly: BOOKMARKS.catsClose.look.y,
        lz: BOOKMARKS.catsClose.look.z,
        meowAlpha: 1.0,
        duration: 1.35,
        ease: 'power2.out'
      },
      7.45
    )
    // Linger warmly on the smiling kittens & steaming tangyuan
    timeline.to(
      state,
      {
        px: -1.68,
        py: -0.76,
        pz: 4.52,
        lx: -1.94,
        ly: -1.24,
        lz: 0.88,
        duration: 0.9,
        ease: 'sine.inOut'
      },
      8.8
    )

    // Segment 4 (9.7s -> 14.0s): Cinematic pullback + subtle arc revealing the high sky blessing!
    timeline.add(() => hooks.onStageChange?.(4, '冬至安康'), 9.7)
    timeline.to(
      state,
      {
        px: BOOKMARKS.finale.pos.x,
        py: BOOKMARKS.finale.pos.y,
        pz: BOOKMARKS.finale.pos.z,
        lx: BOOKMARKS.finale.look.x,
        ly: BOOKMARKS.finale.look.y,
        lz: BOOKMARKS.finale.look.z,
        meowAlpha: 0.82,
        duration: 3.7,
        ease: 'power2.inOut'
      },
      9.7
    )
    // Reveal the sky-high calligraphy smoothly as the wide night sky opens up
    timeline.to(
      state,
      {
        finaleAlpha: 1.0,
        duration: 2.1,
        ease: 'power2.out'
      },
      11.1
    )
  }

  function jumpToFinaleInstant() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'free'
    state.px = BOOKMARKS.finale.pos.x
    state.py = BOOKMARKS.finale.pos.y
    state.pz = BOOKMARKS.finale.pos.z
    state.lx = BOOKMARKS.finale.look.x
    state.ly = BOOKMARKS.finale.look.y
    state.lz = BOOKMARKS.finale.look.z
    state.openAlpha = 0.0
    state.finaleAlpha = 1.0
    state.meowAlpha = 0.82
    free.yaw = free.pitch = free.zoom = 0
    free.targetYaw = free.targetPitch = free.targetZoom = 0
  }

  // Pointer & touch parallax drag + pinch/wheel zoom (active in free-roam mode)
  const pointers = new Map()

  function onPointerDown(e) {
    if (mode !== 'free') return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      free.dragging = true
      free.lastX = e.clientX
      free.lastY = e.clientY
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      free.pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
    }
    domElement.setPointerCapture?.(e.pointerId)
  }

  function onPointerMove(e) {
    if (mode !== 'free') return
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (free.pinchDist > 0) {
        const delta = (free.pinchDist - dist) * 0.02
        free.targetZoom = clamp(free.targetZoom + delta, -4.8, 2.4)
      }
      free.pinchDist = dist
      return
    }
    if (!free.dragging) return
    const dx = e.clientX - free.lastX
    const dy = e.clientY - free.lastY
    free.lastX = e.clientX
    free.lastY = e.clientY
    free.targetYaw = clamp(free.targetYaw - dx * 0.0022, -0.44, 0.44)
    free.targetPitch = clamp(free.targetPitch + dy * 0.002, -0.34, 0.38)
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) free.pinchDist = 0
    if (pointers.size === 0) free.dragging = false
  }

  function onWheel(e) {
    if (mode !== 'free') return
    e.preventDefault()
    free.targetZoom = clamp(free.targetZoom + e.deltaY * 0.004, -4.8, 2.4)
  }

  domElement.addEventListener('pointerdown', onPointerDown)
  domElement.addEventListener('pointermove', onPointerMove)
  domElement.addEventListener('pointerup', onPointerUp)
  domElement.addEventListener('pointercancel', onPointerUp)
  domElement.addEventListener('wheel', onWheel, { passive: false })

  return {
    updateViewport,
    applyState,
    setIdleOpening,
    startTour,
    jumpToFinaleInstant,
    getMode: () => mode
  }
}
