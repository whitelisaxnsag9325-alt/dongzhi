/**
 * 2.5D spatial depth layout (Z back-to-front) inspired by Mental Canvas.
 * V2 Enhanced:
 * - Three spatial frosted-glass calligraphy panes (opening pass-through, mid-tree angle reveal, finale sky reveal)
 * - Oversized sky & rolling snow bank for zero edge seams across dramatic kinetic rolls & 9:16 portrait FOV
 * - Kittens in front of the vintage streetlamp so the pole frames them cleanly from behind
 */

export const LAYER_DEFS = [
  {
    id: 'sky',
    file: './assets/layer_sky.webp',
    size: [68.0, 38.2],
    position: [3.2, 1.8, -11.4],
    rotation: [0, 0, 0],
    additive: false,
    depthWrite: true,
    transparent: false,
    opacity: 1.0,
    renderOrder: 0
  },
  {
    id: 'text_finale',
    dynamic: 'finale',
    glass: true,
    size: [6.55, 3.08],
    position: [-2.12, 3.56, -4.45],
    rotation: [0, 0.06, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.0,
    renderOrder: 2
  },
  {
    id: 'tree_back',
    file: './assets/layer_tree_back.webp',
    size: [7.1, 6.35],
    position: [2.65, 0.56, -1.95],
    rotation: [0, 0.28, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.94,
    renderOrder: 4
  },
  {
    id: 'lantern_far',
    file: './assets/layer_lantern.webp',
    size: [0.84, 2.95],
    position: [-0.45, -0.56, -1.78],
    rotation: [0, 0.1, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.9,
    renderOrder: 5
  },
  {
    id: 'light_cone_far',
    file: './assets/layer_light_cone.webp',
    size: [2.4, 3.25],
    position: [-0.44, -1.0, -1.7],
    rotation: [0, 0.1, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.44,
    renderOrder: 6
  },
  {
    id: 'snow_ground',
    file: './assets/layer_snow_ground.webp',
    size: [38.0, 8.6],
    position: [-0.2, -3.45, -0.85],
    rotation: [-0.08, 0, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 7
  },
  {
    id: 'tree_front',
    file: './assets/layer_tree_front.webp',
    size: [5.4, 7.55],
    position: [2.25, 0.62, -0.52],
    rotation: [0, -0.18, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 8
  },
  {
    id: 'lantern_main',
    file: './assets/layer_lantern.webp',
    size: [1.14, 4.02],
    position: [-2.55, -0.24, 0.68],
    rotation: [0, 0.16, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 9
  },
  {
    id: 'light_cone',
    file: './assets/layer_light_cone.webp',
    size: [4.35, 5.45],
    position: [-2.42, -0.88, 0.84],
    rotation: [0, 0.16, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.66,
    renderOrder: 10
  },
  {
    id: 'hero_cats',
    file: './assets/layer_hero_cats.webp',
    size: [3.18, 2.17],
    position: [-1.72, -1.62, 1.18],
    rotation: [0, 0.14, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 11
  },
  {
    id: 'text_mid',
    dynamic: 'mid',
    glass: true,
    size: [2.85, 0.94],
    position: [0.05, 2.38, 0.55],
    rotation: [0, -0.32, 0.03],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.0,
    renderOrder: 12
  },
  {
    id: 'text_opening',
    dynamic: 'opening',
    glass: true,
    size: [3.4, 1.9],
    position: [-2.95, 2.15, 2.05],
    rotation: [0, 0.44, -0.03],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 13
  }
]
