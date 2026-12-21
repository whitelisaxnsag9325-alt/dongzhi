import gsap from 'gsap'
import * as THREE from 'three'

/**
 * V2 Kinetic Mental Canvas 14.5-second 4-act camera choreography:
 * - Subtle Dutch roll angles, accelerating pass-through past foreground frosted glass,
 *   swooping crown orbit with mid-flight glass poetry reveal, lantern-dive to lively kittens,
 *   and grand arcing pullback unveiling the sky-high frosted-glass blessing.
 */

export const BOOKMARKS = {
  opening: {
    pos: { x: -3.25, y: 0.92, z: 9.1 },
    look: { x: -0.25, y: 0.65, z: 0.1 },
    roll: -0.042
  },
  passGlass: {
    pos: { x: -1.15, y: 1.48, z: 5.15 },
    look: { x: 1.55, y: 1.38, z: -0.45 },
    roll: 0.032
  },
  treeCrown: {
    pos: { x: 0.65, y: 1.72, z: 4.85 },
    look: { x: 2.05, y: 1.62, z: -0.52 },
    roll: 0.045
  },
  treeOrbit: {
    pos: { x: 1.35, y: 2.15, z: 4.45 },
    look: { x: 1.78, y: 1.75, z: -0.45 },
    roll: 0.018
  },
  lanternTop: {
    pos: { x: -1.65, y: 1.45, z: 4.25 },
    look: { x: -2.25, y: 0.15, z: 0.78 },
    roll: -0.036
  },
  catsClose: {
    pos: { x: -1.25, y: -0.82, z: 4.65 },
    look: { x: -1.72, y: -1.32, z: 1.15 },
    roll: 0.0
  },
  finaleArc: {
    pos: { x: 0.65, y: 0.65, z: 8.4 },
    look: { x: 0.15, y: 0.72, z: -1.1 },
    roll: 0.022
  },
  finale: {
    pos: { x: -0.32, y: 0.96, z: 11.45 },
    look: { x: -0.05, y: 0.84, z: -1.35 },
    roll: 0.0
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
    roll: 0.0,
    // Spatial frosted-glass text choreography uniforms
    openAlpha: 1.0,
    openReveal: 1.0,
    openSweep: -0.6,
    midAlpha: 0.0,
    midReveal: 0.0,
    midSweep: -0.6,
    finaleAlpha: 0.0,
    finaleReveal: 0.0,
    finaleSweep: -0.6,
    // Playful kitten "喵~" pop-in
    meowAlpha: 0.0,
    meowScale: 0.35
  }

  let mode = 'idle'
  let timeline = null
  let portraitFactor = 0

  const free = {
    yaw: 0,
    pitch: 0,
    zoom: 0,
    targetYaw: 0,
    targetPitch: 0,
    targetZoom: 0,
    dragging: false,
    movedDist: 0,
    lastX: 0,
    lastY: 0,
    pinchDist: 0
  }

  const lookVec = new THREE.Vector3()
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

  function updateViewport(width, height) {
    const aspect = width / Math.max(height, 1)
    camera.aspect = aspect
    if (aspect < 0.85) {
      portraitFactor = clamp((0.85 - aspect) / 0.42, 0, 1)
      camera.fov = 45 + portraitFactor * 16.5
    } else {
      portraitFactor = 0
      camera.fov = 45
    }
    camera.updateProjectionMatrix()
  }

  function applyState(elapsed) {
    const breathX = Math.sin(elapsed * 0.65) * (mode === 'free' ? 0.09 : 0.055)
    const breathY = Math.cos(elapsed * 0.52) * (mode === 'free' ? 0.055 : 0.038)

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
      // Subtle responsive banking when dragging horizontally
      camera.rotation.z += -free.yaw * 0.035
    } else {
      const zScale = state.pz > 7.0 ? extraZ : extraZ * 0.35
      camera.position.set(state.px + portraitShiftX + breathX, state.py + breathY, state.pz + zScale)
      lookVec.set(state.lx + portraitShiftX * 0.6, state.ly, state.lz)
      camera.lookAt(lookVec)
      if (Math.abs(state.roll) > 0.0001) {
        camera.rotation.z += state.roll
      }
    }

    hooks.onVisualState?.(state, mode)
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
    state.roll = -0.015
    state.openAlpha = 1.0
    state.openReveal = 1.0
    state.openSweep = 0.45
    state.midAlpha = 0.0
    state.midReveal = 0.0
    state.midSweep = -0.6
    state.finaleAlpha = 0.0
    state.finaleReveal = 0.0
    state.finaleSweep = -0.6
    state.meowAlpha = 0.0
    state.meowScale = 0.35
  }

  function startTour() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'tour'
    free.yaw = free.pitch = free.zoom = 0
    free.targetYaw = free.targetPitch = free.targetZoom = 0

    state.px = BOOKMARKS.opening.pos.x
    state.py = BOOKMARKS.opening.pos.y
    state.pz = BOOKMARKS.opening.pos.z
    state.lx = BOOKMARKS.opening.look.x
    state.ly = BOOKMARKS.opening.look.y
    state.lz = BOOKMARKS.opening.look.z
    state.roll = BOOKMARKS.opening.roll
    state.openAlpha = 1.0
    state.openReveal = 0.0
    state.openSweep = -0.5
    state.midAlpha = 0.0
    state.midReveal = 0.0
    state.midSweep = -0.5
    state.finaleAlpha = 0.0
    state.finaleReveal = 0.0
    state.finaleSweep = -0.5
    state.meowAlpha = 0.0
    state.meowScale = 0.35

    hooks.onStageChange?.(1, '玻璃穿镜 · 雪夜初见')
    hooks.onSfx?.('chime')

    timeline = gsap.timeline({
      onComplete: () => {
        mode = 'free'
        hooks.onTourComplete?.()
      }
    })

    // ACT 1 (0.0s -> 3.0s): Frosted-glass calligraphy sweeps alive, then camera glides past the glass pane!
    timeline.to(state, { openReveal: 1.0, duration: 1.15, ease: 'power2.out' }, 0.05)
    timeline.to(state, { openSweep: 1.65, duration: 1.45, ease: 'sine.inOut' }, 0.45)
    timeline.to(
      state,
      {
        px: -2.65,
        py: 1.12,
        pz: 7.75,
        lx: 0.25,
        ly: 0.88,
        lz: -0.15,
        roll: -0.025,
        duration: 1.95,
        ease: 'sine.inOut'
      },
      0.0
    )

    // Accelerating kinetic pass-through right past the foreground glass pane!
    timeline.add(() => hooks.onSfx?.('whoosh'), 1.9)
    timeline.to(
      state,
      {
        px: BOOKMARKS.passGlass.pos.x,
        py: BOOKMARKS.passGlass.pos.y,
        pz: BOOKMARKS.passGlass.pos.z,
        lx: BOOKMARKS.passGlass.look.x,
        ly: BOOKMARKS.passGlass.look.y,
        lz: BOOKMARKS.passGlass.look.z,
        roll: BOOKMARKS.passGlass.roll,
        duration: 1.3,
        ease: 'power3.inOut'
      },
      1.95
    )
    timeline.to(state, { openAlpha: 0.0, duration: 0.72, ease: 'power2.in' }, 2.35)

    // ACT 2 (3.25s -> 6.6s): Swoop upward around glowing plum-pine crown & reveal mid-flight spatial glass poetry!
    timeline.add(() => {
      hooks.onStageChange?.(2, '梅雪流光 · 星带萦绕')
      hooks.onSfx?.('chime')
    }, 3.25)

    timeline.to(
      state,
      {
        px: BOOKMARKS.treeCrown.pos.x,
        py: BOOKMARKS.treeCrown.pos.y,
        pz: BOOKMARKS.treeCrown.pos.z,
        lx: BOOKMARKS.treeCrown.look.x,
        ly: BOOKMARKS.treeCrown.look.y,
        lz: BOOKMARKS.treeCrown.look.z,
        roll: BOOKMARKS.treeCrown.roll,
        duration: 1.45,
        ease: 'power2.out'
      },
      3.25
    )
    timeline.to(state, { midAlpha: 1.0, midReveal: 1.0, duration: 1.25, ease: 'power2.out' }, 3.45)
    timeline.to(state, { midSweep: 1.65, duration: 1.5, ease: 'sine.inOut' }, 4.0)

    timeline.to(
      state,
      {
        px: BOOKMARKS.treeOrbit.pos.x,
        py: BOOKMARKS.treeOrbit.pos.y,
        pz: BOOKMARKS.treeOrbit.pos.z,
        lx: BOOKMARKS.treeOrbit.look.x,
        ly: BOOKMARKS.treeOrbit.look.y,
        lz: BOOKMARKS.treeOrbit.look.z,
        roll: BOOKMARKS.treeOrbit.roll,
        duration: 1.75,
        ease: 'sine.inOut'
      },
      4.7
    )

    // ACT 3 (6.45s -> 10.2s): Swoop past vintage lantern top & dive down the golden cone to smiling kittens!
    timeline.add(() => {
      hooks.onStageChange?.(3, '暖灯俯冲 · 围巾喵语')
      hooks.onSfx?.('whooshDown')
    }, 6.45)
    timeline.to(state, { midAlpha: 0.0, duration: 0.65, ease: 'power2.in' }, 6.35)

    timeline.to(
      state,
      {
        px: BOOKMARKS.lanternTop.pos.x,
        py: BOOKMARKS.lanternTop.pos.y,
        pz: BOOKMARKS.lanternTop.pos.z,
        lx: BOOKMARKS.lanternTop.look.x,
        ly: BOOKMARKS.lanternTop.look.y,
        lz: BOOKMARKS.lanternTop.look.z,
        roll: BOOKMARKS.lanternTop.roll,
        duration: 1.35,
        ease: 'power2.inOut'
      },
      6.45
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
        roll: 0.0,
        duration: 1.45,
        ease: 'power3.out'
      },
      7.75
    )

    // Bouncy "喵~" bubble pop + playful synthesized meow!
    timeline.add(() => hooks.onSfx?.('meow'), 8.45)
    timeline.to(state, { meowAlpha: 1.0, duration: 0.45, ease: 'power2.out' }, 8.35)
    timeline.to(state, { meowScale: 1.0, duration: 0.68, ease: 'back.out(2.2)' }, 8.35)

    // Warm intimate hover over kittens & steaming tangyuan
    timeline.to(
      state,
      {
        px: -1.55,
        py: -0.86,
        pz: 4.82,
        lx: -1.72,
        ly: -1.30,
        lz: 1.15,
        duration: 1.0,
        ease: 'sine.inOut'
      },
      9.2
    )

    // ACT 4 (10.2s -> 14.5s): Sweeping panoramic arc pullback + breathtaking frosted-glass finale reveal!
    timeline.add(() => {
      hooks.onStageChange?.(4, '冬至安康 · 雪夜彩蛋')
      hooks.onSfx?.('whoosh')
    }, 10.2)

    timeline.to(
      state,
      {
        px: BOOKMARKS.finaleArc.pos.x,
        py: BOOKMARKS.finaleArc.pos.y,
        pz: BOOKMARKS.finaleArc.pos.z,
        lx: BOOKMARKS.finaleArc.look.x,
        ly: BOOKMARKS.finaleArc.look.y,
        lz: BOOKMARKS.finaleArc.look.z,
        roll: BOOKMARKS.finaleArc.roll,
        duration: 1.65,
        ease: 'power2.inOut'
      },
      10.2
    )

    timeline.to(
      state,
      {
        px: BOOKMARKS.finale.pos.x,
        py: BOOKMARKS.finale.pos.y,
        pz: BOOKMARKS.finale.pos.z,
        lx: BOOKMARKS.finale.look.x,
        ly: BOOKMARKS.finale.look.y,
        lz: BOOKMARKS.finale.look.z,
        roll: 0.0,
        meowAlpha: 0.86,
        duration: 2.65,
        ease: 'power2.out'
      },
      11.85
    )

    // Frosted-glass sky calligraphy illuminates stroke-by-stroke with a crystal sheen!
    timeline.add(() => hooks.onSfx?.('grandChime'), 11.55)
    timeline.to(state, { finaleAlpha: 1.0, duration: 0.35, ease: 'none' }, 11.45)
    timeline.to(state, { finaleReveal: 1.0, duration: 2.15, ease: 'power2.inOut' }, 11.5)
    timeline.to(state, { finaleSweep: 1.65, duration: 1.8, ease: 'sine.inOut' }, 12.6)
  }

  function jumpToAct2Instant() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'tour'
    state.px = BOOKMARKS.treeCrown.pos.x
    state.py = BOOKMARKS.treeCrown.pos.y
    state.pz = BOOKMARKS.treeCrown.pos.z
    state.lx = BOOKMARKS.treeCrown.look.x
    state.ly = BOOKMARKS.treeCrown.look.y
    state.lz = BOOKMARKS.treeCrown.look.z
    state.roll = BOOKMARKS.treeCrown.roll
    state.openAlpha = 0.0
    state.openReveal = 0.0
    state.midAlpha = 1.0
    state.midReveal = 1.0
    state.midSweep = 0.65
    state.finaleAlpha = 0.0
    state.finaleReveal = 0.0
    state.meowAlpha = 0.0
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
    state.roll = 0.0
    state.openAlpha = 0.0
    state.openReveal = 0.0
    state.midAlpha = 0.0
    state.midReveal = 0.0
    state.finaleAlpha = 1.0
    state.finaleReveal = 1.0
    state.finaleSweep = 1.65
    state.meowAlpha = 0.86
    state.meowScale = 1.0
    free.yaw = free.pitch = free.zoom = 0
    free.targetYaw = free.targetPitch = free.targetZoom = 0
  }

  function triggerFinaleSweepReplay() {
    state.finaleSweep = -0.55
    gsap.to(state, { finaleSweep: 1.65, duration: 1.6, ease: 'sine.inOut' })
  }

  // Pointer & touch parallax drag + tap detection (passes clean taps to scene raycaster!)
  const pointers = new Map()

  function onPointerDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      free.dragging = mode === 'free'
      free.movedDist = 0
      free.lastX = e.clientX
      free.lastY = e.clientY
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      free.pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
    }
    if (mode === 'free') domElement.setPointerCapture?.(e.pointerId)
  }

  function onPointerMove(e) {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    if (mode !== 'free') return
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
    free.movedDist += Math.hypot(dx, dy)
    free.lastX = e.clientX
    free.lastY = e.clientY
    free.targetYaw = clamp(free.targetYaw - dx * 0.0022, -0.44, 0.44)
    free.targetPitch = clamp(free.targetPitch + dy * 0.002, -0.34, 0.38)
  }

  function onPointerUp(e) {
    const wasTap = pointers.size === 1 && free.movedDist < 10
    pointers.delete(e.pointerId)
    if (pointers.size < 2) free.pinchDist = 0
    if (pointers.size === 0) free.dragging = false
    if (wasTap && mode !== 'idle') {
      hooks.onTap?.(e.clientX, e.clientY)
    }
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
    jumpToAct2Instant,
    jumpToFinaleInstant,
    triggerFinaleSweepReplay,
    getMode: () => mode
  }
}
