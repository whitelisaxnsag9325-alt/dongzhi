import gsap from 'gsap'
import * as THREE from 'three'

/**
 * V5 Silky One-Take Cinematic Camera Choreography (14.2s) + Rock-Solid Zero-Shake Wipe Mode:
 * - Zero dizzying Dutch roll tilts; zero extreme side angles that flatten 2.5D layers.
 * - Gentle immersive parallax weave right past the 3-layer snowy watercolor warm-lit tree
 *   (foreground boughs -> hero warm canopy -> back snow silhouette) so the tree feels truly enveloping!
 * - Rock-solid ZERO-SHAKE camera lock while in 'wipe' mode (zero drag sway, zero breathing jitter).
 */

export const WINDOW_Z = 7.4

export const BOOKMARKS = {
  behindWindow: {
    pos: { x: -0.20, y: 0.86, z: 10.6 },
    look: { x: -0.05, y: 0.82, z: -1.2 }
  },
  throughGlass: {
    pos: { x: 0.36, y: 1.06, z: 5.95 },
    look: { x: 1.52, y: 1.18, z: -0.75 }
  },
  // Gently sweeps around the front/mid/back layers of the 2.5D warm snowy tree for enveloping depth!
  treeClose: {
    pos: { x: 0.86, y: 1.38, z: 4.35 },
    look: { x: 2.15, y: 1.38, z: -0.72 }
  },
  treeDrift: {
    pos: { x: 1.82, y: 1.78, z: 4.15 },
    look: { x: 2.12, y: 1.48, z: -0.72 }
  },
  lanternGlide: {
    pos: { x: -0.82, y: 0.36, z: 4.92 },
    look: { x: -1.82, y: -0.62, z: 0.85 }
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
  let breathAmp = 1.0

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
    lastMoveTime: 0,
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
    // Rock-solid ZERO breathing jitter when wiping the frosted glass!
    const wantBreath = (mode === 'free' && interactTool === 'wipe') ? 0.0 : 1.0
    breathAmp += (wantBreath - breathAmp) * 0.14

    const breathX = Math.sin(elapsed * 0.52) * (mode === 'free' ? 0.042 : 0.032) * breathAmp
    const breathY = Math.cos(elapsed * 0.42) * (mode === 'free' ? 0.028 : 0.022) * breathAmp

    const portraitZ = portraitFactor * 2.2
    const portraitShiftX = portraitFactor * -0.14

    if (mode === 'free') {
      // Smoothly return camera squarely in front of the frosted window in wipe mode so wiping never wobbles!
      if (interactTool === 'wipe') {
        free.targetYaw = 0
        free.targetPitch = 0
        free.targetZoom = 0
      }

      const damp = interactTool === 'wipe' ? 0.14 : 0.085
      free.yaw += (free.targetYaw - free.yaw) * damp
      free.pitch += (free.targetPitch - free.pitch) * damp
      free.zoom += (free.targetZoom - free.zoom) * damp
      if (interactTool === 'wipe') {
        if (Math.abs(free.yaw) < 0.0002) free.yaw = 0
        if (Math.abs(free.pitch) < 0.0002) free.pitch = 0
        if (Math.abs(free.zoom) < 0.0002) free.zoom = 0
      }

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

    // 2. Silky continuous pass-through straight through z = 7.4 glass into snow night (1.3s -> 3.3s)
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

    // 3. Enveloping 2.5D parallax caress around the 3-layer cozy snowy watercolor tree (3.3s -> 6.5s)
    timeline.to(
      state,
      {
        px: BOOKMARKS.treeClose.pos.x,
        py: BOOKMARKS.treeClose.pos.y,
        pz: BOOKMARKS.treeClose.pos.z,
        lx: BOOKMARKS.treeClose.look.x,
        ly: BOOKMARKS.treeClose.look.y,
        lz: BOOKMARKS.treeClose.look.z,
        duration: 1.6,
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
        duration: 1.6,
        ease: 'sine.inOut'
      },
      4.9
    )

    // 4. Graceful horizontal arc gliding down toward warm streetlamp & smiling kittens (6.5s -> 10.0s)
    timeline.add(() => hooks.onSfx?.('whooshDown'), 6.55)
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
      6.5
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
      8.15
    )

    timeline.add(() => hooks.onSfx?.('meow'), 8.8)
    timeline.to(state, { meowAlpha: 1.0, duration: 0.4, ease: 'power1.out' }, 8.7)
    timeline.to(state, { meowScale: 1.0, duration: 0.6, ease: 'back.out(1.8)' }, 8.7)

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
      9.6
    )

    // 5. Seamless single-breath pullback behind Frosted Window 2 — blessing silently transformed! (10.25s -> 14.0s)
    timeline.add(() => {
      hooks.onWindowMode?.('finale')
      hooks.onSfx?.('whoosh')
    }, 10.25)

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
      10.25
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
      11.65
    )

    timeline.add(() => hooks.onSfx?.('chime'), 12.0)
    timeline.to(state, { windowOpacity: 1.0, duration: 1.15, ease: 'power1.out' }, 11.9)
    timeline.fromTo(state, { windowSheen: -0.2 }, { windowSheen: 1.3, duration: 1.75, ease: 'sine.inOut' }, 12.2)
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
    if (interactTool === 'wipe') {
      free.targetYaw = 0
      free.targetPitch = 0
      free.targetZoom = 0
    }
  }

  const pointers = new Map()

  function onPointerDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      free.movedDist = 0
      free.lastX = e.clientX
      free.lastY = e.clientY
      free.lastMoveTime = performance.now()
      if (mode === 'free') {
        if (interactTool === 'wipe' && state.windowOpacity > 0.25) {
          free.wiping = true
          hooks.onWipe?.(e.clientX, e.clientY, true, 0.28)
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
      // Only allow pinch zoom in 3D orbit mode (keep glass rock-solid in wipe mode)
      if (interactTool !== 'orbit') return
      const [a, b] = [...pointers.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (free.pinchDist > 0) {
        const delta = (free.pinchDist - dist) * 0.02
        free.targetZoom = clamp(free.targetZoom + delta, -5.2, 2.0)
      }
      free.pinchDist = dist
      return
    }
    const now = performance.now()
    const dtMs = Math.max(8, now - free.lastMoveTime)
    const dx = e.clientX - free.lastX
    const dy = e.clientY - free.lastY
    const step = Math.hypot(dx, dy)
    free.movedDist += step
    free.lastX = e.clientX
    free.lastY = e.clientY
    free.lastMoveTime = now

    if (free.wiping) {
      // ZERO camera shake / sway when wiping the glass!
      const speedNorm = clamp((step / dtMs) * 0.65, 0.05, 1.0)
      hooks.onWipe?.(e.clientX, e.clientY, false, speedNorm)
    } else if (free.dragging) {
      free.targetYaw = clamp(free.targetYaw - dx * 0.0018, -0.24, 0.24)
      free.targetPitch = clamp(free.targetPitch + dy * 0.0016, -0.20, 0.24)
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
    if (mode !== 'free' || interactTool !== 'orbit') return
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
