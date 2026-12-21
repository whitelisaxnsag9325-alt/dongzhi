import gsap from 'gsap'
import * as THREE from 'three'

/**
 * V3 Seamless Frosted-Window Pass-Through Choreography (14.0s, 1:1 Mental Canvas flow!):
 *
 * 1. Behind Window 1 (0.0s -> 1.4s): Gaze through the fogged winter window ("冬至快乐" carved in frost
 *    on the left, broad hand-wiped clear patch on the right framing the glowing snowy tree).
 * 2. Pass THROUGH the Glass (1.4s -> 3.0s): Smoothly accelerate right THROUGH the physical z=7.4 window pane
 *    into the crystal-clear outdoor winter night — zero artificial text fades, pure physical immersion!
 * 3. Outdoor Tree Crown Orbit (3.0s -> 6.2s): Glide close around the neon bokeh tree lights, stars & golden ribbon.
 * 4. Lantern Dive to Kittens (6.2s -> 9.8s): Swoop down the golden streetlamp beam to the smiling red-scarf kittens
 *    & steaming tangyuan, popping a joyful "喵~" bubble.
 * 5. Effortless Pullback BEHIND Window 2 (9.8s -> 14.0s): Pull back smoothly through the z=7.4 plane —
 *    the fogged window glides seamlessly back over the left side of view, its finger-traced blessing now
 *    magically transformed to "岁寒有你 / 冬至安康" with hearts & dripping water beads!
 */

export const WINDOW_Z = 7.4

