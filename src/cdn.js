/**
 * China-5G / WeChat resilient multi-source CDN racing loader.
 * Races same-origin GitHub Pages against fast domestic-accessible GitHub CDN mirrors
 * so images and BGM load reliably without stalling on overseas drops.
 */

const REPO_PREFIX = 'whitelisaxnsag9325-alt/dongzhi@main/docs/'

export const IS_LOCAL =
  /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname) ||
  location.protocol === 'file:'

export const CDN_MIRRORS = [
  `https://fastly.jsdelivr.net/gh/${REPO_PREFIX}`,
  `https://gcore.jsdelivr.net/gh/${REPO_PREFIX}`,
  `https://jsd.onmicrosoft.cn/gh/${REPO_PREFIX}`
]

function cleanPath(relPath) {
  return relPath.replace(/^\.\//, '').replace(/^\//, '')
}

function loadImageOne(url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    let settled = false
    const done = (ok) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      img.onload = img.onerror = null
      if (ok && img.naturalWidth > 0) resolve(img)
      else reject(new Error(`Image load failed: ${url}`))
    }
    const timer = setTimeout(() => done(false), timeoutMs)
    img.onload = () => {
      if (img.decode) {
        img.decode().then(() => done(true), () => done(img.naturalWidth > 0))
      } else {
        done(true)
      }
    }
    img.onerror = () => done(false)
    img.src = url
  })
}

/**
 * Load an image with multi-source CDN racing (Tier 1 immediate, Tier 2 after 1.8s).
 */
export async function loadImageWithMirrors(relPath, timeoutMs = 9000) {
  if (IS_LOCAL) return loadImageOne(relPath, timeoutMs)
  const clean = cleanPath(relPath)
  const tier1 = [
    loadImageOne(relPath, timeoutMs),
    loadImageOne(CDN_MIRRORS[0] + clean, timeoutMs)
  ]
  let fbTimer = null
  const tier2 = new Promise((resolve, reject) => {
    fbTimer = setTimeout(() => {
      Promise.any([
        loadImageOne(CDN_MIRRORS[1] + clean, timeoutMs),
        loadImageOne(CDN_MIRRORS[2] + clean, timeoutMs)
      ]).then(resolve, reject)
    }, 1800)
  })
  try {
    return await Promise.race([
      Promise.any([...tier1, tier2]),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Image race timeout')), timeoutMs + 2500))
    ])
  } finally {
    clearTimeout(fbTimer)
  }
}

/**
 * Convert a mirror-loaded image directly into a properly configured THREE.Texture.
 */
export async function loadTextureWithMirrors(THREE, relPath, maxAnisotropy = 4) {
  const img = await loadImageWithMirrors(relPath)
  const tex = new THREE.Texture(img)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = maxAnisotropy
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

async function fetchBlobOne(url, timeoutMs = 12000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      mode: url.startsWith('http') ? 'cors' : 'same-origin',
      signal: ctrl.signal
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    if (blob.size < 30000) throw new Error('Audio blob too small')
    return URL.createObjectURL(blob)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Fetch a small SFX clip (e.g., real cat meow ~30KB) as an ArrayBuffer via multi-source CDN racing
 * so WebAudio decodes it once into memory for zero-latency playback on iOS Safari & WeChat.
 */
async function fetchBufOne(url, timeoutMs = 9000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      mode: url.startsWith('http') ? 'cors' : 'same-origin',
      signal: ctrl.signal
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const buf = await res.arrayBuffer()
    if (buf.byteLength < 2000) throw new Error('SFX buffer too small')
    return buf
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchAudioArrayBuffer(relPath) {
  if (IS_LOCAL) return fetchBufOne(relPath, 8000)
  const clean = cleanPath(relPath)
  const tier1 = [
    fetchBufOne(relPath, 8000),
    fetchBufOne(CDN_MIRRORS[0] + clean, 8000)
  ]
  let fbTimer = null
  const tier2 = new Promise((resolve, reject) => {
    fbTimer = setTimeout(() => {
      Promise.any([
        fetchBufOne(CDN_MIRRORS[1] + clean, 8000),
        fetchBufOne(CDN_MIRRORS[2] + clean, 8000)
      ]).then(resolve, reject)
    }, 1500)
  })
  try {
    return await Promise.any([...tier1, tier2])
  } finally {
    clearTimeout(fbTimer)
  }
}

/**
 * Background-prefetch BGM into an in-memory Blob URL via multi-source CDN racing
 * so mobile 5G WeChat never stutters mid-playback and never blocks initial render.
 */
export async function prefetchAudioBlob(relPath) {
  if (IS_LOCAL) return null
  const clean = cleanPath(relPath)
  const tier1 = [
    fetchBlobOne(CDN_MIRRORS[0] + clean, 11000),
    fetchBlobOne(relPath, 11000)
  ]
  let fbTimer = null
  const tier2 = new Promise((resolve, reject) => {
    fbTimer = setTimeout(() => {
      Promise.any([
        fetchBlobOne(CDN_MIRRORS[1] + clean, 11000),
        fetchBlobOne(CDN_MIRRORS[2] + clean, 11000)
      ]).then(resolve, reject)
    }, 1800)
  })
  try {
    return await Promise.any([...tier1, tier2])
  } finally {
    clearTimeout(fbTimer)
  }
}
