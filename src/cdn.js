/**
 * V6.2 China-Direct / WeChat / Safari-Private Ultra-Resilient 5-Source CDN Racing Loader:
 * - Drops broken jsd.onmicrosoft.cn (which 301-redirects to blocked raw.githubusercontent.com).
 * - Uses 4 verified CORS-enabled domestic-friendly GitHub CDN mirrors + same-origin:
 *     1. cdn.jsdmirror.com (China-optimized reverse proxy)
 *     2. gcore.jsdelivr.net (Gcore Asia-Pacific edge)
 *     3. fastly.jsdelivr.net (Fastly global edge)
 *     4. testingcf.jsdelivr.net (Cloudflare edge)
 *     5. Same-origin './' (auto-prioritized when hosted on Netlify / EdgeOne / Cloudflare Pages)
 * - Sticky winner memory (`window.__fastMirrorBase`): whichever node responds fastest during boot
 *   is automatically prioritized for all 8 WebP layers, calligraphy WOFF2 font, meow SFX & BGM!
 */

const REPO_PREFIX = 'whitelisaxnsag9325-alt/dongzhi@main/docs/'

export const IS_LOCAL =
  /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname) ||
  location.protocol === 'file:'

export const IS_GITHUB_PAGES = /\.github\.io$/i.test(location.hostname)

export const CDN_MIRRORS = [
  `https://cdn.jsdmirror.com/gh/${REPO_PREFIX}`,
  `https://gcore.jsdelivr.net/gh/${REPO_PREFIX}`,
  `https://fastly.jsdelivr.net/gh/${REPO_PREFIX}`,
  `https://testingcf.jsdelivr.net/gh/${REPO_PREFIX}`
]

function cleanPath(relPath) {
  return relPath.replace(/^\.\//, '').replace(/^\//, '')
}

function rememberWinner(base) {
  if (typeof window !== 'undefined' && base !== undefined) {
    window.__fastMirrorBase = base
  }
}

/**
 * Returns ordered candidate base prefixes (`'./'` for same-origin, or full mirror prefix),
 * putting any proven sticky winner first so subsequent assets resolve in milliseconds.
 */
function getOrderedBases() {
  const defaultOrder = IS_GITHUB_PAGES
    ? [CDN_MIRRORS[0], CDN_MIRRORS[1], './', CDN_MIRRORS[2], CDN_MIRRORS[3]]
    : ['./', CDN_MIRRORS[0], CDN_MIRRORS[1], CDN_MIRRORS[2], CDN_MIRRORS[3]]

  const winner = typeof window !== 'undefined' ? window.__fastMirrorBase : null
  if (!winner) return defaultOrder
  return [winner, ...defaultOrder.filter((b) => b !== winner)]
}

/**
 * Generic 2-tier racing helper: immediately fires Tier 1 candidates, and escalates to
 * all remaining Tier 2 mirrors after `escalateMs` if not yet resolved.
 */
async function raceWithMirrors(relPath, loaderFn, { timeoutMs = 9500, escalateMs = 900, tier1Count = 3 } = {}) {
  if (IS_LOCAL) return loaderFn(relPath, timeoutMs)

  const clean = cleanPath(relPath)
  const bases = getOrderedBases()
  const primary = bases.slice(0, tier1Count)
  const secondary = bases.slice(tier1Count)

  let settled = false
  let fbTimer = null

  const attempt = (base) => {
    const url = base === './' ? `./${clean}` : base + clean
    return loaderFn(url, timeoutMs).then((res) => {
      if (!settled) {
        settled = true
        rememberWinner(base)
      }
      return res
    })
  }

  const tier1 = primary.map(attempt)
  const tier2 = secondary.length
    ? new Promise((resolve, reject) => {
        fbTimer = setTimeout(() => {
          if (settled) return
          Promise.any(secondary.map(attempt)).then(resolve, reject)
        }, escalateMs)
      })
    : null

  const racers = tier2 ? [...tier1, tier2] : tier1
  try {
    return await Promise.race([
      Promise.any(racers),
      new Promise((_, rej) => setTimeout(() => rej(new Error(`Mirror race timeout: ${clean}`)), timeoutMs + 2500))
    ])
  } finally {
    clearTimeout(fbTimer)
  }
}

function loadImageOne(url, timeoutMs = 9000) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    let doneFlag = false
    const done = (ok) => {
      if (doneFlag) return
      doneFlag = true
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

export async function loadImageWithMirrors(relPath, timeoutMs = 9500) {
  return raceWithMirrors(relPath, loadImageOne, {
    timeoutMs,
    escalateMs: 900,
    tier1Count: IS_GITHUB_PAGES ? 3 : 2
  })
}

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

async function fetchBufOne(url, timeoutMs = 8500, minBytes = 2000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      mode: url.startsWith('http') ? 'cors' : 'same-origin',
      signal: ctrl.signal
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const buf = await res.arrayBuffer()
    if (buf.byteLength < minBytes) throw new Error('Buffer too small')
    return buf
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Loads the self-hosted subset WOFF2 calligraphy font via 5-source domestic CDN racing
 * so Safari Private & China 5G never get stuck waiting on github.io for the font file.
 */
export async function loadFontWithMirrors(family, relPath, timeoutMs = 2400) {
  if (typeof FontFace === 'undefined' || !document.fonts) return
  if (IS_LOCAL) {
    await Promise.race([
      document.fonts.load(`400 48px "${family}"`).catch(() => {}),
      new Promise((r) => setTimeout(r, 900))
    ])
    return
  }
  try {
    const buf = await raceWithMirrors(
      relPath,
      (url, t) => fetchBufOne(url, t, 20000),
      { timeoutMs, escalateMs: 650, tier1Count: IS_GITHUB_PAGES ? 3 : 2 }
    )
    const face = new FontFace(family, buf, { weight: '400', style: 'normal', display: 'swap' })
    const loaded = await face.load()
    document.fonts.add(loaded)
  } catch {
    // Graceful fallback to CSS @font-face / system KaiTi
    await Promise.race([
      document.fonts.load(`400 48px "${family}"`).catch(() => {}),
      new Promise((r) => setTimeout(r, 500))
    ])
  }
}

export async function fetchAudioArrayBuffer(relPath) {
  return raceWithMirrors(
    relPath,
    (url, t) => fetchBufOne(url, t, 2000),
    { timeoutMs: 8500, escalateMs: 950, tier1Count: IS_GITHUB_PAGES ? 3 : 2 }
  )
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

export async function prefetchAudioBlob(relPath) {
  if (IS_LOCAL) return null
  return raceWithMirrors(relPath, fetchBlobOne, {
    timeoutMs: 12000,
    escalateMs: 1100,
    tier1Count: 2
  })
}
