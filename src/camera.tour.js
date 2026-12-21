import gsap from 'gsap'
import * as THREE from 'three'

/**
 * V4 Silky One-Take Cinematic Camera Choreography (13.6s):
 * - Zero dizzying Dutch roll tilts; zero extreme side angles that flatten 2.5D layers.
 * - Effortless, fluid continuous dolly-in through the frosted glass -> gentle upward tree caress
 *   -> horizontal arc glide to warm lamp & kittens -> seamless steady pullback behind Frosted Window 2!
 */

export const WINDOW_Z = 7.4

export const BOOKMARKS = {
  behindWindow: {
    pos: { x: -0.20, y: 0.86, z: 10.6 },
    look: { x: -0.05, y: 0.82, z: -1.2 }
  },
  throughGlass: {
    pos: { x: 0.28, y: 1.12, z: 6.05 },
    look: { x: 1.35, y: 1.24, z: -0.6 }
  },
  treeClose: {
    pos: { x: 1.12, y: 1.56, z: 4.85 },
    look: { x: 2.08, y: 1.58, z: -0.65 }
  },
  treeDrift: {
    pos: { x: 1.52, y: 1.88, z: 4.65 },
    look: { x: 1.98, y: 1.66, z: -0.65 }
  },
  lanternGlide: {
    pos: { x: -0.88, y: 0.42, z: 4.95 },
    look: { x: -1.85, y: -0.58, z: 0.85 }
  },
  catsClose: {
    pos: { x: -1.42, y: -0.84, z: 4.78 },
    look: { x: -1.74, y: -1.32, z: 1.15 }
  },
  pullbackArc: {
    pos: { x: -0.45, y: 0.48, z: 6.85 },
    look: { x: -0.15, y: 0.65, z: -1.0 }
  }
}

