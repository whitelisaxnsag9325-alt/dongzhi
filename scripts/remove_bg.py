"""
V5.1 Cinema-Grade Zero-Hole & Zero-Dark-Halo Keying Pipeline:
- Outer-boundary flood-fill guarantees 100% SOLID opaque tree foliage interiors (zero pinholes!).
- Smooth dark-brown outer bulb/lamp haze detection eliminates muddy dark rings around outer fairy lights
  and streetlamp glass — converting outer glow to clean luminous gold alpha!
- Soft snow-mound rim cleanup removes any dark drop-shadow outline around the base snow mound so it
  melts seamlessly into snow_ground.
- Organic radial-feathered foreground pine boughs with tiny stray fragments removed (zero straight seams!).
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw_assets"
OUT_DIR = ROOT / "public" / "assets"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def read_rgb_f32(src_path: Path) -> np.ndarray:
    return np.array(Image.open(src_path).convert("RGB"), dtype=np.float32)


def crop_to_alpha(rgba: np.ndarray, pad: int = 16, alpha_thresh: int = 6) -> np.ndarray:
    alpha = rgba[:, :, 3]
    ys, xs = np.where(alpha > alpha_thresh)
    if len(xs) == 0:
        return rgba
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(rgba.shape[1], int(xs.max()) + pad + 1)
    y1 = min(rgba.shape[0], int(ys.max()) + pad + 1)
    return rgba[y0:y1, x0:x1]


def resize_max(rgba: np.ndarray, max_dim: int) -> np.ndarray:
    h, w = rgba.shape[:2]
    if max(h, w) <= max_dim:
        return rgba
    scale = max_dim / float(max(h, w))
    nw, nh = int(round(w * scale)), int(round(h * scale))
    return cv2.resize(rgba, (nw, nh), interpolation=cv2.INTER_AREA)


def flood_outer(mask_u8: np.ndarray) -> np.ndarray:
    """Flood-fill pixels == 1 connected ONLY to the 4 outer borders."""
    h, w = mask_u8.shape
    ff = mask_u8.copy()
    fmask = np.zeros((h + 2, w + 2), np.uint8)
    for x in range(w):
        if ff[0, x] == 1:
            cv2.floodFill(ff, fmask, (x, 0), 2)
        if ff[h - 1, x] == 1:
            cv2.floodFill(ff, fmask, (x, h - 1), 2)
    for y in range(h):
        if ff[y, 0] == 1:
            cv2.floodFill(ff, fmask, (0, y), 2)
        if ff[y, w - 1] == 1:
            cv2.floodFill(ff, fmask, (w - 1, y), 2)
    return ff == 2


def detect_dark_warm_haze(rgb: np.ndarray, max_lum: float = 152.0) -> np.ndarray:
    """Detect dim brownish-amber outer bulb/lamp glow halos painted over pure black (gradient-independent!)."""
    max_c = rgb.max(axis=2)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    # Pure dark amber/brown halo: R & G clearly higher than B, low-to-mid brightness, not crimson red berry
    is_amber_brown = (r >= g * 0.96) & (r <= g * 1.72) & (g >= b * 1.22) & (r >= b * 1.58) & (max_c < max_lum)
    return is_amber_brown


def key_watercolor_tree_solid(
    src_path: Path,
    bg_cut: float = 20.0,
    max_dim: int = 1152,
    feather_bottom_snow: bool = True,
    keep_crop: bool = True,
) -> np.ndarray:
    """
    Key a watercolor tree/bough on pure black (#000000) with:
    - ZERO interior foliage pinholes (solid interior via outer flood-fill!)
    - ZERO dark muddy brown halos around outer glowing fairy bulbs!
    - ZERO dark outline around the bottom snow mound!
    """
    rgb = read_rgb_f32(src_path)
    h, w = rgb.shape[:2]
    max_c = rgb.max(axis=2)

    # 1. Identify pure dark background + dark amber outer bulb haze (excluding lower-center wooden trunk!)
    ys_grid = np.arange(h)[:, None]
    xs_grid = np.arange(w)[None, :]
    in_trunk_box = (ys_grid > int(h * 0.72)) & (xs_grid > int(w * 0.40)) & (xs_grid < int(w * 0.60))
    dark_haze = detect_dark_warm_haze(rgb, max_lum=158.0) & (~in_trunk_box)
    sat = (max_c - rgb.min(axis=2)) / np.maximum(max_c, 1.0)
    bottom_dark_shadow = (
        (ys_grid > int(h * 0.80)) & (~in_trunk_box) & (max_c < 126.0) & (sat < 0.16)
        if feather_bottom_snow
        else np.zeros((h, w), dtype=bool)
    )

    bg_candidate = (max_c <= bg_cut) | dark_haze | bottom_dark_shadow
    outer_bg = flood_outer(bg_candidate.astype(np.uint8))

    # Open large enclosed pure pitch-black sky gaps (> 500 px) between separate branches, never foliage shadows
    pitch_black = ((max_c <= 6.0) & (~outer_bg)).astype(np.uint8)
    num_l, labels, stats, _ = cv2.connectedComponentsWithStats(pitch_black, connectivity=8)
    bg_mask = outer_bg.copy()
    for lbl in range(1, num_l):
        if stats[lbl, cv2.CC_STAT_AREA] >= 500:
            bg_mask |= (labels == lbl)

    fg_u8 = (~bg_mask).astype(np.uint8)
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    fg_clean = cv2.morphologyEx(fg_u8, cv2.MORPH_OPEN, k_open)
    fg_u8 = np.maximum(fg_clean, ((~bg_mask) & (max_c > 42.0)).astype(np.uint8))

    dist_in = cv2.distanceTransform(fg_u8, cv2.DIST_L2, 5)

    # Solid interior (> 2.2px inside silhouette) stays 100% opaque — ZERO see-through holes!
    rim_alpha = np.clip((max_c - (bg_cut * 0.65)) / 36.0, 0.0, 1.0)
    dist_alpha = np.clip(dist_in / 2.2, 0.0, 1.0)
    alpha_solid = np.where(dist_in >= 2.2, 1.0, np.maximum(dist_alpha, rim_alpha * np.clip(dist_in / 1.1, 0.0, 1.0)))
    alpha_solid = cv2.GaussianBlur(alpha_solid, (3, 3), 0.55)
    alpha_solid[bg_mask] = 0.0
    alpha_solid[dist_in >= 3.2] = 1.0

    # For outer warm-brown bulb haze that got carved into outer_bg, restore ONLY a delicate, luminous golden glow!
    outer_warm_glow = outer_bg & dark_haze & (max_c > 24.0)
    alpha_glow = np.where(
        outer_warm_glow,
        np.power(np.clip((max_c - 24.0) / 145.0, 0.0, 1.0), 1.55) * 0.42,
        0.0,
    ).astype(np.float32)
    alpha_glow = cv2.GaussianBlur(alpha_glow, (5, 5), 1.2)

    alpha_f = np.maximum(alpha_solid, alpha_glow)

    # Extra-soft snow-mound border feathering so bottom snow blends effortlessly into snow_ground
    if feather_bottom_snow:
        ys_fg = np.where(alpha_solid > 0.1)[0]
        if len(ys_fg) > 0:
            y_bot = int(ys_fg.max())
            band_top = int(y_bot - (y_bot - int(ys_fg.min())) * 0.16)
            in_snow_band = (ys_grid >= band_top) & (max_c > 95.0)
            snow_rim_feather = np.clip((dist_in - 1.5) / 20.0, 0.0, 1.0)
            snow_rim_feather = np.power(snow_rim_feather, 0.72)
            alpha_f = np.where(in_snow_band & (dist_in < 22.0), np.minimum(alpha_f, snow_rim_feather), alpha_f)

    # Color recovery:
    # 1. Outer bulb glow pixels get pure warm luminous gold RGB so they BRIGHTEN (never darken!) blue sky
    # 2. Solid silhouette border gets clean un-premultiplication to remove black edge fringes
    rgb_clean = rgb.copy()
    edge_zone = (alpha_solid > 0.02) & (alpha_solid < 0.96)
    safe_a = np.maximum(alpha_solid[:, :, None], 0.22)
    unpremult = np.clip(rgb / safe_a, 0.0, 255.0)
    blend_w = np.clip((0.96 - alpha_solid[:, :, None]) / 0.75, 0.0, 1.0)
    rgb_clean = np.where(edge_zone[:, :, None], rgb * (1.0 - blend_w) + unpremult * blend_w, rgb_clean)

    # Lift outer warm glow pixels to pure luminous honey-gold!
    glow_only = (alpha_glow > alpha_solid) & (alpha_glow > 0.005)
    pure_gold = np.array([255.0, 224.0, 142.0], dtype=np.float32)
    rgb_clean = np.where(glow_only[:, :, None], pure_gold, rgb_clean)

    # Gently brighten any remaining grayish edge pixel on the bottom snow rim
    if feather_bottom_snow:
        ys_fg = np.where(alpha_solid > 0.1)[0]
        if len(ys_fg) > 0:
            y_bot = int(ys_fg.max())
            band_top = int(y_bot - (y_bot - int(ys_fg.min())) * 0.16)
            snow_edge = (ys_grid >= band_top) & (alpha_f > 0.01) & (dist_in < 16.0)
            warm_snow = np.array([236.0, 232.0, 238.0], dtype=np.float32)
            rgb_clean = np.where(snow_edge[:, :, None], rgb_clean * 0.65 + warm_snow * 0.35, rgb_clean)

    rgba = np.dstack([np.clip(rgb_clean, 0, 255), np.clip(alpha_f * 255.0, 0, 255)]).astype(np.uint8)
    if keep_crop:
        rgba = crop_to_alpha(rgba, pad=18, alpha_thresh=6)
    rgba = resize_max(rgba, max_dim)
    return rgba


def build_fore_boughs_layer(src_path: Path, max_dim: int = 1024) -> np.ndarray:
    """
    Assemble clean, uncropped foreground snowy pine boughs with warm lights & red berries:
    - Uses connected components to isolate ONLY the main lush pine boughs (eliminating tiny cut fragments!).
    - Smooth elliptical root-side feathering melts each branch root organically into the tree center
      with ZERO harsh vertical seam and ZERO cropped straight edges!
    """
    keyed = key_watercolor_tree_solid(src_path, bg_cut=20, max_dim=1360, feather_bottom_snow=False, keep_crop=False)
    h, w = keyed.shape[:2]

    # Split left-anchored (pointing RIGHT) & right-anchored (pointing LEFT)
    left_half = keyed[:, : int(w * 0.50)].copy()
    right_half = keyed[:, int(w * 0.50) :].copy()

    def keep_large_components(patch: np.ndarray, min_area: int = 12000) -> np.ndarray:
        a = (patch[:, :, 3] > 20).astype(np.uint8)
        n, labels, stats, _ = cv2.connectedComponentsWithStats(a, connectivity=8)
        keep = np.zeros_like(a, dtype=bool)
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] >= min_area:
                keep |= (labels == i)
        out = patch.copy()
        out[~keep, 3] = 0
        return out

    left_half = keep_large_components(left_half, min_area=14000)
    right_half = keep_large_components(right_half, min_area=14000)

    def soft_feather_root(patch: np.ndarray, side: str = "left", frac: float = 0.34) -> np.ndarray:
        ph, pw = patch.shape[:2]
        fw = max(24, int(pw * frac))
        out = patch.astype(np.float32)
        if side == "left":
            # Smooth S-curve fade along left root edge + gentle bottom fade if needed
            t = np.linspace(0.0, 1.0, fw, dtype=np.float32)
            ramp = t * t * (3.0 - 2.0 * t)
            out[:, :fw, 3] *= ramp[None, :]
            fh = max(16, int(ph * 0.08))
            tb = np.linspace(1.0, 0.0, fh, dtype=np.float32)
            out[-fh:, :, 3] *= (tb * tb * (3.0 - 2.0 * tb))[:, None]
        else:
            t = np.linspace(1.0, 0.0, fw, dtype=np.float32)
            ramp = t * t * (3.0 - 2.0 * t)
            out[:, -fw:, 3] *= ramp[None, :]
        return np.clip(out, 0, 255).astype(np.uint8)

    right_ext = soft_feather_root(left_half, side="left", frac=0.34)
    left_ext = soft_feather_root(right_half, side="right", frac=0.34)

    cw, ch = int(w * 1.18), int(h * 1.06)
    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))

    # Left-extending lush boughs growing from tree center toward the LEFT
    im_l = Image.fromarray(left_ext, "RGBA")
    lx = int(cw * 0.56 - im_l.width)
    ly = int(ch * 0.04)
    canvas.alpha_composite(im_l, (max(16, lx), ly))

    # Right-extending lush boughs growing from tree center toward the RIGHT
    im_r = Image.fromarray(right_ext, "RGBA")
    rx = int(cw * 0.44)
    ry = int(ch * 0.06)
    canvas.alpha_composite(im_r, (min(cw - im_r.width - 16, rx), ry))

    arr = np.array(canvas, dtype=np.uint8)
    arr = crop_to_alpha(arr, pad=22, alpha_thresh=6)
    arr = resize_max(arr, max_dim)
    return arr


def key_lantern_clean(src_path: Path, max_dim: int = 960) -> np.ndarray:
    """Cleanly key the vintage streetlamp with 100% intact lantern head, zero pinholes, and zero muddy outer halo!"""
    rgb = read_rgb_f32(src_path)
    h, w = rgb.shape[:2]
    max_c = rgb.max(axis=2)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    gray = 0.299 * r + 0.587 * g + 0.114 * b
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_smooth = cv2.GaussianBlur(np.sqrt(gx * gx + gy * gy), (5, 5), 1.4)

    # Outer dark-amber smooth haze cloud ONLY (never crisp iron frame edges where grad_smooth >= 18, never bright glass >= 115!)
    is_smooth_haze = (max_c < 105.0) & (r >= g * 0.94) & (g >= b * 1.18) & (grad_smooth < 18.0)
    bg_cand = (max_c <= 20.0) | is_smooth_haze
    outer_bg = flood_outer(bg_cand.astype(np.uint8))

    solid_mask = (~outer_bg).astype(np.uint8)
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    solid_mask = cv2.morphologyEx(solid_mask, cv2.MORPH_CLOSE, k_close)

    # Keep main lamp connected component & seal interior pinholes
    num_l, labels, stats, _ = cv2.connectedComponentsWithStats(solid_mask, connectivity=8)
    if num_l > 1:
        largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        solid_mask = (labels == largest).astype(np.uint8)
    outer_empty = flood_outer((solid_mask == 0).astype(np.uint8))
    solid_filled = (~outer_empty).astype(np.uint8)

    alpha_f = cv2.GaussianBlur(solid_filled.astype(np.float32), (3, 3), 0.55)
    alpha_f[max_c <= 8.0] = 0.0

    safe_a = np.maximum(alpha_f[:, :, None], 0.20)
    unpremult = np.clip(rgb / safe_a, 0.0, 255.0)
    blend_w = np.clip((0.92 - alpha_f[:, :, None]) / 0.65, 0.0, 1.0)
    rgb_clean = rgb * (1.0 - blend_w) + unpremult * blend_w

    rgba = np.dstack([np.clip(rgb_clean, 0, 255), np.clip(alpha_f * 255.0, 0, 255)]).astype(np.uint8)
    rgba = crop_to_alpha(rgba, pad=18, alpha_thresh=8)
    rgba = resize_max(rgba, max_dim)
    return rgba


def key_snow_ground(src_path: Path, max_dim: int = 1440) -> np.ndarray:
    rgb = read_rgb_f32(src_path)
    h, w = rgb.shape[:2]
    max_c = rgb.max(axis=2)

    dark = (max_c <= 16.0).astype(np.uint8)
    ff = dark.copy()
    flood_mask = np.zeros((h + 2, w + 2), np.uint8)
    for x in range(w):
        if ff[0, x] == 1:
            cv2.floodFill(ff, flood_mask, (x, 0), 2)
    outer_sky = (ff == 2)

    dist = cv2.distanceTransform((~outer_sky).astype(np.uint8), cv2.DIST_L2, 5)
    alpha_edge = np.clip(dist / 12.0, 0.0, 1.0)
    alpha_lum = np.clip((max_c - 12.0) / 48.0, 0.0, 1.0)
    alpha_f = np.minimum(alpha_edge, np.maximum(alpha_lum, np.clip((dist - 14.0) / 16.0, 0.0, 1.0)))
    alpha_f = cv2.GaussianBlur(alpha_f, (7, 7), 1.4)
    alpha_f[outer_sky] = 0.0

    edge_x = np.ones(w, dtype=np.float32)
    fx = int(w * 0.11)
    edge_x[:fx] = np.sin(np.linspace(0.0, np.pi * 0.5, fx))
    edge_x[-fx:] = np.sin(np.linspace(np.pi * 0.5, 0.0, fx))
    alpha_f *= edge_x[None, :]

    safe_a = np.maximum(alpha_f[:, :, None], 0.25)
    unpremult = np.clip(rgb / safe_a, 0.0, 255.0)
    w_fix = np.clip((0.85 - alpha_f[:, :, None]) / 0.65, 0.0, 1.0)
    rgb_clean = rgb * (1.0 - w_fix) + unpremult * w_fix

    rgba = np.dstack([np.clip(rgb_clean, 0, 255), np.clip(alpha_f * 255.0, 0, 255)]).astype(np.uint8)
    ys = np.where(rgba[:, :, 3] > 6)[0]
    if len(ys) > 0:
        y0 = max(0, int(ys.min()) - 14)
        rgba = rgba[y0:, :, :]
    rgba = resize_max(rgba, max_dim)
    return rgba


def key_white_cats(src_path: Path, max_dim: int = 1024) -> np.ndarray:
    rgb = read_rgb_f32(src_path)
    h, w = rgb.shape[:2]

    diff_white = 255.0 - rgb
    max_diff = diff_white.max(axis=2)
    euclid_white = np.sqrt(np.mean(diff_white ** 2, axis=2))

    pure_white = ((max_diff <= 11.0) & (euclid_white <= 8.0)).astype(np.uint8)
    outer_bg = flood_outer(pure_white)
    dist_from_bg = cv2.distanceTransform((~outer_bg).astype(np.uint8), cv2.DIST_L2, 5)

    alpha_soft = np.clip((max_diff - 8.0) / 36.0, 0.0, 1.0)
    alpha_soft = np.power(alpha_soft, 0.85)
    interior_solid = np.clip((dist_from_bg - 6.0) / 10.0, 0.0, 1.0)

    ys_grid = np.arange(h)[:, None]
    xs_grid = np.arange(w)[None, :]
    is_steam_zone = (ys_grid < int(h * 0.60)) & (xs_grid > int(w * 0.62))
    is_bottom_snow = (ys_grid > int(h * 0.68)) & (max_diff < 58.0)

    steam_alpha = np.clip((max_diff - 5.0) / 28.0, 0.0, 0.80)
    alpha_f = np.where(is_steam_zone, np.maximum(alpha_soft, steam_alpha * 0.88), np.maximum(alpha_soft, interior_solid))

    bottom_feather = np.clip((dist_from_bg - 2.0) / 42.0, 0.0, 1.0)
    bottom_feather = np.power(bottom_feather, 0.78)
    alpha_f = np.where(is_bottom_snow, np.minimum(alpha_f, bottom_feather * 0.92), alpha_f)
    alpha_f[outer_bg] = 0.0

    alpha_f = cv2.GaussianBlur(alpha_f, (3, 3), 0.7)
    alpha_f[outer_bg] = 0.0

    a_safe = np.maximum(alpha_f[:, :, None], 0.14)
    decontam = np.clip((rgb - (1.0 - alpha_f[:, :, None]) * 255.0) / a_safe, 0.0, 255.0)
    edge_zone = ((alpha_f > 0.01) & (alpha_f < 0.96) & (~is_steam_zone) & (~is_bottom_snow))[:, :, None]
    rgb_clean = np.where(edge_zone, decontam * 0.90 + rgb * 0.10, rgb)

    warm_snow = np.array([255.0, 232.0, 182.0], dtype=np.float32)
    snow_tint_zone = (is_bottom_snow & (alpha_f > 0.01))[:, :, None]
    rgb_clean = np.where(snow_tint_zone, rgb_clean * 0.72 + warm_snow * 0.28, rgb_clean)

    warm_steam = np.array([255.0, 246.0, 232.0], dtype=np.float32)
    steam_mix = (is_steam_zone & (alpha_f > 0.01) & (alpha_f < 0.92))[:, :, None]
    rgb_clean = np.where(steam_mix, rgb_clean * 0.40 + warm_steam * 0.60, rgb_clean)

    rgba = np.dstack([np.clip(rgb_clean, 0, 255), np.clip(alpha_f * 255.0, 0, 255)]).astype(np.uint8)
    rgba = crop_to_alpha(rgba, pad=18, alpha_thresh=5)
    rgba = resize_max(rgba, max_dim)
    return rgba


def process_light_cone(src_path: Path, max_dim: int = 800) -> np.ndarray:
    rgb = read_rgb_f32(src_path)
    rgb = np.clip((rgb - 5.0) * (255.0 / 250.0), 0.0, 255.0)
    h, w = rgb.shape[:2]
    vy = np.ones(h, dtype=np.float32)
    vx = np.ones(w, dtype=np.float32)
    by, bx = int(h * 0.08), int(w * 0.08)
    vy[:by] = np.linspace(0, 1, by)
    vy[-by:] = np.linspace(1, 0, by)
    vx[:bx] = np.linspace(0, 1, bx)
    vx[-bx:] = np.linspace(1, 0, bx)
    rgb *= (vy[:, None] * vx[None, :])[:, :, None]
    rgb_u8 = np.clip(rgb, 0, 255).astype(np.uint8)
    rgb_u8 = resize_max(rgb_u8, max_dim)
    return rgb_u8


def save_webp(arr: np.ndarray, out_path: Path, quality: int = 90):
    mode = "RGBA" if arr.shape[2] == 4 else "RGB"
    img = Image.fromarray(arr, mode=mode)
    img.save(out_path, format="WEBP", quality=quality, method=6)
    print(f"[OK] {out_path.name:26s} {img.size[0]}x{img.size[1]}  {out_path.stat().st_size / 1024:6.1f} KB")


def make_qa_sheet():
    sky = Image.open(OUT_DIR / "layer_sky.webp").convert("RGBA").resize((1280, 720), Image.Resampling.LANCZOS)
    canvas = sky.copy()

    def paste_fit(name, box_xywh, additive=False):
        p = OUT_DIR / name
        if not p.exists():
            return canvas
        im = Image.open(p).convert("RGBA")
        x, y, bw, bh = box_xywh
        im.thumbnail((bw, bh), Image.Resampling.LANCZOS)
        px = x + (bw - im.width) // 2
        py = y + (bh - im.height) // 2
        if additive:
            base_arr = np.array(canvas, dtype=np.float32)
            ov = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
            ov.paste(im, (px, py))
            ov_arr = np.array(ov, dtype=np.float32)
            base_arr[:, :, :3] = np.clip(base_arr[:, :, :3] + ov_arr[:, :, :3] * 0.72, 0, 255)
            return Image.fromarray(base_arr.astype(np.uint8), "RGBA")
        else:
            canvas.alpha_composite(im, (px, py))
            return canvas

    canvas = paste_fit("layer_snow_ground.webp", (-40, 440, 1360, 320))
    canvas = paste_fit("layer_tree_back.webp", (665, 88, 500, 550))
    canvas = paste_fit("layer_tree_front.webp", (655, 42, 500, 610))
    canvas = paste_fit("layer_tree_fore.webp", (690, 175, 420, 400))
    canvas = paste_fit("layer_lantern.webp", (240, 180, 200, 430))
    canvas = paste_fit("layer_light_cone.webp", (150, 240, 380, 440), additive=True)
    canvas = paste_fit("layer_hero_cats.webp", (185, 455, 310, 220))

    qa_path = ROOT / "raw_assets" / "qa_composite.jpg"
    canvas.convert("RGB").save(qa_path, quality=92)
    print(f"[QA] Saved composite preview: {qa_path}")


def main():
    sky_img = Image.open(RAW_DIR / "layer_sky.jpg").convert("RGB")
    sky_img.thumbnail((1600, 900), Image.Resampling.LANCZOS)
    sky_out = OUT_DIR / "layer_sky.webp"
    sky_img.save(sky_out, format="WEBP", quality=88, method=6)
    print(f"[OK] {sky_out.name:26s} {sky_img.size[0]}x{sky_img.size[1]}  {sky_out.stat().st_size / 1024:6.1f} KB")

    save_webp(key_watercolor_tree_solid(RAW_DIR / "layer_tree_front.jpg", bg_cut=20, max_dim=1152, feather_bottom_snow=True), OUT_DIR / "layer_tree_front.webp", quality=90)
    save_webp(key_watercolor_tree_solid(RAW_DIR / "layer_tree_back.jpg", bg_cut=20, max_dim=1024, feather_bottom_snow=True), OUT_DIR / "layer_tree_back.webp", quality=88)
    fore_raw = RAW_DIR / "layer_tree_fore_raw.jpg"
    if fore_raw.exists():
        save_webp(build_fore_boughs_layer(fore_raw, max_dim=1024), OUT_DIR / "layer_tree_fore.webp", quality=88)
    save_webp(key_lantern_clean(RAW_DIR / "layer_lantern.jpg", max_dim=960), OUT_DIR / "layer_lantern.webp", quality=90)
    save_webp(process_light_cone(RAW_DIR / "layer_light_cone.jpg", max_dim=800), OUT_DIR / "layer_light_cone.webp", quality=88)
    save_webp(key_snow_ground(RAW_DIR / "layer_snow_ground.jpg", max_dim=1440), OUT_DIR / "layer_snow_ground.webp", quality=88)
    save_webp(key_white_cats(RAW_DIR / "layer_hero_cats.jpg", max_dim=1024), OUT_DIR / "layer_hero_cats.webp", quality=92)

    make_qa_sheet()


if __name__ == "__main__":
    main()
