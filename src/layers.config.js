/**
 * V4 Clean Realistic 2.5D Spatial Depth Layout:
 * - Removed the clashing blue-white leafless back-tree layer; replaced with a single cohesive,
 *   lifelike snow-covered fir winter tree (`layer_tree_front.webp`) with authentic depth & micro fairy lights!
 * - Subtle natural angles so camera glides never expose flat paper edges.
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
    renderOrder: 5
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
    renderOrder: 6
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
    renderOrder: 7
  },
  {
    id: 'tree_front',
    file: './assets/layer_tree_front.webp',
    size: [5.85, 8.1],
    position: [2.15, 0.78, -0.65],
    rotation: [0, -0.06, 0],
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
    position: [-2.45, -0.22, 0.68],
    rotation: [0, 0.08, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 9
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
    renderOrder: 10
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
    renderOrder: 11
  }
]
