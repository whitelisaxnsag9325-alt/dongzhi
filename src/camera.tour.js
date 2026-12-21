import gsap from 'gsap'
import * as THREE from 'three'

/**
 * V6 Silky One-Take Cinematic Camera Choreography + Rock-Solid Zero-Shake Frosted Glass Wipe Mode:
 * - Supports generous opening-copy linger when replaying (3.2s calm gaze on "冬至大如年" before passing through!).
 * - Synchronized kitten greeting hook (`onCatGreet`) triggers real cat meow + kitten hop + hearts together with "喵~"!
 * - After tour concludes, camera locks rock-solid in front of Frosted Window 2 with ZERO shake for effortless wiping!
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
  let timeline = null
  let portraitFactor = 0
  let breathAmp = 1.0

  const wipeInput = {
    wiping: false,
    movedDist: 0,
    lastX: 0,
    lastY: 0,
    lastMoveTime: 0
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
    // Rock-solid ZERO camera breathing / sway once seated at the frosted window for wiping!
    const wantBreath = mode === 'free' ? 0.0 : 1.0
    breathAmp += (wantBreath - breathAmp) * 0.16
    if (mode === 'free' && breathAmp < 0.001) breathAmp = 0.0

    const breathX = Math.sin(elapsed * 0.52) * 0.032 * breathAmp
    const breathY = Math.cos(elapsed * 0.42) * 0.022 * breathAmp

    const portraitZ = portraitFactor * 2.2
    const portraitShiftX = portraitFactor * -0.14

    if (mode === 'free') {
      const basePos = BOOKMARKS.behindWindow.pos
      const baseLook = BOOKMARKS.behindWindow.look
      camera.position.set(
        basePos.x + portraitShiftX + breathX,
        basePos.y + breathY,
        basePos.z + portraitZ
      )
      lookVec.set(baseLook.x + portraitShiftX * 0.45, baseLook.y, baseLook.z)
      camera.lookAt(lookVec)
      state.windowOpacity = 1.0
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

  /**
   * @param {{ isReplay?: boolean }} options
   * When replaying, lingers calmly on Opening Window 1 ("冬至大如年") for 3.2s so viewers savor it fully!
   */
  function startTour({ isReplay = false } = {}) {
    if (timeline) {
      timeline.kill()
      timeline = null
    }
    mode = 'tour'
    breathAmp = 1.0

    hooks.onWindowMode?.('opening')
    Object.assign(state, {
      px: BOOKMARKS.behindWindow.pos.x,
      py: BOOKMARKS.behindWindow.pos.y,
      pz: BOOKMARKS.behindWindow.pos.z,
      lx: BOOKMARKS.behindWindow.look.x,
      ly: BOOKMARKS.behindWindow.look.y,
      lz: BOOKMARKS.behindWindow.look.z,
      windowOpacity: 1.0,
      windowSheen: -0.25,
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

    // 1. Calm opening gaze behind Frosted Window 1 ("冬至大如年"):
    //    First entry: 1.4s (already admired on gate screen); Replay: generous 3.2s linger!
    const holdDur = isReplay ? 3.2 : 1.4
    const tPass = holdDur

    timeline.to(state, { windowSheen: 1.25, duration: holdDur, ease: 'sine.inOut' }, 0.0)
    if (isReplay) {
      // Hold squarely on "冬至大如年" for the first 1.9s, then gently lean in during the final 1.3s
      timeline.to(
        state,
        {
          px: -0.05,
          py: 0.92,
          pz: 9.75,
          lx: 0.25,
          ly: 0.92,
          lz: -1.0,
          duration: 1.35,
          ease: 'sine.in'
        },
        1.85
      )
    } else {
      timeline.to(
        state,
        {
          px: -0.05,
          py: 0.92,
          pz: 9.75,
          lx: 0.25,
          ly: 0.92,
          lz: -1.0,
          duration: holdDur,
          ease: 'sine.in'
        },
        0.0
      )
    }

    // 2. Silky continuous pass-through straight through z = 7.4 glass into snow night
    timeline.add(() => hooks.onSfx?.('whoosh'), tPass)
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
      tPass
    )
    timeline.to(state, { windowOpacity: 0.0, duration: 0.72, ease: 'power1.in' }, tPass + 0.65)

    // 3. Enveloping 2.5D parallax caress around the 3-layer cozy snowy watercolor tree
    const tTree = tPass + 2.0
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
      tTree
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
      tTree + 1.6
    )

    // 4. Graceful horizontal arc gliding down toward warm streetlamp & smiling kittens
    const tLantern = tTree + 3.2
    timeline.add(() => hooks.onSfx?.('whooshDown'), tLantern + 0.05)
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
      tLantern
    )
    const tCats = tLantern + 1.65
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
      tCats
    )

    // Synchronized kitten greeting: real meow audio + "喵~" bubble + adorable kitten hop & hearts!
    const tMeow = tCats + 0.55
    timeline.add(() => hooks.onCatGreet?.(), tMeow)
    timeline.to(state, { meowAlpha: 1.0, duration: 0.35, ease: 'power1.out' }, tMeow)
    timeline.to(state, { meowScale: 1.0, duration: 0.55, ease: 'back.out(1.9)' }, tMeow)

    // Gentle intimate linger with the kittens
    const tLinger = tCats + 1.45
    timeline.to(
      state,
      {
        px: -1.58,
        py: -0.84,
        pz: 4.92,
        lx: -1.72,
        ly: -1.30,
        lz: 1.15,
        duration: 0.85,
        ease: 'sine.inOut'
      },
      tLinger
    )

    // 5. Seamless pullback behind Frosted Window 2 — blessing transformed to "人间小团圆 / 岁岁常欢愉"!
    const tPull = tLinger + 0.85
    timeline.add(() => {
      hooks.onWindowMode?.('finale')
      hooks.onSfx?.('whoosh')
    }, tPull)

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
      tPull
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
        meowAlpha: 0.88,
        duration: 2.35,
        ease: 'power2.out'
      },
      tPull + 1.4
    )

    timeline.add(() => hooks.onSfx?.('chime'), tPull + 1.75)
    timeline.to(state, { windowOpacity: 1.0, duration: 1.15, ease: 'power1.out' }, tPull + 1.65)
    timeline.fromTo(state, { windowSheen: -0.2 }, { windowSheen: 1.3, duration: 1.75, ease: 'sine.inOut' }, tPull + 1.95)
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
    breathAmp = 0.0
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
      meowAlpha: 0.88,
      meowScale: 1.0
    })
  }

  const pointers = new Map()

  function onPointerDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      wipeInput.movedDist = 0
      wipeInput.lastX = e.clientX
      wipeInput.lastY = e.clientY
      wipeInput.lastMoveTime = performance.now()
      if (mode === 'free') {
        wipeInput.wiping = true
        hooks.onWipe?.(e.clientX, e.clientY, true, 0.28)
        domElement.setPointerCapture?.(e.pointerId)
      }
    } else {
      wipeInput.wiping = false
      hooks.onWipeEnd?.()
    }
  }

  function onPointerMove(e) {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    if (mode !== 'free' || pointers.size !== 1 || !wipeInput.wiping) return
    const now = performance.now()
    const dtMs = Math.max(8, now - wipeInput.lastMoveTime)
    const dx = e.clientX - wipeInput.lastX
    const dy = e.clientY - wipeInput.lastY
    const step = Math.hypot(dx, dy)
    wipeInput.movedDist += step
    wipeInput.lastX = e.clientX
    wipeInput.lastY = e.clientY
    wipeInput.lastMoveTime = now

    const speedNorm = clamp((step / dtMs) * 0.65, 0.05, 1.0)
    hooks.onWipe?.(e.clientX, e.clientY, false, speedNorm)
  }

  function onPointerUp(e) {
    const wasTap = pointers.size === 1 && wipeInput.movedDist < 10
    pointers.delete(e.pointerId)
    if (pointers.size === 0) {
      if (wipeInput.wiping) hooks.onWipeEnd?.()
      wipeInput.wiping = false
    }
    if (wasTap && mode !== 'idle') {
      hooks.onTap?.(e.clientX, e.clientY)
    }
  }

  domElement.addEventListener('pointerdown', onPointerDown)
  domElement.addEventListener('pointermove', onPointerMove)
  domElement.addEventListener('pointerup', onPointerUp)
  domElement.addEventListener('pointercancel', onPointerUp)

  return {
    updateViewport,
    applyState,
    setIdleOpening,
    startTour,
    jumpToShot,
    getMode: () => mode
  }
}
