/**
 * V5 Cozy Watercolor 3-Layer 2.5D Immersive Spatial Depth Layout:
 * - Unified storybook watercolor/gouache style across sky, snow, lanterns, kittens, and the 3-layer warm tree!
 * - True 2.5D tree volume: back snowy canopy (z = -1.46) -> solid zero-hole hero warm-lit tree (z = -0.65)
 *   -> uncropped foreground snow-laden boughs with red berries & warm fairy lights (z = +0.22).
 * - Tree trunk rests naturally inside a warm-lit snow mound seamlessly blending into snow_ground (zero clipping!).
 */

export const LAYER_DEFS = [
  {
    id: 'sky',
    file: './assets/layer_sky.webp',
    size: [72.0, 40.5],
    position: [2.8, 1.8, -11.4],
    rotation: [0, 0, 0],
    additive: false,
    depthWrite: true,
    transparent: false,
    opacity: 1.0,
    renderOrder: 0
  },
  {
    id: 'lantern_far',
    file: './assets/layer_lantern.webp',
    size: [0.82, 2.9],
    position: [-0.42, -0.54, -1.85],
    rotation: [0, 0.05, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.90,
    renderOrder: 4
  },
  {
    id: 'light_cone_far',
    file: './assets/layer_light_cone.webp',
    size: [2.4, 3.2],
    position: [-0.41, -0.98, -1.78],
    rotation: [0, 0.05, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.42,
    renderOrder: 5
  },
  {
    id: 'snow_ground',
    file: './assets/layer_snow_ground.webp',
    size: [40.0, 9.0],
    position: [-0.2, -3.42, -0.85],
    rotation: [-0.07, 0, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 6
  },
  {
    id: 'tree_back',
    file: './assets/layer_tree_back.webp',
    size: [5.85, 8.38],
    position: [2.28, 0.56, -1.46],
    rotation: [0, -0.05, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.92,
    renderOrder: 7
  },
  {
    id: 'tree_front',
    file: './assets/layer_tree_front.webp',
    size: [5.42, 8.36],
    position: [2.15, 0.62, -0.65],
    rotation: [0, -0.04, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 9
  },
  {
    id: 'tree_fore',
    file: './assets/layer_tree_fore.webp',
    size: [3.48, 5.42],
    position: [2.16, 0.24, 0.22],
    rotation: [0, -0.03, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.96,
    renderOrder: 11
  },
  {
    id: 'lantern_main',
    file: './assets/layer_lantern.webp',
    size: [1.14, 4.02],
    position: [-2.45, -0.22, 0.68],
    rotation: [0, 0.08, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 12
  },
  {
    id: 'light_cone',
    file: './assets/layer_light_cone.webp',
    size: [4.4, 5.5],
    position: [-2.32, -0.86, 0.84],
    rotation: [0, 0.08, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.62,
    renderOrder: 13
  },
  {
    id: 'hero_cats',
    file: './assets/layer_hero_cats.webp',
    size: [3.2, 2.18],
    position: [-1.72, -1.62, 1.18],
    rotation: [0, 0.06, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 14
  }
]