export function createCameraTour(camera, domElement, hooks = {}) {
  const state = {
    px: BOOKMARKS.behindWindow.pos.x,
    py: BOOKMARKS.behindWindow.pos.y,
    pz: BOOKMARKS.behindWindow.pos.z,
    lx: BOOKMARKS.behindWindow.look.x,
    ly: BOOKMARKS.behindWindow.look.y,
    lz: BOOKMARKS.behindWindow.look.z,
    windowOpacity: 1.0,
    windowSheen: 0.25,
    meowAlpha: 0.0,
    meowScale: 0.4
  }

  let mode = 'idle'
  let interactTool = 'wipe'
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
    wiping: false,
    movedDist: 0,
    lastX: 0,
    lastY: 0,
    pinchDist: 0
  }

  const lookVec = new THREE.Vector3()
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

  function updateViewport(width, height, dpr = 1) {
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
    hooks.onViewportUpdate?.(aspect, portraitFactor, width * dpr, height * dpr)
  }

  function applyState(elapsed) {
    const breathX = Math.sin(elapsed * 0.52) * (mode === 'free' ? 0.05 : 0.035)
    const breathY = Math.cos(elapsed * 0.42) * (mode === 'free' ? 0.032 : 0.024)

    const portraitZ = portraitFactor * 2.2
    const portraitShiftX = portraitFactor * -0.14

    if (mode === 'free') {
      free.yaw += (free.targetYaw - free.yaw) * 0.08
      free.pitch += (free.targetPitch - free.pitch) * 0.08
      free.zoom += (free.targetZoom - free.zoom) * 0.09

      const basePos = BOOKMARKS.behindWindow.pos
      const baseLook = BOOKMARKS.behindWindow.look
      const radius = (basePos.z - baseLook.z) + portraitZ + free.zoom
      const baseAngle = Math.atan2(basePos.x - baseLook.x, basePos.z - baseLook.z)
      const angle = baseAngle + free.yaw

      camera.position.set(
        baseLook.x + portraitShiftX + Math.sin(angle) * radius + breathX,
        clamp(basePos.y + free.pitch * 2.4 + breathY, -0.6, 2.9),
        baseLook.z + Math.cos(angle) * radius
      )
      lookVec.set(
        baseLook.x + portraitShiftX + free.yaw * 0.45,
        baseLook.y + free.pitch * 0.35,
        baseLook.z
      )
      camera.lookAt(lookVec)

      const distToWindow = camera.position.z - WINDOW_Z
      state.windowOpacity = clamp((distToWindow - 0.5) / 1.35, 0, 1)
    } else {
      const zAdd = state.pz > WINDOW_Z ? portraitZ : portraitZ * 0.35
      camera.position.set(state.px + portraitShiftX + breathX, state.py + breathY, state.pz + zAdd)
      lookVec.set(state.lx + portraitShiftX * 0.45, state.ly, state.lz)
      camera.lookAt(lookVec)
    }

    hooks.onVisualState?.(state, mode)
  }

  function setIdleOpening() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'idle'
    hooks.onWindowMode?.('opening')
    Object.assign(state, {
      px: BOOKMARKS.behindWindow.pos.x,
      py: BOOKMARKS.behindWindow.pos.y,
      pz: BOOKMARKS.behindWindow.pos.z,
      lx: BOOKMARKS.behindWindow.look.x,
      ly: BOOKMARKS.behindWindow.look.y,
      lz: BOOKMARKS.behindWindow.look.z,
      windowOpacity: 1.0,
      windowSheen: 0.35,
      meowAlpha: 0.0,
      meowScale: 0.4
    })
  }

  function startTour() {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'tour'
    free.yaw = free.pitch = free.zoom = 0
    free.targetYaw = free.targetPitch = free.targetZoom = 0

    hooks.onWindowMode?.('opening')
    Object.assign(state, {
      px: BOOKMARKS.behindWindow.pos.x,
      py: BOOKMARKS.behindWindow.pos.y,
      pz: BOOKMARKS.behindWindow.pos.z,
      lx: BOOKMARKS.behindWindow.look.x,
      ly: BOOKMARKS.behindWindow.look.y,
      lz: BOOKMARKS.behindWindow.look.z,
      windowOpacity: 1.0,
      windowSheen: -0.2,
      meowAlpha: 0.0,
      meowScale: 0.4
    })

    gsap.ticker.lagSmoothing(500, 33)

    timeline = gsap.timeline({
      onComplete: () => {
        mode = 'free'
        hooks.onTourComplete?.()
      }
    })

    // 1. Calm opening gaze behind Frosted Window 1 (0.0s -> 1.3s)
    timeline.to(state, { windowSheen: 1.25, duration: 1.3, ease: 'sine.inOut' }, 0.0)
    timeline.to(
      state,
      {
        px: -0.05,
        py: 0.92,
        pz: 9.75,
        lx: 0.25,
        ly: 0.92,
        lz: -1.0,
        duration: 1.3,
        ease: 'sine.in'
      },
      0.0
    )

    // 2. Silky continuous pass-through straight through z = 7.4 glass into clear snow night (1.3s -> 3.3s)
    timeline.add(() => hooks.onSfx?.('whoosh'), 1.3)
    timeline.to(
      state,
      {
        px: BOOKMARKS.throughGlass.pos.x,
        py: BOOKMARKS.throughGlass.pos.y,
        pz: BOOKMARKS.throughGlass.pos.z,
        lx: BOOKMARKS.throughGlass.look.x,
        ly: BOOKMARKS.throughGlass.look.y,
        lz: BOOKMARKS.throughGlass.look.z,
        duration: 2.0,
        ease: 'power1.inOut'
      },
      1.3
    )
    timeline.to(state, { windowOpacity: 0.0, duration: 0.72, ease: 'power1.in' }, 1.95)

    // 3. Gentle, stable close-up caress of the realistic snowy fir tree (3.3s -> 6.1s)
    timeline.to(
      state,
      {
        px: BOOKMARKS.treeClose.pos.x,
        py: BOOKMARKS.treeClose.pos.y,
        pz: BOOKMARKS.treeClose.pos.z,
        lx: BOOKMARKS.treeClose.look.x,
        ly: BOOKMARKS.treeClose.look.y,
        lz: BOOKMARKS.treeClose.look.z,
        duration: 1.5,
        ease: 'sine.out'
      },
      3.3
    )
    timeline.to(
      state,
      {
        px: BOOKMARKS.treeDrift.pos.x,
        py: BOOKMARKS.treeDrift.pos.y,
        pz: BOOKMARKS.treeDrift.pos.z,
        lx: BOOKMARKS.treeDrift.look.x,
        ly: BOOKMARKS.treeDrift.look.y,
        lz: BOOKMARKS.treeDrift.look.z,
        duration: 1.3,
        ease: 'sine.inOut'
      },
      4.8
    )

    // 4. Graceful horizontal arc gliding down toward warm streetlamp & smiling kittens (6.1s -> 9.6s)
    timeline.add(() => hooks.onSfx?.('whooshDown'), 6.15)
    timeline.to(
      state,
      {
        px: BOOKMARKS.lanternGlide.pos.x,
        py: BOOKMARKS.lanternGlide.pos.y,
        pz: BOOKMARKS.lanternGlide.pos.z,
        lx: BOOKMARKS.lanternGlide.look.x,
        ly: BOOKMARKS.lanternGlide.look.y,
        lz: BOOKMARKS.lanternGlide.look.z,
        duration: 1.65,
        ease: 'sine.inOut'
      },
      6.1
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
        duration: 1.45,
        ease: 'power1.out'
      },
      7.75
    )

    timeline.add(() => hooks.onSfx?.('meow'), 8.4)
    timeline.to(state, { meowAlpha: 1.0, duration: 0.4, ease: 'power1.out' }, 8.3)
    timeline.to(state, { meowScale: 1.0, duration: 0.6, ease: 'back.out(1.8)' }, 8.3)

    // Gentle intimate linger
    timeline.to(
      state,
      {
        px: -1.58,
        py: -0.84,
        pz: 4.92,
        lx: -1.72,
        ly: -1.30,
        lz: 1.15,
        duration: 0.65,
        ease: 'sine.inOut'
      },
      9.2
    )

    // 5. Seamless single-breath pullback behind Frosted Window 2 — blessing silently transformed! (9.85s -> 13.6s)
    timeline.add(() => {
      hooks.onWindowMode?.('finale')
      hooks.onSfx?.('whoosh')
    }, 9.85)

    timeline.to(
      state,
      {
        px: BOOKMARKS.pullbackArc.pos.x,
        py: BOOKMARKS.pullbackArc.pos.y,
        pz: BOOKMARKS.pullbackArc.pos.z,
        lx: BOOKMARKS.pullbackArc.look.x,
        ly: BOOKMARKS.pullbackArc.look.y,
        lz: BOOKMARKS.pullbackArc.look.z,
        duration: 1.4,
        ease: 'sine.inOut'
      },
      9.85
    )

    timeline.to(
      state,
      {
        px: BOOKMARKS.behindWindow.pos.x,
        py: BOOKMARKS.behindWindow.pos.y,
        pz: BOOKMARKS.behindWindow.pos.z,
        lx: BOOKMARKS.behindWindow.look.x,
        ly: BOOKMARKS.behindWindow.look.y,
        lz: BOOKMARKS.behindWindow.look.z,
        meowAlpha: 0.85,
        duration: 2.35,
        ease: 'power2.out'
      },
      11.25
    )

    timeline.add(() => hooks.onSfx?.('chime'), 11.6)
    timeline.to(state, { windowOpacity: 1.0, duration: 1.15, ease: 'power1.out' }, 11.5)
    timeline.fromTo(state, { windowSheen: -0.2 }, { windowSheen: 1.3, duration: 1.75, ease: 'sine.inOut' }, 11.8)
  }

  function jumpToShot(shotId) {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    if (shotId === '1') {
      setIdleOpening()
      return
    }
    if (shotId === '2') {
      mode = 'tour'
      hooks.onWindowMode?.('opening')
      Object.assign(state, {
        px: BOOKMARKS.treeClose.pos.x,
        py: BOOKMARKS.treeClose.pos.y,
        pz: BOOKMARKS.treeClose.pos.z,
        lx: BOOKMARKS.treeClose.look.x,
        ly: BOOKMARKS.treeClose.look.y,
        lz: BOOKMARKS.treeClose.look.z,
        windowOpacity: 0.0,
        meowAlpha: 0.0
      })
      return
    }
    if (shotId === '3') {
      mode = 'tour'
      hooks.onWindowMode?.('opening')
      Object.assign(state, {
        px: BOOKMARKS.catsClose.pos.x,
        py: BOOKMARKS.catsClose.pos.y,
        pz: BOOKMARKS.catsClose.pos.z,
        lx: BOOKMARKS.catsClose.look.x,
        ly: BOOKMARKS.catsClose.look.y,
        lz: BOOKMARKS.catsClose.look.z,
        windowOpacity: 0.0,
        meowAlpha: 1.0,
        meowScale: 1.0
      })
      return
    }
    mode = 'free'
    hooks.onWindowMode?.('finale')
    Object.assign(state, {
      px: BOOKMARKS.behindWindow.pos.x,
      py: BOOKMARKS.behindWindow.pos.y,
      pz: BOOKMARKS.behindWindow.pos.z,
      lx: BOOKMARKS.behindWindow.look.x,
      ly: BOOKMARKS.behindWindow.look.y,
      lz: BOOKMARKS.behindWindow.look.z,
      windowOpacity: 1.0,
      windowSheen: 0.55,
      meowAlpha: 0.85,
      meowScale: 1.0
    })
    free.yaw = free.pitch = free.zoom = 0
    free.targetYaw = free.targetPitch = free.targetZoom = 0
  }

  function setInteractTool(tool) {
    interactTool = tool === 'orbit' ? 'orbit' : 'wipe'
    free.dragging = false
    free.wiping = false
  }

  const pointers = new Map()

  function onPointerDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      free.movedDist = 0
      free.lastX = e.clientX
      free.lastY = e.clientY
      if (mode === 'free') {
        if (interactTool === 'wipe' && state.windowOpacity > 0.25) {
          free.wiping = true
          hooks.onWipe?.(e.clientX, e.clientY, true)
        } else {
          free.dragging = true
        }
        domElement.setPointerCapture?.(e.pointerId)
      }
    } else if (pointers.size === 2) {
      free.wiping = false
      free.dragging = false
      hooks.onWipeEnd?.()
      const [a, b] = [...pointers.values()]
      free.pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
    }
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
        free.targetZoom = clamp(free.targetZoom + delta, -5.2, 2.0)
      }
      free.pinchDist = dist
      return
    }
    const dx = e.clientX - free.lastX
    const dy = e.clientY - free.lastY
    free.movedDist += Math.hypot(dx, dy)
    free.lastX = e.clientX
    free.lastY = e.clientY

    if (free.wiping) {
      hooks.onWipe?.(e.clientX, e.clientY, false)
      free.targetYaw = clamp(free.targetYaw - dx * 0.00028, -0.10, 0.10)
      free.targetPitch = clamp(free.targetPitch + dy * 0.0002, -0.08, 0.08)
    } else if (free.dragging) {
      free.targetYaw = clamp(free.targetYaw - dx * 0.0018, -0.30, 0.30)
      free.targetPitch = clamp(free.targetPitch + dy * 0.0016, -0.24, 0.28)
    }
  }

  function onPointerUp(e) {
    const wasTap = pointers.size === 1 && free.movedDist < 10
    pointers.delete(e.pointerId)
    if (pointers.size < 2) free.pinchDist = 0
    if (pointers.size === 0) {
      if (free.wiping) hooks.onWipeEnd?.()
      free.wiping = false
      free.dragging = false
    }
    if (wasTap && mode !== 'idle') {
      hooks.onTap?.(e.clientX, e.clientY)
    }
  }

  function onWheel(e) {
    if (mode !== 'free') return
    e.preventDefault()
    free.targetZoom = clamp(free.targetZoom + e.deltaY * 0.0045, -5.2, 2.0)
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
    jumpToShot,
    setInteractTool,
    getInteractTool: () => interactTool,
    getMode: () => mode
  }
}