export const BOOKMARKS = {
  behindWindow: {
    pos: { x: -0.22, y: 0.88, z: 10.65 },
    look: { x: -0.05, y: 0.82, z: -1.2 },
    roll: 0.0
  },
  throughGlass: {
    pos: { x: 0.15, y: 1.18, z: 6.1 },
    look: { x: 1.45, y: 1.28, z: -0.5 },
    roll: 0.025
  },
  treeCrown: {
    pos: { x: 0.65, y: 1.65, z: 4.55 },
    look: { x: 2.15, y: 1.55, z: -0.52 },
    roll: 0.036
  },
  treeOrbit: {
    pos: { x: 1.35, y: 2.08, z: 4.15 },
    look: { x: 1.85, y: 1.72, z: -0.48 },
    roll: 0.015
  },
  lanternTop: {
    pos: { x: -1.55, y: 1.38, z: 4.15 },
    look: { x: -2.25, y: 0.15, z: 0.78 },
    roll: -0.03
  },
  catsClose: {
    pos: { x: -1.25, y: -0.82, z: 4.55 },
    look: { x: -1.72, y: -1.32, z: 1.15 },
    roll: 0.0
  },
  pullbackMid: {
    pos: { x: 0.25, y: 0.72, z: 6.55 },
    look: { x: 0.05, y: 0.78, z: -1.1 },
    roll: 0.016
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
    roll: 0.0,
    windowOpacity: 1.0,
    windowSheen: 0.2,
    meowAlpha: 0.0,
    meowScale: 0.35
  }

  let mode = 'idle' // 'idle' | 'tour' | 'free'
  let interactTool = 'wipe' // 'wipe' (finger wipes fog!) | 'orbit' (3D parallax drag)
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
    hooks.onViewportUpdate?.(aspect, portraitFactor)
  }

  function applyState(elapsed) {
    const breathX = Math.sin(elapsed * 0.58) * (mode === 'free' ? 0.06 : 0.045)
    const breathY = Math.cos(elapsed * 0.46) * (mode === 'free' ? 0.04 : 0.03)

    // Keep camera neatly behind the window pane on both desktop & portrait screens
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
        clamp(basePos.y + free.pitch * 2.8 + breathY, -0.8, 3.2),
        baseLook.z + Math.cos(angle) * radius
      )
      lookVec.set(
        baseLook.x + portraitShiftX + free.yaw * 0.55,
        baseLook.y + free.pitch * 0.45,
        baseLook.z
      )
      camera.lookAt(lookVec)
      camera.rotation.z += -free.yaw * 0.028

      // Smooth natural proximity fade if user zooms through the window pane into the outdoor snow!
      const distToWindow = camera.position.z - WINDOW_Z
      state.windowOpacity = clamp((distToWindow - 0.55) / 1.4, 0, 1)
    } else {
      const zAdd = state.pz > WINDOW_Z ? portraitZ : portraitZ * 0.35
      camera.position.set(state.px + portraitShiftX + breathX, state.py + breathY, state.pz + zAdd)
      lookVec.set(state.lx + portraitShiftX * 0.5, state.ly, state.lz)
      camera.lookAt(lookVec)
      if (Math.abs(state.roll) > 0.0001) camera.rotation.z += state.roll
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
    state.px = BOOKMARKS.behindWindow.pos.x
    state.py = BOOKMARKS.behindWindow.pos.y
    state.pz = BOOKMARKS.behindWindow.pos.z
    state.lx = BOOKMARKS.behindWindow.look.x
    state.ly = BOOKMARKS.behindWindow.look.y
    state.lz = BOOKMARKS.behindWindow.look.z
    state.roll = 0.0
    state.windowOpacity = 1.0
    state.windowSheen = 0.35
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

    hooks.onWindowMode?.('opening')
    state.px = BOOKMARKS.behindWindow.pos.x
    state.py = BOOKMARKS.behindWindow.pos.y
    state.pz = BOOKMARKS.behindWindow.pos.z
    state.lx = BOOKMARKS.behindWindow.look.x
    state.ly = BOOKMARKS.behindWindow.look.y
    state.lz = BOOKMARKS.behindWindow.look.z
    state.roll = 0.0
    state.windowOpacity = 1.0
    state.windowSheen = -0.2
    state.meowAlpha = 0.0
    state.meowScale = 0.35

    gsap.ticker.lagSmoothing(500, 33)

    timeline = gsap.timeline({
      onComplete: () => {
        mode = 'free'
        hooks.onTourComplete?.()
      }
    })

    // 1. Brief intimate gaze behind Foggy Window 1 ("冬至快乐"), soft glass glint
    timeline.to(state, { windowSheen: 1.3, duration: 1.35, ease: 'sine.inOut' }, 0.05)
    timeline.to(
      state,
      {
        px: -0.15,
        py: 0.94,
        pz: 9.85,
        lx: 0.15,
        ly: 0.90,
        lz: -1.0,
        duration: 1.25,
        ease: 'sine.inOut'
      },
      0.0
    )

    // 2. Smoothly FLY THROUGH the physical foggy window plane into the crystal-clear outdoor snow night!
    timeline.add(() => hooks.onSfx?.('whoosh'), 1.25)
    timeline.to(
      state,
      {
        px: BOOKMARKS.throughGlass.pos.x,
        py: BOOKMARKS.throughGlass.pos.y,
        pz: BOOKMARKS.throughGlass.pos.z,
        lx: BOOKMARKS.throughGlass.look.x,
        ly: BOOKMARKS.throughGlass.look.y,
        lz: BOOKMARKS.throughGlass.look.z,
        roll: BOOKMARKS.throughGlass.roll,
        duration: 1.75,
        ease: 'power2.inOut'
      },
      1.25
    )
    // Right as camera crosses z=7.4, fog pane naturally slips past the lens and clears seamlessly
    timeline.to(state, { windowOpacity: 0.0, duration: 0.65, ease: 'power2.in' }, 1.95)

    // 3. Outdoor Close-Up Tree Crown Orbit (neon colorful bokeh lights, stars & golden silk ribbon!)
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
        duration: 1.55,
        ease: 'power2.out'
      },
      3.0
    )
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
        duration: 1.65,
        ease: 'sine.inOut'
      },
      4.55
    )

    // 4. Swoop past the vintage streetlamp head & glide down the warm light cone to the smiling kittens!
    timeline.add(() => hooks.onSfx?.('whooshDown'), 6.2)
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
      6.2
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
      7.55
    )

    // Joyful "喵~" pop-in
    timeline.add(() => hooks.onSfx?.('meow'), 8.2)
    timeline.to(state, { meowAlpha: 1.0, duration: 0.4, ease: 'power2.out' }, 8.1)
    timeline.to(state, { meowScale: 1.0, duration: 0.65, ease: 'back.out(2.2)' }, 8.1)

    // Warm linger on kittens + steaming tangyuan
    timeline.to(
      state,
      {
        px: -1.52,
        py: -0.84,
        pz: 4.72,
        lx: -1.72,
        ly: -1.30,
        lz: 1.15,
        duration: 0.9,
        ease: 'sine.inOut'
      },
      9.0
    )

    // 5. Seamless Pullback BACK BEHIND the Foggy Window — blessing magically switched!
    // Silently swap the window glass texture to Pane 2 while camera is still outdoors (windowOpacity === 0)!
    timeline.add(() => {
      hooks.onWindowMode?.('finale')
      hooks.onSfx?.('whoosh')
    }, 9.9)

    timeline.to(
      state,
      {
        px: BOOKMARKS.pullbackMid.pos.x,
        py: BOOKMARKS.pullbackMid.pos.y,
        pz: BOOKMARKS.pullbackMid.pos.z,
        lx: BOOKMARKS.pullbackMid.look.x,
        ly: BOOKMARKS.pullbackMid.look.y,
        lz: BOOKMARKS.pullbackMid.look.z,
        roll: BOOKMARKS.pullbackMid.roll,
        duration: 1.5,
        ease: 'power2.inOut'
      },
      9.9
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
        roll: 0.0,
        meowAlpha: 0.85,
        duration: 2.55,
        ease: 'power2.out'
      },
      11.4
    )

    // As camera crosses back behind z = 7.4, Foggy Window 2 glides naturally back over the lens!
    timeline.add(() => hooks.onSfx?.('chime'), 11.75)
    timeline.to(state, { windowOpacity: 1.0, duration: 1.15, ease: 'power2.out' }, 11.65)
    timeline.fromTo(state, { windowSheen: -0.25 }, { windowSheen: 1.35, duration: 1.85, ease: 'sine.inOut' }, 11.95)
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
        px: BOOKMARKS.treeCrown.pos.x,
        py: BOOKMARKS.treeCrown.pos.y,
        pz: BOOKMARKS.treeCrown.pos.z,
        lx: BOOKMARKS.treeCrown.look.x,
        ly: BOOKMARKS.treeCrown.look.y,
        lz: BOOKMARKS.treeCrown.look.z,
        roll: BOOKMARKS.treeCrown.roll,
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
        roll: 0.0,
        windowOpacity: 0.0,
        meowAlpha: 1.0,
        meowScale: 1.0
      })
      return
    }
    // Default shot 4: Finale behind Foggy Window 2!
    mode = 'free'
    hooks.onWindowMode?.('finale')
    Object.assign(state, {
      px: BOOKMARKS.behindWindow.pos.x,
      py: BOOKMARKS.behindWindow.pos.y,
      pz: BOOKMARKS.behindWindow.pos.z,
      lx: BOOKMARKS.behindWindow.look.x,
      ly: BOOKMARKS.behindWindow.look.y,
      lz: BOOKMARKS.behindWindow.look.z,
      roll: 0.0,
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

  // Pointer & touch handling: supports BOTH live fog-wiping on the glass AND 3D parallax dragging!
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
      // Gentle subtle parallax sway even while wiping the glass!
      free.targetYaw = clamp(free.targetYaw - dx * 0.00035, -0.14, 0.14)
      free.targetPitch = clamp(free.targetPitch + dy * 0.00025, -0.1, 0.1)
    } else if (free.dragging) {
      free.targetYaw = clamp(free.targetYaw - dx * 0.0022, -0.42, 0.42)
      free.targetPitch = clamp(free.targetPitch + dy * 0.002, -0.32, 0.36)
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
