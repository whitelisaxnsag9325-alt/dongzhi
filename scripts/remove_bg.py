"""
Precision background removal, alpha-matte decontamination, and compact WebP export
for the 2.5D Mental Canvas Winter Solstice layers.
Eliminates dark halo rings around glows (tree star, streetlamp glass) and blends
the kitten snow patch seamlessly into the winter snow ground.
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


def key_black_sprite_clean(
    src_path: Path,
    bg_cut: float = 16.0,
    solid_lum: float = 52.0,
    glow_mode: str = "tree",
    max_dim: int = 1152,
) -> np.ndarray:
    """
    Remove pure-black background cleanly WITHOUT leaving dark brownish halo rings around warm glows!
    Key insight:
    - Dim warm haze around a lamp/star on black has low RGB (e.g. 25,20,8).
      If given high alpha under NormalBlending, it darkens the blue night sky behind it!
    - Instead, we give dim outer glow very low alpha proportional to its brightness/255,
      AND un-premultiply its RGB toward pure bright gold so it ALWAYS brightens (never darkens) the sky!
    - Meanwhile, genuine opaque solid structures (pine needles, plum petals, trunk, iron lamp post & frame)
      are detected via gradient/structure solidity and kept 100% opaque.
    """
    rgb = read_rgb_f32(src_path)
    h, w = rgb.shape[:2]

    max_c = rgb.max(axis=2)
    min_c = rgb.min(axis=2)
    sat = (max_c - min_c) / np.maximum(max_c, 1.0)

    # 1. Identify pure dark background + dim smooth haze
    # Measure local texture/edge energy: solid painted objects have crisp texture/strokes;
    # pure outer glow haze is smooth, low-gradient, and warm-dark.
    gray = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad = np.sqrt(gx * gx + gy * gy)
    grad_smooth = cv2.GaussianBlur(grad, (7, 7), 2.0)

    # Core solid pixels: either bright enough OR clearly textured/colored structure above bg_cut
    is_warm_dim_haze = (
        (max_c < 95.0)
        & (rgb[:, :, 0] >= rgb[:, :, 1] * 0.95)
        & (rgb[:, :, 1] >= rgb[:, :, 2] * 1.15)
        & (grad_smooth < 24.0)
    )

    if glow_mode == "lantern":
        # For the iron streetlamp: the post & hood frame have crisp edges or distinct dark-brown/gray structure
        # Only keep opaque where pixels are clearly part of the lamp structure or bright glass core
        lamp_struct = ((max_c > 24.0) & (~is_warm_dim_haze)) | (max_c > 105.0)
        # Morphological close to seal tiny gaps inside the iron pole/frame
        k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        solid_mask = cv2.morphologyEx(lamp_struct.astype(np.uint8), cv2.MORPH_CLOSE, k_close)
        # Keep only the main connected component (the streetlamp itself) so stray dust dots disappear!
        num_l, labels, stats, _ = cv2.connectedComponentsWithStats(solid_mask, connectivity=8)
        if num_l > 1:
            largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
            solid_mask = (labels == largest).astype(np.uint8)
        # Smooth anti-aliased edge of solid lamp
        alpha_solid = cv2.GaussianBlur(solid_mask.astype(np.float32), (3, 3), 0.7)
        # Soft luminous glow strictly scaled by brightness/210 so it NEVER darkens blue sky
        alpha_glow = np.clip((max_c - 18.0) / 215.0, 0.0, 0.72) * np.clip(max_c / 140.0, 0.0, 1.0)
        alpha_f = np.maximum(alpha_solid, alpha_glow)
    else:
        # For trees (front & back): foliage, snow, blossoms, branches, and trunk are crisp;
        # dim warm/blue fog halos outside the silhouette must fade cleanly with true luminance alpha!
        struct = ((max_c > bg_cut) & (~is_warm_dim_haze)) | (max_c > 118.0)
        # Protect solid interior of tree trunk and foliage clusters without filling outer halo
        struct_u8 = struct.astype(np.uint8)
        # Remove tiny isolated 1-2px noise specs in the black margin
        k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        struct_clean = cv2.morphologyEx(struct_u8, cv2.MORPH_OPEN, k_open)
        # Preserve fine twigs/needles that have decent brightness (> 26)
        struct_u8 = np.maximum(struct_clean, ((max_c > 28.0) & (~is_warm_dim_haze)).astype(np.uint8))

        # Smooth transition from bg_cut to solid_lum for crisp needles/twigs
        alpha_struct = np.clip((max_c - bg_cut) / (solid_lum - bg_cut), 0.0, 1.0) * struct_u8.astype(np.float32)
        # For dim outer glow halo (like around star & fairy bulbs), keep alpha strictly proportional to brightness/220
        alpha_glow = np.clip((max_c - 22.0) / 220.0, 0.0, 0.65) * np.clip((max_c - 18.0) / 110.0, 0.0, 1.0)
        alpha_f = np.maximum(alpha_struct, alpha_glow)
        alpha_f = cv2.GaussianBlur(alpha_f, (3, 3), 0.55)

    alpha_f[max_c <= 8.0] = 0.0

    # Color recovery: for semi-transparent glow pixels (0 < alpha < 0.85), un-premultiply cleanly
    # so warm light stays luminous gold/cyan instead of muddy dark brown!
    safe_a = np.maximum(alpha_f[:, :, None], 0.14)
    unpremult = np.clip(rgb / safe_a, 0.0, 255.0)
    # Blend smoothly: solid interior keeps exact painted color, semi-transparent halo uses lifted unpremultiplied color
    blend_w = np.clip((0.88 - alpha_f[:, :, None]) / 0.55, 0.0, 1.0)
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

    # Wide gentle fade on left & right 11% borders so the bank melts seamlessly into the night horizon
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
    ff = pure_white.copy()
    flood_mask = np.zeros((h + 2, w + 2), np.uint8)
    for x in range(w):
        if ff[0, x] == 1:
            cv2.floodFill(ff, flood_mask, (x, 0), 2)
        if ff[h - 1, x] == 1:
            cv2.floodFill(ff, flood_mask, (x, h - 1), 2)
    for y in range(h):
        if ff[y, 0] == 1:
            cv2.floodFill(ff, flood_mask, (0, y), 2)
        if ff[y, w - 1] == 1:
            cv2.floodFill(ff, flood_mask, (w - 1, y), 2)

    outer_bg = (ff == 2)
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

    # Extra-soft painterly feathering on the bottom snow patch so it dissolves effortlessly into snow_ground
    bottom_feather = np.clip((dist_from_bg - 2.0) / 42.0, 0.0, 1.0)
    bottom_feather = np.power(bottom_feather, 0.78)
    alpha_f = np.where(is_bottom_snow, np.minimum(alpha_f, bottom_feather * 0.92), alpha_f)
    alpha_f[outer_bg] = 0.0

    alpha_f = cv2.GaussianBlur(alpha_f, (3, 3), 0.7)
    alpha_f[outer_bg] = 0.0

    # White-matte color decontamination around fur/scarf/bowl edges
    a_safe = np.maximum(alpha_f[:, :, None], 0.14)
    decontam = np.clip((rgb - (1.0 - alpha_f[:, :, None]) * 255.0) / a_safe, 0.0, 255.0)
    edge_zone = ((alpha_f > 0.01) & (alpha_f < 0.96) & (~is_steam_zone) & (~is_bottom_snow))[:, :, None]
    rgb_clean = np.where(edge_zone, decontam * 0.90 + rgb * 0.10, rgb)

    # Warm-tint the outer feathery bottom snow edge slightly toward golden lantern glow
    warm_snow = np.array([255.0, 232.0, 182.0], dtype=np.float32)
    snow_tint_zone = (is_bottom_snow & (alpha_f > 0.01))[:, :, None]
    rgb_clean = np.where(snow_tint_zone, rgb_clean * 0.72 + warm_snow * 0.28, rgb_clean)

    # Warm-tint wispy steam above tangyuan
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
        im = Image.open(OUT_DIR / name).convert("RGBA")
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
    canvas = paste_fit("layer_tree_back.webp", (670, 90, 500, 560))
    canvas = paste_fit("layer_tree_front.webp", (640, 50, 520, 600))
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

    save_webp(key_black_sprite_clean(RAW_DIR / "layer_tree_front.jpg", bg_cut=16, solid_lum=52, glow_mode="tree", max_dim=1152), OUT_DIR / "layer_tree_front.webp", quality=90)
    save_webp(key_black_sprite_clean(RAW_DIR / "layer_tree_back.jpg", bg_cut=14, solid_lum=48, glow_mode="tree", max_dim=1024), OUT_DIR / "layer_tree_back.webp", quality=88)
    save_webp(key_black_sprite_clean(RAW_DIR / "layer_lantern.jpg", bg_cut=18, solid_lum=52, glow_mode="lantern", max_dim=960), OUT_DIR / "layer_lantern.webp", quality=90)
    save_webp(process_light_cone(RAW_DIR / "layer_light_cone.jpg", max_dim=800), OUT_DIR / "layer_light_cone.webp", quality=88)
    save_webp(key_snow_ground(RAW_DIR / "layer_snow_ground.jpg", max_dim=1440), OUT_DIR / "layer_snow_ground.webp", quality=88)
    save_webp(key_white_cats(RAW_DIR / "layer_hero_cats.jpg", max_dim=1024), OUT_DIR / "layer_hero_cats.webp", quality=92)

    make_qa_sheet()


if __name__ == "__main__":
    main()
