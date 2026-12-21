/**
 * V3 2.5D spatial depth layout (Z back-to-front) — pure Mental Canvas outdoor night world
 * seen through the physical frosted window pane at z = 7.4!
 * Removed floating gold-card text layers so the foggy window pass-through feels 100% organic.
 */

export const LAYER_DEFS = [
  {
    id: 'sky',
    file: './assets/layer_sky.webp',
    size: [72.0, 40.5],
    position: [3.0, 1.8, -11.4],
    rotation: [0, 0, 0],
    additive: false,
    depthWrite: true,
    transparent: false,
    opacity: 1.0,
    renderOrder: 0
  },
  {
    id: 'tree_back',
    file: './assets/layer_tree_back.webp',
    size: [7.4, 6.6],
    position: [2.55, 0.62, -1.95],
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
    size: [0.86, 3.05],
    position: [-0.38, -0.52, -1.78],
    rotation: [0, 0.1, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.92,
    renderOrder: 5
  },
  {
    id: 'light_cone_far',
    file: './assets/layer_light_cone.webp',
    size: [2.5, 3.35],
    position: [-0.37, -0.98, -1.70],
    rotation: [0, 0.1, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.46,
    renderOrder: 6
  },
  {
    id: 'snow_ground',
    file: './assets/layer_snow_ground.webp',
    size: [40.0, 9.0],
    position: [-0.2, -3.42, -0.85],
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
    size: [5.65, 7.9],
    position: [2.18, 0.68, -0.52],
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
    size: [1.16, 4.1],
    position: [-2.48, -0.20, 0.68],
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
    size: [4.5, 5.6],
    position: [-2.35, -0.86, 0.84],
    rotation: [0, 0.16, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.68,
    renderOrder: 10
  },
  {
    id: 'hero_cats',
    file: './assets/layer_hero_cats.webp',
    size: [3.25, 2.22],
    position: [-1.72, -1.60, 1.18],
    rotation: [0, 0.14, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 11
  }
]
