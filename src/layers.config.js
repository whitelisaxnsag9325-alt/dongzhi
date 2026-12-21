/**
 * 2.5D spatial depth layout (Z back-to-front) inspired by Mental Canvas.
 * Tuned after desktop (1280x720) & mobile portrait (390x844) visual verification:
 * - Sky & snow planes are oversized so zero edges appear even at extreme side angles or 9:16 portrait FOV.
 * - Foreground kittens sit IN FRONT of the main vintage streetlamp so the pole never bisects their faces.
 * - Panoramic sky blessing sits cleanly in open upper-left night sky well above the lantern roof and left of the tree.
 */

export const LAYER_DEFS = [
  {
    id: 'sky',
    file: './assets/layer_sky.webp',
    size: [64.0, 36.0],
    position: [3.2, 1.8, -11.2],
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
    size: [6.4, 3.0],
    position: [-2.15, 3.55, -4.5],
    rotation: [0, 0.06, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.0, // Reveals gracefully during Camera 4 wide pullback
    renderOrder: 2
  },
  {
    id: 'tree_back',
    file: './assets/layer_tree_back.webp',
    size: [7.0, 6.25],
    position: [2.65, 0.55, -1.95],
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
    size: [0.82, 2.9],
    position: [-0.45, -0.58, -1.78],
    rotation: [0, 0.1, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.88,
    renderOrder: 5
  },
  {
    id: 'light_cone_far',
    file: './assets/layer_light_cone.webp',
    size: [2.35, 3.2],
    position: [-0.44, -1.02, -1.70],
    rotation: [0, 0.1, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.42,
    renderOrder: 6
  },
  {
    id: 'snow_ground',
    file: './assets/layer_snow_ground.webp',
    size: [36.0, 8.2],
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
    size: [5.35, 7.5],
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
    size: [1.12, 3.98],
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
    size: [4.3, 5.4],
    position: [-2.42, -0.88, 0.84],
    rotation: [0, 0.16, 0],
    additive: true,
    depthWrite: false,
    transparent: true,
    opacity: 0.64,
    renderOrder: 10
  },
  {
    id: 'hero_cats',
    file: './assets/layer_hero_cats.webp',
    size: [3.15, 2.15],
    position: [-1.72, -1.62, 1.18],
    rotation: [0, 0.14, 0],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 11
  },
  {
    id: 'text_opening',
    dynamic: 'opening',
    size: [3.35, 1.88],
    position: [-3.1, 1.95, 0.35],
    rotation: [0, 0.42, -0.03],
    additive: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
    renderOrder: 13
  }
]
